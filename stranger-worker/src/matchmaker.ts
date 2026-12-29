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
import { KNOCK, knockGate, knockDeclined } from '../../stranger-core/knock.js';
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
  async openKnock(who: Who, u: URL) {
    const now = Date.now(), side = u.searchParams.get('knock')!, kid = u.searchParams.get('kid') || '', owner = u.searchParams.get('owner') || '';
    const p = new WebSocketPair(), ws = p[1], done = () => new Response(null, { status: 101, webSocket: p[0] });
    const a: any = { ...who, interests: [], since: now, blocked: [], ready: false, region: 'world', pk: u.searchParams.get('pk') || '', knock: side, kid, owner, src: ['confess', 'reply'].includes(u.searchParams.get('src') || '') ? u.searchParams.get('src') : '' };
    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment(a);
    if (side === 'answer') {
      const ask = this.knocks().find((x) => x.a.kid === kid);
      if (!ask || !(await this.pair({ ws, a }, ask, []))) this.endKnock(ws, 'knock_gone');
      this.ctx.waitUntil(this.ownerOf(owner).knockGone(kid).catch(() => {}));
      return done();
    }
    for (const x of this.knocks()) if (x.a.device === who.device && x.ws !== ws) {   // the same visitor again (a reconnect): the newer socket wins, the clock keeps running
      if (x.a.kid === kid) a.since = x.a.since;
      else this.ctx.waitUntil(this.ownerOf(owner).knockGone(x.a.kid).catch(() => {}));
      this.endKnock(x.ws, 'replaced');
    }
    ws.serializeAttachment(a);
    if (this.knocks().length > KNOCK.maxWaiting) { this.endKnock(ws, 'knock_busy'); return done(); }
    const book: any = (await this.ctx.storage.get('knockBook')) || {};
    const wait = knockGate(book, who.pub, kid, now);
    if (wait) { this.endKnock(ws, 'knock_wait', { ms: wait }); return done(); }
    await this.ctx.storage.put('knockBook', book);
    ws.send(frame('knock_waiting', { ms: Math.max(1000, a.since + KNOCK.waitMs - now) }));
    await this.scheduleSweep(a.since + KNOCK.waitMs);
    const about = a.src === 'confess' ? String(u.searchParams.get('about') || '').slice(0, 40) : '';   // the confession's name ("…about your confession '<name>'")
    const res = await this.ownerOf(owner).knock({ id: kid, pub: who.pub, emoji: who.emoji, hue: who.hue, at: a.since, ...(a.src ? { src: a.src } : {}), ...(about ? { about } : {}) });
    if (res === 'off') this.endKnock(ws, 'knock_off');
    else if (res === 'waiting' && !a.src) { try { ws.send(frame('knock_offline', {})); } catch (_) { /* gone */ } }   // the owner isn't in the app: they get a push; the visitor can leave a message now
    return done();
  }
  /** RPC from the owner's FriendDO: "not now" (one visitor) / the link was turned off (all of them) */
  async declineKnock(kid: string) {
    const x = this.knocks().find((k) => k.a.kid === kid);
    if (!x) return;
    const book: any = (await this.ctx.storage.get('knockBook')) || {};
    knockDeclined(book, x.a.pub, Date.now());
    await this.ctx.storage.put('knockBook', book);
    this.endKnock(x.ws, 'knock_no');
  }
  closeKnocks() { for (const x of this.knocks()) this.endKnock(x.ws, 'knock_off'); }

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
    for (const x of this.knocks()) {   // visitors of an anonymous link: nobody answered in time
      const until = x.a.since + KNOCK.waitMs;
      if (now < until - 50) { await this.scheduleSweep(until); continue; }
      this.endKnock(x.ws, 'knock_timeout');
      this.ctx.waitUntil(this.ownerOf(x.a.owner).knockGone(x.a.kid, true).catch(() => {}));
    }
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
    if (a && a.knock === 'ask' && !a.taken) { a.taken = true; try { ws.serializeAttachment(a); } catch (_) {} this.ctx.waitUntil(this.ownerOf(a.owner).knockGone(a.kid, true).catch(() => {})); }   // the visitor left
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
