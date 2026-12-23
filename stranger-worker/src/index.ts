// Stranger worker — routes HTTP and WebSocket requests to the Durable Objects.
//   GET  /health                      ok + usage stage (the Vercel config endpoint polls this)
//   GET  /config                      backend, ws base URL, online counts, rooms, quota state, push key
//   GET  /ws/match?device&region&interests&last        → MatchmakerDO (region + interest bucket)
//   GET  /ws/match?device&again=<chat>&token           → MatchmakerDO "again" ("Talk again": both within 60 s)
//   GET  /ws/chat/<id>?device&token&nick               → ChatRoomDO "p:<id>"
//   GET  /ws/room/<room>?device&nick                   → ChatRoomDO "r:<room>#<shard>"
//   POST /api/group {device,title,avatar,color}        → a private group chat owned by your Mask (+ its invite code)
//   GET  /ws/group/<id>?device[&code]                  → ChatRoomDO "g:<id>" (members; code = invite link → join)
//   POST /api/group/respond {device,group,invite,join,report?} → accept / decline a group invite (or report it)
//   GET  /ws/friend?device&nick                        → FriendDO (your friend address)
//   POST /api/friend/redeem {device,to,code,nick}      → friend invite link
//   POST /api/push/subscribe {device,subscription}     → web push ("New message" only)
//   POST /api/mask {device,lang}                       → this device's Mask ID (made on first visit)
//   POST /api/mask/update {device,name?,avatar?,color?} → change name (3/day, number kept) / avatar
//   POST /api/rate {device,chat,token,up}              → 👍/👎 after a 1-to-1 chat (3 👎 in 24 h → review)
//   /admin/*  (Authorization: Bearer ADMIN_TOKEN)      → reports, bans, usage, online (admin.html)
// Every new socket: valid device id, per-IP connection limit, ban check, new-device first-seen, quota stage.
import { PROTO, TOPIC_ROOMS, REGIONS, REPORT_REASONS, frame, cleanNick, cleanInterests } from '../../stranger-core/protocol.js';
import { publicKey, friendKey, ipHash, chatToken, validDevice, randomId } from '../../stranger-core/identity.js';
import { matchShard } from '../../stranger-core/matching.js';
import { abuseReason } from '../../stranger-core/filters.js';
import { Window } from '../../stranger-core/limits.js';
import { usageStage } from '../../stranger-core/moderation.js';
import { RATE_AFTER_MS } from '../../stranger-core/masks.js';
import { json, safeEqual, whoHeaders, extraTerms, type Env, type Who } from './env';

export { MatchmakerDO } from './matchmaker';
export { ChatRoomDO } from './chatroom';
export { FriendDO } from './friend';
export { ModerationDO } from './moderation';
export { GuardDO } from './guard';

// ── per-isolate state (approximate on purpose; Durable Objects hold the real state) ──
const ipConnects = new Window(30, 60000);         // 30 new sockets per IP per minute
const ipApi = new Window(60, 60000);               // 60 API calls per IP per minute
const modCache = new Map<string, { at: number; v: any }>();
let pending = 0, lastFlush = 0;
let stage = usageStage(0, 100000), stageAt = 0;

const guard = (env: Env): any => env.GUARD.get(env.GUARD.idFromName('global'));
const moderation = (env: Env): any => env.MODERATION.get(env.MODERATION.idFromName('global'));

/** Count this request; every 25 requests (or 20 s) the isolate's tally goes to GuardDO and the stage comes back. */
function countUsage(env: Env, ctx: ExecutionContext, force = false) {
  pending++;
  const now = Date.now();
  if (force || pending >= 25 || now - lastFlush > 20000) {
    const n = pending; pending = 0; lastFlush = now;
    const p = guard(env).addUsage(n).then((r) => { stage = r.stage; stageAt = Date.now(); return r; });
    ctx.waitUntil(p.catch(() => {}));
    return p;
  }
  return null;
}
async function currentStage(env: Env, ctx: ExecutionContext) {
  if (Date.now() - stageAt > 30000) { const r = await countUsage(env, ctx, true); if (r) return r.stage; }
  return stage;
}

/** Extra allowed origins as one anchored regex (Vercel previews of this project only). Empty = none. */
let patSrc: string | null = null, pat = /$^/;
function originPattern(env: Env): RegExp {
  const src = env.ALLOWED_ORIGIN_PATTERN || '';
  if (src !== patSrc) { patSrc = src; try { pat = src && src.startsWith('^') && src.endsWith('$') ? new RegExp(src) : /$^/; } catch { pat = /$^/; } }
  return pat;
}

/** The page's origin is one of ALLOWED_ORIGINS (exact) or matches ALLOWED_ORIGIN_PATTERN. No origin = not allowed. */
function originAllowed(o: string | null, env: Env): boolean {
  return !!o && (env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(o) || originPattern(env).test(o));
}

function cors(req: Request, env: Env): Record<string, string> {
  const o = req.headers.get('origin') || '';
  const ok = originAllowed(o, env);
  return ok ? { 'access-control-allow-origin': o, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, OPTIONS', vary: 'origin' } : {};
}

/** A WebSocket that only says one thing and closes (a browser can't read an HTTP error on a WebSocket). */
function wsSay(t: string, data: Record<string, unknown> = {}, code = 4000) {
  const pair = new WebSocketPair();
  pair[1].accept();
  pair[1].send(frame(t, data));
  pair[1].close(code, t);
  return new Response(null, { status: 101, webSocket: pair[0] });
}

const sha256 = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, '0')).join('');

/** Who is this device (keys derived with the server secret, plus its Mask) — or why it may not connect.
 *  On the wire the Mask travels in the existing fields: nick = Mask ID ("SilentTiger#4821"), emoji = avatar id,
 *  hue = colour index. */
async function identify(env: Env, device: string, ip: string, lang = 'en'): Promise<{ who?: Who; deny?: Response; mask?: any }> {
  if (!validDevice(device)) return { deny: wsSay('error', { code: 'bad_device' }) };
  const [pub, friend, iph] = await Promise.all([publicKey(env.HMAC_SECRET, device), friendKey(env.HMAC_SECRET, device), ipHash(env.HMAC_SECRET, ip)]);
  const key = device + '|' + iph;
  let c = modCache.get(key);
  if (!c || Date.now() - c.at > 60000) {
    c = { at: Date.now(), v: await moderation(env).check(device, iph, lang === 'bn' ? 'bn' : 'en') };
    modCache.set(key, c);
    if (modCache.size > 5000) modCache.delete(modCache.keys().next().value!);
  }
  if (c.v.banned) return { deny: wsSay('banned', { until: c.v.until }, 4003) };
  const m = c.v.mask;
  return { who: { device, pub, friend, iph, firstSeen: c.v.firstSeen, nick: m.id, emoji: m.avatar, hue: m.color }, mask: m };
}
const forgetDevice = (device: string) => { for (const k of modCache.keys()) if (k.startsWith(device + '|')) modCache.delete(k); };

async function readJson(req: Request) { try { return await req.json() as any; } catch (_) { return {}; } }

/** tests only: forget the per-isolate caches (quota stage, ban checks) */
export const _test = { reset() { stageAt = 0; pending = 0; lastFlush = 0; modCache.clear(); } };

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url), path = url.pathname;
    const ip = req.headers.get('cf-connecting-ip') || '0.0.0.0';
    const h = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (!env.HMAC_SECRET) return json({ ok: false, error: 'HMAC_SECRET not set' }, 503, h);
    countUsage(env, ctx);

    // ── public HTTP ──
    if (path === '/health') {
      const r = await guard(env).addUsage(0);
      return json({ ok: true, proto: PROTO, backend: 'cf', usagePct: Math.round(r.stage.pct * 1000) / 10, roomsOpen: r.stage.roomsOpen, newSessions: r.stage.newSessions, at: Date.now() }, 200, { ...h, 'cache-control': 'no-store' });
    }
    if (path === '/config' || path === '/stats') {
      const s = await guard(env).status();
      const base = `wss://${url.host}`;
      return json({ proto: PROTO, backend: 'cf', ws: base, online: s.online.total, rooms: TOPIC_ROOMS.map((r) => ({ room: r, online: s.online.rooms[r] || 0 })),
        regions: REGIONS, roomsOpen: s.stage.roomsOpen, full: !s.stage.newSessions, newSessions: s.stage.newSessions, usagePct: s.pct, overflow: !!env.ORACLE_WS_URL, vapid: env.VAPID_PUBLIC_KEY || null },
        200, { ...h, 'cache-control': 'public, max-age=30' });
    }

    // ── WebSockets ──
    if (path.startsWith('/ws/')) {
      if (req.headers.get('upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
      // only our own pages may open sockets (browsers always send Origin on a WebSocket; other sites and bare scripts are refused)
      if (!originAllowed(req.headers.get('origin'), env)) return new Response('origin not allowed', { status: 403 });
      // 18+ gate: the app adds age=18 only after "I am 18 or older and agree to the rules" is ticked
      if (url.searchParams.get('age') !== '18') return wsSay('rules_required');
      if (!ipConnects.hit(ip)) return wsSay('error', { code: 'slow_down' });
      const st = await currentStage(env, ctx);
      const isRoom = path.startsWith('/ws/room/') || path.startsWith('/ws/group/');
      if (!st.newSessions && !path.startsWith('/ws/friend') && !path.startsWith('/ws/chat/')) {   // existing chats stay put
        ctx.waitUntil(guard(env).count('full'));
        return wsSay('full', { overflow: !!env.ORACLE_WS_URL });
      }
      if (isRoom && !st.roomsOpen) return wsSay('rooms_full');
      const { who, deny } = await identify(env, url.searchParams.get('device') || '', ip, url.searchParams.get('lang') || 'en');
      if (deny) return deny;
      const fwd = (stub: { fetch: (r: Request) => Promise<Response> }, params: Record<string, string>) => {
        const u = new URL('https://do/' + path);
        for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
        return stub.fetch(new Request(u.toString(), { headers: { upgrade: 'websocket', ...whoHeaders(who!) } }));
      };

      if (path === '/ws/match' && url.searchParams.get('again')) {   // "Talk again": only the two people of that chat, both within 60 s
        const chat = url.searchParams.get('again')!;
        if (!/^[a-z0-9]{8,32}$/.test(chat) || !safeEqual(await chatToken(env.HMAC_SECRET, chat, who!.device), url.searchParams.get('token') || '')) return wsSay('error', { code: 'bad_token' });
        return fwd(env.MATCHMAKER.get(env.MATCHMAKER.idFromName('again')), { shard: 'again', again: chat });
      }
      if (path === '/ws/match') {
        const region = REGIONS.includes(url.searchParams.get('region') || '') ? url.searchParams.get('region')! : 'world';
        const interests = cleanInterests((url.searchParams.get('interests') || '').split(','));
        const shard = matchShard(region, interests, Number(env.MATCH_BUCKETS) || 1);
        return fwd(env.MATCHMAKER.get(env.MATCHMAKER.idFromName(shard)), { shard, region, interests: interests.join(','), last: url.searchParams.get('last') || '' });
      }
      let m = path.match(/^\/ws\/chat\/([a-z0-9]{8,32})$/);
      if (m) {
        const expect = await chatToken(env.HMAC_SECRET, m[1], who!.device);
        if (!safeEqual(expect, url.searchParams.get('token') || '')) return wsSay('error', { code: 'bad_token' });
        return fwd(env.CHATROOM.get(env.CHATROOM.idFromName('p:' + m[1])), { name: 'p:' + m[1] });
      }
      m = path.match(/^\/ws\/room\/([a-z]+)$/);
      if (m) {
        if (!TOPIC_ROOMS.includes(m[1])) return wsSay('error', { code: 'no_room' });
        const shard = await guard(env).pickShard(m[1]);
        const name = `r:${m[1]}#${shard}`;
        ctx.waitUntil(guard(env).count('room_join'));
        return fwd(env.CHATROOM.get(env.CHATROOM.idFromName(name)), { name });
      }
      m = path.match(/^\/ws\/group\/([a-z0-9]{8,32})$/);
      if (m) {
        return fwd(env.CHATROOM.get(env.CHATROOM.idFromName('g:' + m[1])), { name: 'g:' + m[1], code: (url.searchParams.get('code') || '').slice(0, 32) });
      }
      if (path === '/ws/friend') return fwd(env.FRIEND.get(env.FRIEND.idFromName(who!.friend)), {});
      return wsSay('error', { code: 'not_found' });
    }

    // ── JSON API ──
    if (path.startsWith('/api/')) {
      if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405, h);
      if (!ipApi.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
      const body = await readJson(req);
      if (String(body.age) !== '18') return json({ ok: false, error: 'rules_required' }, 403, h);
      const { who, deny, mask } = await identify(env, String(body.device || ''), ip, body.lang === 'bn' ? 'bn' : 'en');
      if (deny) return json({ ok: false, error: 'not_allowed' }, 403, h);
      if (path === '/api/mask') return json({ ok: true, mask }, 200, h);
      if (path === '/api/mask/update') {
        const ch: any = {};
        if (typeof body.name === 'string') ch.name = body.name;
        if (typeof body.avatar === 'string') ch.avatar = body.avatar;
        if (body.color !== undefined) ch.color = Number(body.color);
        const r: any = await moderation(env).updateMask(who!.device, ch, extraTerms(env));
        forgetDevice(who!.device);
        return json(r, r.ok ? 200 : 400, h);
      }
      if (path === '/api/rate') {
        const chat = String(body.chat || '');
        if (!/^[a-z0-9]{8,32}$/.test(chat) || !safeEqual(await chatToken(env.HMAC_SECRET, chat, who!.device), String(body.token || ''))) return json({ ok: false, error: 'bad_token' }, 403, h);
        const peer: any = await env.CHATROOM.get(env.CHATROOM.idFromName('p:' + chat)).peerOf(who!.device, RATE_AFTER_MS);
        if (!peer) return json({ ok: false, error: 'too_late' }, 410, h);
        const r: any = await moderation(env).rate({ rater: who!.device, chat, target: peer.device, targetPub: peer.pub, targetIph: peer.iph || '', targetMask: peer.nick || '', up: !!body.up });
        return json({ ok: !!r.ok, error: r.error }, r.ok ? 200 : 409, h);
      }
      if (path === '/api/group') {
        const st = await currentStage(env, ctx);
        if (!st.roomsOpen) return json({ ok: false, error: 'rooms_full' }, 503, h);
        let title = cleanNick(body.title) || 'Group chat';
        if (abuseReason(title, extraTerms(env))) title = 'Group chat';
        const id = randomId(9);
        const r: any = await env.CHATROOM.get(env.CHATROOM.idFromName('g:' + id)).initGroup(id, who!, title, String(body.avatar || ''), Number(body.color) || 0);
        ctx.waitUntil(guard(env).count('group_create'));
        return json({ ok: true, id, code: r.code, title }, 200, h);
      }
      if (path === '/api/group/respond') {
        const group = String(body.group || ''), invite = String(body.invite || '');
        if (!/^[a-z0-9]{8,32}$/.test(group) || !/^[a-z0-9]{4,32}$/.test(invite)) return json({ ok: false, error: 'bad_invite' }, 400, h);
        const report = REPORT_REASONS.includes(body.report) ? body.report : undefined;
        const r: any = await env.CHATROOM.get(env.CHATROOM.idFromName('g:' + group)).respond(who!, invite, !!body.join, report);
        await env.FRIEND.get(env.FRIEND.idFromName(who!.friend)).dropInvite(invite);
        return json(r, r.ok ? 200 : 410, h);
      }
      if (path === '/api/friend/redeem') {
        const to = String(body.to || ''), code = String(body.code || '');
        if (!/^[0-9a-f]{24}$/.test(to) || !code) return json({ ok: false, error: 'bad_invite' }, 400, h);
        const mine = { friend: who!.friend, nick: who!.nick, emoji: who!.emoji, hue: who!.hue };
        const r = await env.FRIEND.get(env.FRIEND.idFromName(to)).redeem(code, mine);
        if (!r.ok || !r.card) return json({ ok: false, error: 'invite_expired' }, 410, h);
        await env.FRIEND.get(env.FRIEND.idFromName(who!.friend)).addFriend(r.card as any);
        return json({ ok: true, friend: r.card }, 200, h);
      }
      if (path === '/api/push/subscribe') {
        const sub = body.subscription;
        const ok = sub === null || (sub && typeof sub.endpoint === 'string' && /^https:\/\//.test(sub.endpoint) && sub.endpoint.length < 1000);
        if (!ok) return json({ ok: false, error: 'bad_subscription' }, 400, h);
        await env.FRIEND.get(env.FRIEND.idFromName(who!.friend)).setPush(sub ? { endpoint: sub.endpoint } : null);
        return json({ ok: true }, 200, h);
      }
      return json({ ok: false, error: 'not_found' }, 404, h);
    }

    // ── admin (admin.html "Stranger" tab) ──
    if (path.startsWith('/admin/')) {
      if (!env.ADMIN_TOKEN) return json({ ok: false, error: 'ADMIN_TOKEN not set' }, 503, h);
      const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (!safeEqual(auth, env.ADMIN_TOKEN)) return json({ ok: false, error: 'unauthorized' }, 401, h);
      const mod = moderation(env);
      if (path === '/admin/overview') {
        const g: any = await guard(env).status(), c: any = await mod.counts();
        return json({ ok: true, backend: 'cf', usage: { used: g.used, limit: g.limit, pct: g.pct, roomsOpen: g.stage.roomsOpen, newSessions: g.stage.newSessions },
          online: g.online, today: g.today, moderation: c, overflowConfigured: !!env.ORACLE_WS_URL }, 200, h);
      }
      if (path === '/admin/reports') return json({ ok: true, reports: await mod.listReports(url.searchParams.get('status') || 'open') }, 200, h);
      if (path === '/admin/bans') return json({ ok: true, bans: await mod.listBans() }, 200, h);
      if (req.method === 'POST') {
        const b = await readJson(req);
        if (path === '/admin/ban') return json(await mod.banFromReport(Number(b.report), b.duration === 'permanent' ? 'permanent' : '7d', String(b.reason || 'admin').slice(0, 100)), 200, h);
        if (path === '/admin/unban') return json(await mod.unban(Number(b.ban)), 200, h);
        if (path === '/admin/dismiss') return json(await mod.dismiss(Number(b.report)), 200, h);
      }
      return json({ ok: false, error: 'not_found' }, 404, h);
    }
    return json({ ok: true, service: 'stranger', proto: PROTO }, 200, h);
  },
};
