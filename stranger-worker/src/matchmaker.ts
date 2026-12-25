// MatchmakerDO — one per region + interest bucket ("m:world:0", "m:bd:0"). Each waiting person is one hibernating
// WebSocket. The first frame is { t: "find", blocked: [...] }; then: shared interests first, anyone after 8 s
// (LIMITS.randomAfterMs, via an alarm). A pair gets a fresh private ChatRoomDO and a signed token each, then this
// socket closes — the 1-to-1 chat runs on its own socket (/ws/chat/<id>).
// The instance named "again" only does "Talk again": after a chat ended, both people reconnect with their old chat
// token (checked by the worker); they are paired into a new chat only if both arrive within 60 s.
import { DurableObject } from 'cloudflare:workers';
import { frame, LIMITS, PING, PONG, parseClient } from '../../stranger-core/protocol.js';
import { pickPartner, sweep } from '../../stranger-core/matching.js';
import { chatToken, randomId } from '../../stranger-core/identity.js';
import { AGAIN_WINDOW_MS } from '../../stranger-core/moderation.js';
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

  waiting(except?: WebSocket) {
    return this.ctx.getWebSockets().filter((w) => w !== except && w.readyState === WebSocket.OPEN).map((w) => ({ ws: w, a: w.deserializeAttachment() as Att })).filter((x) => x.a && x.a.ready && !(x.a as any).taken);   // (taken = being paired right now)
  }
  toW(x: { ws: WebSocket; a: Att }) { return { id: x.a.device, key: x.a.pub, interests: x.a.interests, since: x.a.since, blocked: x.a.blocked, last: x.a.last, ws: x.ws, a: x.a }; }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const p = parseClient(raw);
    if (!p.ok) return ws.send(frame('error', { code: p.code }));
    const m = p.msg;
    if (m.t === 'find') {
      const a = ws.deserializeAttachment() as Att;
      if (a.again) return;   // "Talk again" sockets never join the random pool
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
    for (const [me, other] of [[x, y], [y, x]] as const) {
      const token = await chatToken(this.env.HMAC_SECRET, chat, me.a.device);
      try {
        me.ws.send(frame('matched', { chat, token, peer: peer(other.a), common, again: !!x.a.again, peerPk: (other.a as any).pk || '' }));   // the peer's key for this chat only
        me.ws.close(1000, 'matched');
      } catch (_) {}
    }
    const guard = this.env.GUARD.get(this.env.GUARD.idFromName('global'));
    this.ctx.waitUntil(guard.count('match'));
    this.reportCount(true);
  }

  async webSocketClose(ws: WebSocket) { this.reportCount(); }
  async webSocketError(ws: WebSocket) { this.reportCount(); }

  /** Tell GuardDO how many are waiting here (throttled to once per 10 s, except when it reaches 0). */
  reportCount(force = false) {
    const n = this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN).length;
    const now = Date.now();
    if (!force && n > 0 && now - this.lastReport < 10000) return;
    this.lastReport = now;
    this.ctx.waitUntil((async () => {
      if (!this.shard) this.shard = (await this.ctx.storage.get('shard')) || 'unknown';
      await this.env.GUARD.get(this.env.GUARD.idFromName('global')).report('m:' + this.shard, n);
    })().catch(() => {}));
  }
}
