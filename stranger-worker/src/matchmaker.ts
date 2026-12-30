// MatchmakerDO — one per region + interest bucket ("m:world:0", "m:bd:0"). Each waiting person is one hibernating
// WebSocket. The first frame is { t: "find", blocked: [...] }; then: shared interests first, anyone after 8 s
// (LIMITS.randomAfterMs, via an alarm). A pair gets a fresh private ChatRoomDO and a signed token each, then this
// socket closes — the 1-to-1 chat runs on its own socket (/ws/chat/<id>).
// The instance named "again" only does "Talk again": after a chat ended, both people reconnect with their old chat
// token (checked by the worker); they are paired into a new chat only if both arrive within 60 s.
// An instance named "knock:<friend key>" is one person's anonymous-link door: visitors wait here (stranger-core/knock.js)
// until the owner answers — then the same pair() as every match.
import { DurableObject } from 'cloudflare:workers';
import { frame, LIMITS, PING, PONG, parseClient } from '../../stranger-core/protocol.js';
import { pickPartner, sweep } from '../../stranger-core/matching.js';
import { chatToken, randomId } from '../../stranger-core/identity.js';
import { AGAIN_WINDOW_MS } from '../../stranger-core/moderation.js';
import { KNOCK, knockGate, knockDeclined, visitorLeft, acceptAway } from '../../stranger-core/knock.js';
import { whoFrom, type Env, type Who } from './env';

interface Att extends Who { interests: string[]; since: number; blocked: string[]; last?: string; ready: boolean; region: string; again?: string }

export class MatchmakerDO extends DurableObject<Env> {
  shard = '';
  lastReport = 0;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));   // heartbeats never wake this object
  }

  async fetch(req: Request) {
    const who = whoFrom(req);
    if (!who || req.headers.get('upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const u = new URL(req.url);
    this.shard = u.searchParams.get('shard') || this.shard;
    await this.ctx.storage.put('shard', this.shard);
    if (u.searchParams.get('knock')) return this.openKnock(who, u);
    const pair = new WebSocketPair();
    const att: Att = { ...who, interests: (u.searchParams.get('interests') || '').split(',').filter(Boolean), since: Date.now(), blocked: [],
      last: u.searchParams.get('last') || undefined, ready: false, region: u.searchParams.get('region') || 'world', pk: u.searchParams.get('pk') || '' } as any;
    const again = u.searchParams.get('again') || '';
    if (again) {   // "Talk again": wait (max 60 s) for the other person of that chat; the same device tapping twice → newer wins
      att.again = again;
      for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment() as Att; if (a && a.again === again && a.device === who.device) try { w.close(1000, 'replaced'); } catch (_) {} }
    }
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment(att);
    if (again) {
      pair[1].send(frame('again_waiting', { ms: AGAIN_WINDOW_MS }));
      const other = this.ctx.getWebSockets().find((w) => { if (w === pair[1] || w.readyState !== WebSocket.OPEN) return false; const a = w.deserializeAttachment() as Att; return !!a && a.again === again && a.device !== who.device; });
      if (other) await this.pair({ ws: pair[1], a: att }, { ws: other, a: other.deserializeAttachment() as Att }, []);
      else await this.scheduleSweep(Date.now() + AGAIN_WINDOW_MS);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    pair[1].send(frame('queued', { interests: att.interests, region: att.region }));
    this.reportCount();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  // ── one person's anonymous link ──
  knocks() { return this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN).map((w) => ({ ws: w, a: w.deserializeAttachment() as any })).filter((x) => x.a && x.a.knock === 'ask' && !x.a.taken); }
  ownerOf(friend: string): any { return this.env.FRIEND.get(this.env.FRIEND.idFromName(friend)); }
  /** say one last thing to a knock socket and close it (marked first, so its close isn't reported as "left") */
  endKnock(ws: WebSocket, t: string, data: Record<string, unknown> = {}) {
    try { const a = ws.deserializeAttachment() as any; a.taken = true; ws.serializeAttachment(a); ws.send(frame(t, data)); ws.close(1000, t); } catch (_) {}
  }
  // the open requests (storage "pend"): one per visitor, kept when the visitor's page closes (stranger-core/knock.js) —
  // { kid, owner, mem (to make the saved chat later), since, src, about, away, push, missAt }; "done": accepted while away → the chat
  async pend(): Promise<Record<string, any>> { return (await this.ctx.storage.get('pend')) || {}; }
  async savePend(p: Record<string, any>) { await this.ctx.storage.put('pend', p); }
  memOf(a: any) { return { device: a.device, friend: a.friend, pub: a.pub, nick: a.nick, emoji: a.emoji, hue: a.hue, pk: a.pk || '' }; }
  async openKnock(who: Who, u: URL) {
    const now = Date.now(), side = u.searchParams.get('knock')!, kid = u.searchParams.get('kid') || '', owner = u.searchParams.get('owner') || '';
    const p = new WebSocketPair(), ws = p[1], done = () => new Response(null, { status: 101, webSocket: p[0] });
    const a: any = { ...who, interests: [], since: now, blocked: [], ready: false, region: 'world', pk: u.searchParams.get('pk') || '', knock: side, kid, owner, src: ['confess', 'reply'].includes(u.searchParams.get('src') || '') ? u.searchParams.get('src') : '' };
    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment(a);
    if (side === 'answer') { await this.answer(ws, a, kid, owner); return done(); }
    const pend = await this.pend();
    const saved: any = (await this.ctx.storage.get('done:' + kid)) || null;   // accepted while this page was away: straight to the saved chat
    if (saved && saved.device === who.device) { this.endKnock(ws, 'knock_saved', { lc: saved.lc }); return done(); }
    for (const x of this.knocks()) if (x.a.device === who.device && x.ws !== ws) {   // the same visitor again (a reconnect): the newer socket wins, the clock keeps running
      if (x.a.kid !== kid) { delete pend[x.a.kid]; this.ctx.waitUntil(this.ownerOf(owner).knockGone(x.a.kid).catch(() => {})); }
      this.endKnock(x.ws, 'replaced');
    }
    for (const [k, e] of Object.entries(pend)) if (k !== kid && e.mem.device === who.device) { delete pend[k]; this.ctx.waitUntil(this.ownerOf(owner).knockGone(k).catch(() => {})); }   // an older request of theirs (page away)
    if (pend[kid]) a.since = pend[kid].since;
    ws.serializeAttachment(a);
    const live = this.knocks(), liveKids = new Set(live.map((x) => x.a.kid));
    if (live.length + Object.keys(pend).filter((k) => !liveKids.has(k)).length > KNOCK.maxWaiting) { this.endKnock(ws, 'knock_busy'); return done(); }   // on the page + away
    const book: any = (await this.ctx.storage.get('knockBook')) || {};
    const wait = knockGate(book, who.pub, kid, now);
    if (wait) { this.endKnock(ws, 'knock_wait', { ms: wait }); return done(); }
    await this.ctx.storage.put('knockBook', book);
    const about = a.src === 'confess' ? String(u.searchParams.get('about') || '').slice(0, 40) : '';   // the confession's name ("…about your confession '<name>'")
    pend[kid] = { kid, owner, mem: this.memOf(a), since: a.since, src: a.src, about, away: 0, push: false, missAt: 0 };
    await this.savePend(pend);
    ws.send(frame('knock_waiting', { ms: Math.max(1000, a.since + KNOCK.waitMs - now) }));
    await this.scheduleSweep(a.since + KNOCK.waitMs);
    const res = await this.ownerOf(owner).knock({ id: kid, pub: who.pub, emoji: who.emoji, hue: who.hue, at: a.since, ...(a.src ? { src: a.src } : {}), ...(about ? { about } : {}) });
    if (res === 'off') { const p2 = await this.pend(); delete p2[kid]; await this.savePend(p2); this.endKnock(ws, 'knock_off'); }
    else if (res === 'waiting' && !a.src) { try { ws.send(frame('knock_offline', {})); } catch (_) { /* gone */ } }   // the owner isn't in the app: they get a push; the visitor keeps waiting (notifications / a message after a minute)
    return done();
  }
  /** the owner lets a visitor in: on the page → a live match; away with notifications → a saved chat + a push; else "gone" (missed) */
  async answer(ws: WebSocket, a: any, kid: string, owner: string) {
    const ask = this.knocks().find((x) => x.a.kid === kid);
    const pend = await this.pend(), e = pend[kid];
    if (ask && (await this.pair({ ws, a }, ask, []))) { delete pend[kid]; await this.savePend(pend); }
    else if (!ask && acceptAway(e) === 'saved') {
      const chat = randomId(12);
      try { await (this.env.LINKCHAT.get(this.env.LINKCHAT.idFromName('l:' + chat)) as any).init(chat, this.memOf(a), e.mem, e.src || ''); }
      catch (_) { this.endKnock(ws, 'knock_gone'); return; }
      delete pend[kid]; await this.savePend(pend);
      await this.ctx.storage.put('done:' + kid, { lc: chat, device: e.mem.device, at: Date.now() });
      this.ctx.waitUntil((this.env.GUARD.get(this.env.GUARD.idFromName('global')) as any).count('lc_start').catch(() => {}));
      this.endKnock(ws, 'knock_saved', { lc: chat });
      this.ctx.waitUntil(this.ownerOf(e.mem.friend).pushTo({ k: 'knock_ok', f: chat, n: String(a.nick || '').slice(0, 40) }, 86400, 'high').catch(() => {}));   // "they accepted your chat request"
    } else {
      if (e && !ask) { delete pend[kid]; await this.savePend(pend); this.ctx.waitUntil(this.ownerOf(owner).knockGone(kid, true).catch(() => {})); this.endKnock(ws, 'knock_gone'); return; }
      this.endKnock(ws, 'knock_gone');
    }
    this.ctx.waitUntil(this.ownerOf(owner).knockGone(kid).catch(() => {}));
  }
  /** RPC from the owner's FriendDO: "not now" (one visitor) / the link was turned off (all of them) */
  async declineKnock(kid: string) {
    const x = this.knocks().find((k) => k.a.kid === kid), pend = await this.pend(), e = pend[kid];
    if (!x && !e) return;
    const book: any = (await this.ctx.storage.get('knockBook')) || {};
    knockDeclined(book, x ? x.a.pub : e.mem.pub, Date.now());
    await this.ctx.storage.put('knockBook', book);
    delete pend[kid]; await this.savePend(pend);
    if (x) this.endKnock(x.ws, 'knock_no');
  }
  async closeKnocks() { for (const x of this.knocks()) this.endKnock(x.ws, 'knock_off'); await this.savePend({}); }
  /** the visitor's page closed (or "Cancel"): cancel = gone at once; else kept (notifications on) or missed after the grace time */
  async visitorGone(a: any, cancel: boolean) {
    const pend = await this.pend(), e = pend[a.kid];
    if (!e) return;
    if (this.knocks().some((x) => x.a.kid === a.kid)) return;   // a newer socket of theirs is here
    if (cancel) { delete pend[a.kid]; await this.savePend(pend); await this.ownerOf(a.owner).knockGone(a.kid).catch(() => {}); return; }
    const push = await this.ownerOf(e.mem.friend).hasPush('knock_ok').catch(() => false);
    Object.assign(e, visitorLeft(push, Date.now()));
    await this.savePend(pend);
    if (e.missAt) await this.scheduleSweep(e.missAt);
    await this.ownerOf(a.owner).knockAway(a.kid, push).catch(() => {});
  }
  /** the alarm: requests whose visitor left without notifications (grace over) → missed; a day old → closed */
  async sweepKnocks(now: number) {
    const pend = await this.pend(); let changed = false, next = 0;
    const live = new Set(this.knocks().map((x) => x.a.kid));
    for (const [k, e] of Object.entries(pend)) {
      const end = e.since + KNOCK.waitMs;
      if (now >= end - 50) {
        for (const x of this.knocks()) if (x.a.kid === k) this.endKnock(x.ws, 'knock_timeout');
        delete pend[k]; changed = true; this.ctx.waitUntil(this.ownerOf(e.owner).knockGone(k, true).catch(() => {})); continue;
      }
      if (!live.has(k) && e.missAt && now >= e.missAt - 50) { delete pend[k]; changed = true; this.ctx.waitUntil(this.ownerOf(e.owner).knockGone(k, true).catch(() => {})); continue; }
      const at = !live.has(k) && e.missAt ? Math.min(e.missAt, end) : end;
      next = next ? Math.min(next, at) : at;
    }
    if (changed) await this.savePend(pend);
    if (next) await this.scheduleSweep(next);
    for (const k of await this.ctx.storage.list({ prefix: 'done:' })) if (now - ((k[1] as any).at || 0) > KNOCK.doneMs) await this.ctx.storage.delete(k[0]);
  }

  /** people searching right now. A socket we haven't heard from for 35 s (the app pings every 15 s) is a ghost — a phone
   *  that left while offline, so its goodbye never came: it is closed and never matched (someone would get an empty chat) */
  waiting(except?: WebSocket) {
    const now = Date.now();
    return this.ctx.getWebSockets().filter((w) => w !== except && w.readyState === WebSocket.OPEN).filter((w) => {
      const a = w.deserializeAttachment() as any;
      const heard = Math.max(this.ctx.getWebSocketAutoResponseTimestamp(w)?.getTime() || 0, a?.since || 0, a?.heard || 0);
      if (now - heard > LIMITS.staleSocketMs - 10000) { try { w.close(4005, 'stale'); } catch (_) {} return false; }
      return true;
    }).map((w) => ({ ws: w, a: w.deserializeAttachment() as Att })).filter((x) => x.a && x.a.ready && !(x.a as any).taken);   // (taken = being paired right now)
  }
  toW(x: { ws: WebSocket; a: Att }) { return { id: x.a.device, key: x.a.pub, interests: x.a.interests, since: x.a.since, blocked: x.a.blocked, last: x.a.last, ws: x.ws, a: x.a }; }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const p = parseClient(raw);
    if (!p.ok) return ws.send(frame('error', { code: p.code }));
    const m = p.msg;
    if (m.t === 'find') {
      const a = ws.deserializeAttachment() as Att;
      (a as any).heard = Date.now();
      if (a.again || (a as any).knock) return;   // "Talk again" and anonymous-link sockets never join the random pool
      a.blocked = m.blocked; a.ready = true;
      ws.serializeAttachment(a);
      await this.tryMatch(ws);
    } else if (m.t === 'knock_cancel') {
      const a = ws.deserializeAttachment() as any;
      if (a && a.knock === 'ask' && !a.taken) { a.taken = true; ws.serializeAttachment(a); try { ws.send(frame('knock_cancelled')); ws.close(1000, 'cancelled'); } catch (_) {} await this.visitorGone(a, true); }
    } else if (m.t === 'leave' || m.t === 'skip') {
      ws.close(1000, 'left');
      this.reportCount();
    }
  }

  async tryMatch(ws: WebSocket) {
    const meA = ws.deserializeAttachment() as Att;
    const me = this.toW({ ws, a: meA });
    const pool = this.waiting(ws).map((x) => this.toW(x));
    const hit = pickPartner(me, pool, Date.now());
    if (hit) return this.pair(me, hit.partner as any, hit.common);
    // nobody yet: check again when the interest-only window ends, and when a repeat match becomes allowed
    if (meA.interests.length) await this.scheduleSweep(meA.since + LIMITS.randomAfterMs);
    const later = meA.since + LIMITS.repeatAfterMs;
    if (pool.length && pickPartner(me, pool, later)) await this.scheduleSweep(later);   // only the person we just met is here
  }

  async scheduleSweep(at: number) {
    const cur = await this.ctx.storage.getAlarm();
    if (!cur || cur > at) await this.ctx.storage.setAlarm(Math.max(Date.now() + 50, at));
  }

  async alarm() {
    const now = Date.now();
    let againNext = 0;
    for (const w of this.ctx.getWebSockets()) {   // "Talk again" requests older than 60 s: the other person didn't tap in time
      const a = w.deserializeAttachment() as Att;
      if (!a || !a.again) continue;
      if (now - a.since >= AGAIN_WINDOW_MS - 50) { try { w.send(frame('again_timeout')); w.close(1000, 'timeout'); } catch (_) {} }
      else againNext = againNext ? Math.min(againNext, a.since + AGAIN_WINDOW_MS) : a.since + AGAIN_WINDOW_MS;
    }
    if (againNext) await this.scheduleSweep(againNext);
    if (this.shard === 'knock' || (await this.ctx.storage.get('pend'))) await this.sweepKnocks(now);   // anonymous-link requests (stranger-core/knock.js)
    const pool = this.waiting().map((x) => this.toW(x));
    for (const [a, b, common] of sweep(pool, now)) await this.pair(a as any, b as any, common);
    const left = this.waiting().map((x) => x.a).filter((a) => a.interests.length && now - a.since < LIMITS.randomAfterMs);
    if (left.length) await this.scheduleSweep(Math.min(...left.map((a) => a.since + LIMITS.randomAfterMs)));
    const rest = this.waiting().map((x) => this.toW(x));
    const soon = rest.filter((w) => now - w.since < LIMITS.repeatAfterMs && pickPartner(w, rest.filter((o) => o !== w), w.since + LIMITS.repeatAfterMs)).map((w) => w.since + LIMITS.repeatAfterMs);
    if (soon.length) await this.scheduleSweep(Math.min(...soon));
  }

  async pair(x: { ws: WebSocket; a: Att }, y: { ws: WebSocket; a: Att }, common: string[]) {
    // Claim both people BEFORE any await: setting up the chat is a call to another object, and while it runs this object
    // takes new events — another search could otherwise pick one of these two again (a double match: one partner left
    // alone in an empty chat). Re-read from the sockets: the copies in x / y may be stale.
    const ax = x.ws.deserializeAttachment() as any, ay = y.ws.deserializeAttachment() as any;
    if (!ax || !ay || ax.taken || ay.taken || x.ws.readyState !== WebSocket.OPEN || y.ws.readyState !== WebSocket.OPEN) return false;
    ax.taken = ay.taken = true; x.ws.serializeAttachment(ax); y.ws.serializeAttachment(ay);
    x = { ws: x.ws, a: ax }; y = { ws: y.ws, a: ay };
    const chat = randomId(12);
    const room = this.env.CHATROOM.get(this.env.CHATROOM.idFromName('p:' + chat));
    try { await room.initPrivate(chat, [x.a, y.a], common); }
    catch (e) { for (const z of [x, y]) { try { const a = z.ws.deserializeAttachment() as any; a.taken = false; z.ws.serializeAttachment(a); } catch (_) {} } throw e; }
    // a random stranger stays "Stranger" (avatar only) until both tap Add friend — then their Mask ID is shown
    const peer = (a: Att) => ({ emoji: a.emoji, hue: a.hue, pub: a.pub, friend: a.friend });
    // an anonymous-link / 💌-reply / confession chat is also saved (LinkChatDO "l:<chat>") for both sides
    let lc = '';
    const ka: any = x.a, kb: any = y.a;
    if (ka.knock && kb.knock) {
      const own: any = ka.knock === 'answer' ? ka : kb, vis: any = ka.knock === 'answer' ? kb : ka;
      const mem = (a: any) => ({ device: a.device, friend: a.friend, pub: a.pub, nick: a.nick, emoji: a.emoji, hue: a.hue, pk: a.pk || '' });
      try { await (this.env.LINKCHAT.get(this.env.LINKCHAT.idFromName('l:' + chat)) as any).init(chat, mem(own), mem(vis), vis.src || own.src || ''); lc = chat; } catch (_) { lc = ''; }
    }
    this.ctx.waitUntil((this.env.GUARD.get(this.env.GUARD.idFromName('global')) as any).count(lc ? 'lc_start' : (ka.knock || kb.knock) ? 'pair_other' : 'pair_random').catch(() => {}));   // admin stats (counts only)
    for (const [me, other] of [[x, y], [y, x]] as const) {
      const token = await chatToken(this.env.HMAC_SECRET, chat, me.a.device);
      try {
        me.ws.send(frame('matched', { chat, token, peer: peer(other.a), common, again: !!x.a.again, ...((x.a as any).knock ? { knock: true, ...((x.a as any).src || (other.a as any).src ? { src: (x.a as any).src || (other.a as any).src } : {}) } : {}), peerPk: (other.a as any).pk || '', ...(lc ? { lc } : {}) }));   // the peer's key for this chat only
        me.ws.close(1000, 'matched');
      } catch (_) {}
    }
    const guard = this.env.GUARD.get(this.env.GUARD.idFromName('global'));
    this.ctx.waitUntil(guard.count('match'));
    this.reportCount(true);
    return true;
  }

  async webSocketClose(ws: WebSocket) { this.gone(ws); }
  async webSocketError(ws: WebSocket) { this.gone(ws); }
  gone(ws: WebSocket) {
    const a = ws.deserializeAttachment() as any;
    if (a && a.knock === 'ask' && !a.taken) { a.taken = true; try { ws.serializeAttachment(a); } catch (_) {} this.ctx.waitUntil(this.visitorGone(a, false).catch(() => {})); }   // the visitor's page closed: kept, or missed after the grace time
    this.reportCount();
  }

  /** Tell GuardDO how many are waiting here (throttled to once per 10 s, except when it reaches 0). */
  reportCount(force = false) {
    const n = this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN).length;
    const now = Date.now();
    if (!force && n > 0 && now - this.lastReport < 10000) return;
    this.lastReport = now;
    this.ctx.waitUntil((async () => {
      if (!this.shard) this.shard = (await this.ctx.storage.get('shard')) || 'unknown';
      if (this.shard === 'knock') return;   // one object per person: not part of the queue counts
      await this.env.GUARD.get(this.env.GUARD.idFromName('global')).report('m:' + this.shard, n);
    })().catch(() => {}));
  }
}
