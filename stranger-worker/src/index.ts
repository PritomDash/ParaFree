// Stranger worker — routes HTTP and WebSocket requests to the Durable Objects.
//   GET  /health                      ok + usage stage (the Vercel config endpoint polls this)
//   GET  /config                      backend, ws base URL, online counts, rooms, quota state, push key
//   GET  /ws/match?device&region&interests&nick&last   → MatchmakerDO (region + interest bucket)
//   GET  /ws/match?device&again=<chat>&token           → MatchmakerDO "again" ("Talk again": both within 60 s)
//   GET  /ws/match?device&knock=<Name-1234>&kid        → MatchmakerDO "knock:<owner>" (a visitor of someone's anonymous link)
//   GET  /ws/match?device&answer=<kid>                 → the same object: the owner lets that visitor in
//   GET  /ws/chat/<id>?device&token&nick               → ChatRoomDO "p:<id>"
//   GET  /ws/room/<room>?device&nick                   → ChatRoomDO "r:<room>#<shard>"
//   POST /api/group {device,title,icon,pub,vibe,template} → a group (public or private) + owner token (5 per device a day)
//   GET  /groups                                       → open public groups (Group tab: Trending, New, search) — real numbers only
//   GET  /group-info?slug|code                         → one group's public card for its /g/ or /j/ page (+ similar open groups)
//   GET  /mask-info?h|code|id                         → a Mask's public card for its link page + share picture (h = guessme.parafree.app/<handle>)
//   POST /api/mask/handle {device,handle,check?}       → choose (or only check) the personal link name: unique, filtered, once a week
//   POST /api/link/own {device,from}                   → count "own link made from someone else's link" (a number only)
//   GET  /groups-sitemap                               → public groups that aren't resting (sitemap-groups.xml)
//   GET  /ws/group/<id>?device&owner&nick              → ChatRoomDO "g:<id>"
//   GET  /ws/friend?device&nick                        → FriendDO (your friend address)
//   GET  /ws/fgame/<id>?device&token                   → ChatRoomDO "f:<id>" (a game between two friends)
//   POST /api/friend/redeem {device,to,code,nick}      → friend invite link
//   POST /api/push/subscribe {device,subscription}     → web push ("New message" only)
//   POST /api/mask {device,lang}                       → this device's Mask ID (made on first visit)
//   POST /api/amsg/send {device,link,e}                → 💌 leave an anonymous message at someone's link: e = sealed in the browser
//                                                        (end-to-end encrypted; filtered on the devices). {text}: the old app (filtered here)
//   POST /api/amsg/to {device,link}                    → that link's inbox public keys (to seal for)
//   POST /api/amsg/key {device,pub}                    → add this app's inbox public key to my account
//   POST /api/amsg/list|act {device[,id,action]}       → my 💌 Messages (read / delete / block / report)
//   GET  /ws/match?device&rknock=<msg id>&kid          → "Reply" to a 💌 message: a chat request back to its sender
//   POST /api/mask/update {device,name?,avatar?,color?} → change name (3/day, number kept) / avatar + colour
//   POST /api/rate {device,chat,token,up}              → 👍/👎 after a 1-to-1 chat (3 👎 from different people in 24 h → review)
//   /admin/*  (Authorization: Bearer ADMIN_TOKEN)      → reports, bans, usage, online (admin.html)
// Every new socket: valid device id, per-IP connection limit, ban check, new-device first-seen, quota stage.
import { PROTO, TOPIC_ROOMS, REGIONS, frame, cleanNick, cleanInterests } from '../../stranger-core/protocol.js';
import { publicKey, friendKey, ipHash, chatToken, validDevice, randomId, googleKey } from '../../stranger-core/identity.js';
import { verifyIdToken, googleKeys, googleAction } from '../../stranger-core/google.js';
import { matchShard } from '../../stranger-core/matching.js';
import { cleanSub } from '../../stranger-core/push.js';
import { abuseReason } from '../../stranger-core/filters.js';
import { Window } from '../../stranger-core/limits.js';
import { usageStage, RATE_AFTER_MS } from '../../stranger-core/moderation.js';
import { parseMaskId, validLinkCode, handleShape } from '../../stranger-core/masks.js';
import { checkAmsg, okMsgId, okSealed, reportText } from '../../stranger-core/amsg.js';
import { KNOCK, okKnockId, parseLinkMask, knockHourOk } from '../../stranger-core/knock.js';
import { HUMAN, TURNSTILE_TEST, issueTicket, verifyTicket, verifyTurnstile, automationReason } from '../../stranger-core/human.js';
import { CONTACT_RULES } from '../../stranger-core/contact-filter.js';
import { GROUP, cleanTitle, cleanEmoji, checkGroupText, inferTags, TEMPLATES } from '../../stranger-core/groups.js';
import { keepLocal, cleanMoveCode, okMoveCode, okLookup, okClaim, okChunk, MOVE, okNickKey, cleanNickname } from '../../stranger-core/account.js';
import { json, safeEqual, whoHeaders, extraTerms, type Env, type Who } from './env';

export { MatchmakerDO } from './matchmaker';
export { ChatRoomDO } from './chatroom';
export { FriendDO } from './friend';
export { ModerationDO } from './moderation';
export { GuardDO } from './guard';
export { DirectoryDO } from './directory';
export { ConfessionDO } from './confession';
export { LinkChatDO } from './linkchat';

// ── per-isolate state (approximate on purpose; Durable Objects hold the real state) ──
const ipConnects = new Window(600, 60000);        // 600 new sockets per IP per minute: Bangladeshi mobile networks put many people behind ONE address (CGNAT); per-device limits + the human check stop abuse
const ipApi = new Window(600, 60000);              // 600 API calls per IP per minute (same reason: shared mobile addresses)
const deviceMatches = new Window(HUMAN.matchesPer10Min, 600000);
const deviceJoins = new Window(30, 600000);   // group chat joins (public + private) per device in 10 minutes   // > 20 matches from one device in 10 minutes → refused (a bot)
const deviceKnocks = new Window(KNOCK.perDevice10Min, 600000);
const gKeys = googleKeys();   // Google's public keys (cached per isolate) for "Continue with Google"
/** one person, two accounts: the loser's 💌 messages are copied into the kept one, its link keeps working (visitors are sent
 *  to the kept account) and it is marked merged. Nothing is deleted. */
async function mergeAccounts(W: any, L: any, keepFriend: string, li: any) {
  if (li.amsg) await W.amsgImport(await L.amsgExport());
  if (li.link && !li.off) await W.linkAdopt();
  await L.mergeInto(keepFriend);
}
const idMerges = new Window(20, 3600000), idMoves = new Window(10, 3600000), idClaims = new Window(10, 3600000), mvPuts = new Window(400, 3600000), mvGets = new Window(400, 3600000), nickSets = new Window(120, 3600000);   // one identity per device: merges / move codes / code tries, per IP per hour
/** a link owner whose account was merged into another (one identity per device): visitors reach the kept account */
async function liveOwner(env: Env, owner: string) { if (!owner) return owner; const into = await (env.FRIEND.get(env.FRIEND.idFromName(owner)) as any).mergedInto(); return into || owner; }   // anonymous links: knocks per device in 10 minutes
const knockHour = new Map<string, { kid: string; at: number }[]>();   // anonymous links: 5 new chat requests an hour per visitor (approximate per isolate)
let turnstileForce: boolean | null = null, turnstileVerify: null | ((token: string) => boolean | null) = null;   // tests only
const turnstileOn = (env: Env) => (turnstileForce ?? env.TURNSTILE_ENABLED === '1');
const modCache = new Map<string, { at: number; v: any }>();
let pending = 0, lastFlush = 0;
let stage = usageStage(0, 100000), stageAt = 0;

const guard = (env: Env): any => env.GUARD.get(env.GUARD.idFromName('global'));
const moderation = (env: Env): any => env.MODERATION.get(env.MODERATION.idFromName('global'));
const directory = (env: Env): any => env.DIRECTORY.get(env.DIRECTORY.idFromName('global'));
let mergedCache: { at: number; map: Record<string, any> } | null = null;   // Phase 3: merged duplicate groups (dup id → main)
const mergedMap = async (env: Env) => { if (!mergedCache || Date.now() - mergedCache.at > 30000) mergedCache = { at: Date.now(), map: await directory(env).merged() }; return mergedCache.map; };
const confession = (env: Env): any => env.CONFESSION.get(env.CONFESSION.idFromName('global'));
let groupsCache: { at: number; body: string } | null = null;   // the public list, per isolate, 10 s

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
async function identify(env: Env, device: string, ip: string, lang = 'en'): Promise<{ who?: Who; deny?: Response; mask?: any; botFlag?: boolean }> {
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
  return { who: { device, pub, friend, iph, firstSeen: c.v.firstSeen, nick: m.id, emoji: m.avatar, hue: m.color }, mask: m, botFlag: !!c.v.botFlag } as any;
}
const forgetDevice = (device: string) => { for (const k of modCache.keys()) if (k.startsWith(device + '|')) modCache.delete(k); };

/** this search's public key for the end-to-end encrypted chat (a raw P-256 key, base64url); handed to the matched peer */
const matchPk = (url: URL) => { const p = url.searchParams.get('pk') || ''; return /^[A-Za-z0-9_-]{80,100}$/.test(p) ? p : ''; };

async function readJson(req: Request) { try { return await req.json() as any; } catch (_) { return {}; } }

/** tests only: forget the per-isolate caches (quota stage, ban checks) */
export const _test = { reset() { stageAt = 0; pending = 0; lastFlush = 0; modCache.clear(); deviceMatches.map.clear(); deviceKnocks.map.clear(); deviceJoins.map.clear(); },
  turnstile(on: boolean | null, verify: null | ((token: string) => boolean | null) = null) { turnstileForce = on; turnstileVerify = verify; } };

// page events the admin stats count (sent by our own pages; at most 30 a minute from one network, kept only as daily totals)
const HIT_KINDS = new Set(['gm_visit', 'gm_own_tap', 'gm_landing', 'install_gm', 'install_st']);
const hits = new Map<string, { n: number; at: number }>();
function hitOk(ip: string) {
  const now = Date.now(), r = hits.get(ip);
  if (!r || now - r.at > 60000) { if (hits.size > 5000) hits.clear(); hits.set(ip, { n: 1, at: now }); return true; }
  return ++r.n <= 30;
}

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
    if (path === '/hit' && req.method === 'POST') {   // a page event for the admin stats (counts only: no text, no names, no IPs stored)
      const k = String(url.searchParams.get('k') || '');
      if (HIT_KINDS.has(k) && hitOk(ip)) ctx.waitUntil(guard(env).count(k).catch(() => {}));
      return new Response(null, { status: 204, headers: h });
    }
    if (path === '/config' || path === '/stats') {
      const s = await guard(env).status();
      const base = `wss://${url.host}`;
      return json({ proto: PROTO, backend: 'cf', ws: base, online: s.online.total, rooms: TOPIC_ROOMS.map((r) => ({ room: r, online: s.online.rooms[r] || 0 })),
        regions: REGIONS, roomsOpen: s.stage.roomsOpen, full: !s.stage.newSessions, newSessions: s.stage.newSessions, usagePct: s.pct, overflow: !!env.ORACLE_WS_URL, vapid: env.VAPID_PUBLIC_KEY || null,
        turnstile: turnstileOn(env) ? (env.TURNSTILE_SITE_KEY || null) : null, google: env.GOOGLE_CLIENT_ID || null },
        200, { ...h, 'cache-control': 'public, max-age=30' });
    }

    // the public group list (Group tab + search): open public groups only, never private ones
    if (path === '/groups' && req.method === 'GET') {
      if (!groupsCache || Date.now() - groupsCache.at > 10000) {
        const list = (await directory(env).list(1000)).map((g: any) => ({ id: g.id, slug: g.slug, title: g.title, emoji: g.emoji, vibe: g.vibe, tags: g.tags, members: g.members,
          online: g.online, msgs1h: g.msgs1h, joinsWeek: g.joinsWeek, last: g.last, created: g.created, av: g.av, ...(g.back ? { back: true } : {}) }));
        const merged = await mergedMap(env);
        groupsCache = { at: Date.now(), body: JSON.stringify({ ok: true, at: Date.now(), groups: list, merged }) };
      }
      return new Response(groupsCache.body, { headers: { ...h, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=10' } });
    }

    // a group's public card for its link page (/g/<slug> public, /j/<code> private) — never member lists or messages
    if (path === '/confess-info' && req.method === 'GET') {   // /c/<id>: one shared poster for its page + share picture
      if (!ipApi.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
      const p = await (confession(env) as any).publicPost(String(url.searchParams.get('id') || '').slice(0, 20));
      return json(p ? { ok: true, post: p } : { ok: false, error: 'gone' }, p ? 200 : 404, { ...h, 'cache-control': 'public, max-age=60' });
    }
    if (path === '/mask-info' && req.method === 'GET') {
      if (!ipApi.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
      const hh = (url.searchParams.get('h') || '').toLowerCase(), code = (url.searchParams.get('code') || '').toLowerCase(), idp = parseMaskId(String(url.searchParams.get('id') || '').replace(/-(\d{4})$/, '#$1'));
      const m: any = moderation(env);
      const card = handleShape(hh) ? await m.maskByHandle(hh) : validLinkCode(code) ? await m.maskByCode(code) : idp ? await m.maskPublic(idp.name, idp.num) : null;
      const out = card ? { id: card.id, avatar: card.avatar, color: card.color, code: card.code, handle: card.handle || card.code } : null;   // the bio stays in the app
      return json(out ? { ok: true, card: out } : { ok: false, error: 'mask_not_found' }, out ? 200 : 404, { ...h, 'cache-control': 'public, max-age=60' });
    }
    if (path === '/group-info' && req.method === 'GET') {
      const slug = (url.searchParams.get('slug') || '').toLowerCase().slice(0, 60), code = (url.searchParams.get('code') || '').slice(0, 32);
      const d = directory(env);
      let g: any = /^[a-z0-9-]{1,60}$/.test(slug) ? await d.get({ slug }) : /^[a-z0-9]{6,32}$/.test(code) ? await d.get({ code }) : null;
      if (g && g.pub) { const into = (await mergedMap(env))[g.id]; if (into) g = await d.get({ id: into.id }); }   // a merged duplicate's link shows the main group
      const open = g && !g.hidden && !g.deleted && !g.archived && (slug ? g.pub : !g.pub);
      const card = (x: any) => ({ id: x.id, slug: x.slug, title: x.title, emoji: x.emoji, vibe: x.vibe, tags: x.tags, members: x.members, online: x.online, joinsWeek: x.joinsWeek, last: x.last, created: x.created });
      const similar = (await d.similar(g ? g.tags : [], g ? g.id : '', 4)).map(card);
      const body = open ? { ok: true, group: { ...card(g), pub: g.pub, resting: g.resting, back: g.back, ...(code ? { code } : {}) }, similar } : { ok: false, gone: true, similar };
      return json(body, open ? 200 : 404, { ...h, 'cache-control': 'public, max-age=30' });
    }
    // "This is wrong? Tell us" on a blocked message: the rule + the matched part with digits masked; no device, no message
    if (path === '/filter-feedback' && req.method === 'POST') {
      if (!ipApi.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
      const reqOrigin = req.headers.get('origin');
      if (reqOrigin && !originAllowed(reqOrigin, env)) return json({ ok: false, error: 'origin' }, 403, h);
      const b = await readJson(req);
      const rule = String(b.rule || ''), match = String(b.match || '').slice(0, 40).replace(/\d/g, '#');
      if (!CONTACT_RULES.includes(rule) || !match) return json({ ok: false, error: 'bad_feedback' }, 400, h);
      await moderation(env).filterFeedback(rule, match);
      return json({ ok: true }, 200, h);
    }
    if (path === '/groups-sitemap' && req.method === 'GET') return json({ ok: true, groups: await directory(env).sitemap() }, 200, { ...h, 'cache-control': 'public, max-age=600' });

    // ── WebSockets ──
    if (path.startsWith('/ws/')) {
      if (req.headers.get('upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
      // only our own pages may open sockets (browsers always send Origin on a WebSocket; other sites and bare scripts are refused)
      if (!originAllowed(req.headers.get('origin'), env)) { console.log(JSON.stringify({ ev: 'ws_403_origin', origin: (req.headers.get('origin') || '').slice(0, 60), path: path.split('/').slice(0, 3).join('/') })); return new Response('origin not allowed', { status: 403 }); }
      // 18+ gate: the app adds age=18 only after "I am 18 or older and agree to the rules" is ticked
      if (url.searchParams.get('age') !== '18') return wsSay('rules_required');
      if (!ipConnects.hit(ip)) { console.log(JSON.stringify({ ev: 'ws_slow_down', path: path.split('/').slice(0, 3).join('/') })); return wsSay('error', { code: 'slow_down' }); }
      const st = await currentStage(env, ctx);
      const isRoom = path.startsWith('/ws/room/') || path.startsWith('/ws/group/');
      if (!st.newSessions && !path.startsWith('/ws/friend') && !path.startsWith('/ws/chat/')) {   // existing chats stay put
        ctx.waitUntil(guard(env).count('full'));
        return wsSay('full', { overflow: !!env.ORACLE_WS_URL });
      }
      if (isRoom && !st.roomsOpen) return wsSay('rooms_full');
      const { who, deny } = await identify(env, url.searchParams.get('device') || '', ip, url.searchParams.get('lang') || 'en');
      if (deny) return deny;
      // Part E: every socket needs this device's human ticket (scripts that skip the website have none)
      if (turnstileOn(env) && !(await verifyTicket(env.HMAC_SECRET, who!.device, url.searchParams.get('ticket') || ''))) {
        ctx.waitUntil(guard(env).count('ws_no_ticket'));
        // said ON the socket (an HTTP 403 can't be read by a browser: the app kept retrying with the expired ticket and never
        // came back). 4401 is not final: the app fetches a fresh ticket and reconnects
        return wsSay('error', { code: 'human_required' }, 4401);
      }
      const fwd = (stub: { fetch: (r: Request) => Promise<Response> }, params: Record<string, string>) => {
        const u = new URL('https://do/' + path);
        for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
        return stub.fetch(new Request(u.toString(), { headers: { upgrade: 'websocket', ...whoHeaders(who!) } }));
      };

      if (path === '/ws/match' && url.searchParams.get('again')) {   // "Talk again": only the two people of that chat, both within 60 s
        const chat = url.searchParams.get('again')!;
        if (!/^[a-z0-9]{8,32}$/.test(chat) || !safeEqual(await chatToken(env.HMAC_SECRET, chat, who!.device), url.searchParams.get('token') || '')) return wsSay('error', { code: 'bad_token' });
        return fwd(env.MATCHMAKER.get(env.MATCHMAKER.idFromName('again')), { shard: 'again', again: chat, pk: matchPk(url) });
      }
      if (path === '/ws/match' && url.searchParams.get('knock')) {   // a visitor of someone's anonymous link (/m/<mask>)
        const kid = url.searchParams.get('kid') || '';
        if (!okKnockId(kid)) return wsSay('error', { code: 'bad_knock' });
        if (!deviceKnocks.hit(who!.device)) return wsSay('error', { code: 'slow_down' });
        const id = parseLinkMask(url.searchParams.get('knock')!);
        const device: string | null = id ? await (moderation(env) as any).resolveMask(id.name, id.num) : null;
        const owner = device ? await liveOwner(env, await friendKey(env.HMAC_SECRET, device)) : '';
        if (owner && owner === who!.friend) return wsSay('error', { code: 'mask_is_you' });
        if (!owner || !(await (env.FRIEND.get(env.FRIEND.idFromName(owner)) as any).linkLive())) return wsSay('knock_off');   // off or no such Mask: the same answer
        const hl = knockHour.get(who!.device) || [];
        if (!knockHourOk(hl, kid)) return wsSay('knock_wait', { ms: 3600000 });   // 5 new chat requests an hour: "try again later" + leave a message
        knockHour.set(who!.device, hl); if (knockHour.size > 20000) knockHour.clear();
        ctx.waitUntil(guard(env).count('knock'));
        return fwd(env.MATCHMAKER.get(env.MATCHMAKER.idFromName('knock:' + owner)), { shard: 'knock', knock: 'ask', kid, owner, pk: matchPk(url) });
      }
      if (path === '/ws/match' && url.searchParams.get('cknock')) return wsSay('knock_off');   // Confess is retired: no new chats from a confession
      if (false && path === '/ws/match' && url.searchParams.get('cknock')) {   // (was: "✉️ মেসেজ" on a confession)
        const kid = url.searchParams.get('kid') || '';
        if (!okKnockId(kid)) return wsSay('error', { code: 'bad_knock' });
        if (!deviceKnocks.hit(who!.device)) return wsSay('error', { code: 'slow_down' });
        const t: any = await confession(env).thread(who!.device, url.searchParams.get('cknock')!);
        if (!t.ok) return t.error === 'slow_down' ? wsSay('error', { code: 'slow_down' }) : wsSay(t.error === 'threads_full' ? 'knock_busy' : 'knock_off');
        if (t.owner === who!.friend) return wsSay('error', { code: 'mask_is_you' });
        ctx.waitUntil(guard(env).count('confess_knock'));
        return fwd(env.MATCHMAKER.get(env.MATCHMAKER.idFromName('knock:' + t.owner)), { shard: 'knock', knock: 'ask', kid, owner: t.owner, src: 'confess', about: String(t.alias || '').slice(0, 40), pk: matchPk(url) });
      }
      if (path === '/ws/match' && url.searchParams.get('rknock')) {   // "Reply" on a 💌 message: a chat request back to whoever left it (never who)
        const kid = url.searchParams.get('kid') || '', mid = url.searchParams.get('rknock')!;
        if (!okKnockId(kid) || !okMsgId(mid)) return wsSay('error', { code: 'bad_knock' });
        if (!deviceKnocks.hit(who!.device)) return wsSay('error', { code: 'slow_down' });
        const sender: string | null = await (env.FRIEND.get(env.FRIEND.idFromName(who!.friend)) as any).amsgSender(mid);
        if (!sender || sender === who!.friend) return wsSay('knock_off');
        if (await (env.FRIEND.get(env.FRIEND.idFromName(sender)) as any).amsgBlocked(who!.friend)) return wsSay('knock_off');
        ctx.waitUntil(guard(env).count('amsg_reply'));
        return fwd(env.MATCHMAKER.get(env.MATCHMAKER.idFromName('knock:' + sender)), { shard: 'knock', knock: 'ask', kid, owner: sender, src: 'reply', pk: matchPk(url) });
      }
      if (path === '/ws/match' && url.searchParams.get('answer')) {   // the owner lets a visitor in (only ever their own door)
        const kid = url.searchParams.get('answer')!;
        if (!okKnockId(kid)) return wsSay('error', { code: 'bad_knock' });
        return fwd(env.MATCHMAKER.get(env.MATCHMAKER.idFromName('knock:' + who!.friend)), { shard: 'knock', knock: 'answer', kid, owner: who!.friend, pk: matchPk(url) });
      }
      if (path === '/ws/match') {
        if (!deviceMatches.hit(who!.device)) { ctx.waitUntil(guard(env).count('match_flood')); return wsSay('error', { code: 'slow_down' }); }
        const region = REGIONS.includes(url.searchParams.get('region') || '') ? url.searchParams.get('region')! : 'world';
        const interests = cleanInterests((url.searchParams.get('interests') || '').split(','));
        const shard = matchShard(region, interests, Number(env.MATCH_BUCKETS) || 1);
        return fwd(env.MATCHMAKER.get(env.MATCHMAKER.idFromName(shard)), { shard, region, interests: interests.join(','), last: url.searchParams.get('last') || '', pk: matchPk(url) });
      }
      let m = path.match(/^\/ws\/chat\/([a-z0-9]{8,32})$/);
      if (m) {
        const expect = await chatToken(env.HMAC_SECRET, m[1], who!.device);
        if (!safeEqual(expect, url.searchParams.get('token') || '')) return wsSay('error', { code: 'bad_token' });
        return fwd(env.CHATROOM.get(env.CHATROOM.idFromName('p:' + m[1])), { name: 'p:' + m[1] });
      }
      m = path.match(/^\/ws\/fgame\/([a-f0-9]{24})$/);   // a game between two friends: the pass comes from the friend relay (friends only)
      if (m) {
        if (!safeEqual(await chatToken(env.HMAC_SECRET, 'f' + m[1], who!.device), url.searchParams.get('token') || '')) return wsSay('error', { code: 'bad_token' });
        return fwd(env.CHATROOM.get(env.CHATROOM.idFromName('f:' + m[1])), { name: 'f:' + m[1] });
      }
      // (a reconnect of a socket that was already in — resume=1 — is not a new join; the per-IP limit above still applies)
      if ((path.startsWith('/ws/room/') || path.startsWith('/ws/group/')) && url.searchParams.get('resume') !== '1' && !deviceJoins.hit(who!.device)) return wsSay('error', { code: 'slow_down' });
      if (path.startsWith('/ws/group/')) { const into = (await mergedMap(env))[path.slice('/ws/group/'.length).split('/')[0]]; if (into) return wsSay('group_merged', into); }   // Phase 3: this name lives on in the main group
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
        const owner = url.searchParams.get('owner');
        return fwd(env.CHATROOM.get(env.CHATROOM.idFromName('g:' + m[1])), { name: 'g:' + m[1], ownerHash: owner ? await sha256(owner) : '', code: (url.searchParams.get('code') || '').slice(0, 32), ref: (url.searchParams.get('ref') || '').slice(0, 40) });
      }
      if (path === '/ws/friend') return fwd(env.FRIEND.get(env.FRIEND.idFromName(who!.friend)), {});
      const lcm = path.match(/^\/ws\/lchat\/([a-z0-9]{24})$/);   // a saved link chat: LinkChatDO lets in only its two devices
      if (lcm) return fwd(env.LINKCHAT.get(env.LINKCHAT.idFromName('l:' + lcm[1])), { rep: (url.searchParams.get('rep') || '').slice(0, 40) });   // which app on the phone (Part 5D)
      return wsSay('error', { code: 'not_found' });
    }

    // ── JSON API ──
    if (path.startsWith('/api/')) {
      if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405, h);
      if (!ipApi.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
      const reqOrigin = req.headers.get('origin');
      if (reqOrigin && !originAllowed(reqOrigin, env)) return json({ ok: false, error: 'origin' }, 403, h);   // another site's page can't call the API
      const body = await readJson(req);
      if (String(body.age) !== '18') return json({ ok: false, error: 'rules_required' }, 403, h);
      const { who, deny, mask, botFlag } = await identify(env, String(body.device || ''), ip, body.lang === 'bn' ? 'bn' : 'en');
      if (deny) return json({ ok: false, error: 'not_allowed' }, 403, h);
      // Part E: Turnstile token → a short-lived signed human ticket bound to this device
      if (path === '/api/human') {
        const ttl = botFlag ? HUMAN.flaggedTicketMs : HUMAN.ticketMs;
        const give = async () => { const ticket = await issueTicket(env.HMAC_SECRET, who!.device, Date.now(), ttl); return json({ ok: true, ticket, exp: Date.now() + ttl }, 200, h); };
        if (!turnstileOn(env)) return give();
        if (env.TEST_TICKET_SECRET && typeof body.test === 'string' && safeEqual(body.test, env.TEST_TICKET_SECRET)) return give();   // our own automated tests
        const why = automationReason(body.sig);
        const preview = body.preview === true && env.TURNSTILE_PREVIEW === '1';
        const token = typeof body.token === 'string' ? body.token : '';
        // A missing production secret makes every valid checkbox token look rejected. Report the
        // configuration failure once so clients can stop asking people to repeat the same check.
        if (!turnstileVerify && !(preview ? TURNSTILE_TEST.secret : env.TURNSTILE_SECRET)) {
          console.error(JSON.stringify({ ev: 'human_verify_unconfigured', preview }));
          return json({ ok: false, error: 'human_unavailable' }, 503, h);
        }
        const ok = turnstileVerify ? turnstileVerify(token) : await verifyTurnstile(preview ? TURNSTILE_TEST.secret : env.TURNSTILE_SECRET || '', token, ip);
        if (ok === null && !why) { ctx.waitUntil(guard(env).count('human_outage')); const ticket = await issueTicket(env.HMAC_SECRET, who!.device, Date.now(), HUMAN.outageTicketMs); return json({ ok: true, ticket, exp: Date.now() + HUMAN.outageTicketMs }, 200, h); }
        if (!ok) { ctx.waitUntil(guard(env).count('human_fail')); return json({ ok: false, error: why ? 'challenge_hard' : 'challenge' }, 403, h); }
        if (why === 'webdriver' || why === 'headless') { ctx.waitUntil(guard(env).count('human_automation')); return json({ ok: false, error: 'automation' }, 403, h); }
        if (why === 'no_interaction') return json({ ok: false, error: 'challenge_hard' }, 403, h);   // show the widget; a tap on it counts
        ctx.waitUntil(guard(env).count('human_ok'));
        return give();
      }
      if (path === '/api/mask') return json({ ok: true, mask }, 200, h);
      // ── one identity per device (stranger-core/account.js) ──
      if (path === '/api/id/merge') {   // this site's older id (device) + the shared cookie's id (other) → the account to keep
        const other = String(body.other || '');
        if (!validDevice(other) || other === who!.device) return json({ ok: false, error: 'bad' }, 400, h);
        if (!idMerges.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
        const mod: any = moderation(env);
        if (!(await mod.knownDevice(other))) return json({ ok: true, keep: who!.device }, 200, h);   // an id we never saw: keep this one
        const ofr = await friendKey(env.HMAC_SECRET, other);
        const A: any = env.FRIEND.get(env.FRIEND.idFromName(who!.friend)), B: any = env.FRIEND.get(env.FRIEND.idFromName(ofr));
        const [ia, ib, na, nb] = await Promise.all([A.accountInfo(), B.accountInfo(), mod.named(who!.device), mod.named(other)]);
        const used = (a: any) => !!(a && a.link && !a.merged && (Number(a.amsg) || 0) + (Number(a.lco) || 0) > 0);
        if (body.check === true) return json({ ok: true, both: used(ia) && used(ib), here: { amsg: ia.amsg, lco: ia.lco }, other: { amsg: ib.amsg, lco: ib.lco } }, 200, h);   // (nothing merged yet: two links in use → the person chooses)
        // the person's own choice (two links: "keep this one / keep the other"), else the server decides; a tie keeps the shared one
        const local = body.keep === 'this' ? true : body.keep === 'other' ? false : keepLocal({ ...ia, named: na }, { ...ib, named: nb });
        const [W, Lb, wf, li, keep] = local ? [A, B, who!.friend, ib, who!.device] : [B, A, ofr, ia, other];
        await mergeAccounts(W, Lb, wf, li);   // 💌 copied in, the link keeps working; nothing deleted
        ctx.waitUntil(guard(env).count('id_merge'));
        return json({ ok: true, keep }, 200, h);
      }
      // "Continue with Google" (optional): the same Google account = the same Guess Me link, inbox and chats on any browser,
      // the installed app or a new phone. Only an HMAC of Google's account number is kept — no email, no name.
      if (path === '/api/id/google') {
        const mod: any = moderation(env);
        if (body.status === true) return json({ ok: true, on: !!env.GOOGLE_CLIENT_ID, saved: env.GOOGLE_CLIENT_ID ? await mod.gidOf(who!.device) : false }, 200, h);
        if (!env.GOOGLE_CLIENT_ID) return json({ ok: false, error: 'off' }, 503, h);
        if (!idClaims.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
        const sub = await verifyIdToken(String(body.credential || ''), env.GOOGLE_CLIENT_ID, gKeys);
        if (!sub) return json({ ok: false, error: 'bad_token' }, 401, h);
        const k = await googleKey(env.HMAC_SECRET, sub);
        let mapped: string | null = await mod.gidGet(k);
        const A: any = env.FRIEND.get(env.FRIEND.idFromName(who!.friend));
        const ofr = mapped && mapped !== who!.device ? await friendKey(env.HMAC_SECRET, mapped) : '';
        const B: any = ofr ? env.FRIEND.get(env.FRIEND.idFromName(ofr)) : null;
        const ib = B ? await B.accountInfo() : null;
        if (ib && ib.merged) mapped = null;   // that account was merged away earlier: this one is saved instead
        const ia = await A.accountInfo();
        const act = googleAction(mapped, who!.device, ia);
        if (act === 'save' || act === 'same') { await mod.gidSet(k, who!.device); ctx.waitUntil(guard(env).count('gm_google_' + act).catch(() => {})); return json({ ok: true, act, device: who!.device }, 200, h); }
        if (act === 'switch') {   // nothing in use here: this browser continues as the Google account (an unused link here forwards to it)
          if (ia.link || ia.amsg) await mergeAccounts(B, A, ofr, ia);
          ctx.waitUntil(guard(env).count('gm_google_switch').catch(() => {}));
          return json({ ok: true, act, device: mapped }, 200, h);
        }
        // two links in use: the person chooses which to keep; the other's messages move into it
        if (body.keep !== 'this' && body.keep !== 'google') return json({ ok: true, act: 'choose', here: { amsg: ia.amsg, lco: ia.lco }, google: { amsg: ib.amsg, lco: ib.lco } }, 200, h);
        if (body.keep === 'this') { await mergeAccounts(A, B, who!.friend, ib); await mod.gidSet(k, who!.device); }
        else await mergeAccounts(B, A, ofr, ia);
        ctx.waitUntil(guard(env).count('id_merge').catch(() => {}));
        return json({ ok: true, act: 'merged', device: body.keep === 'this' ? who!.device : mapped }, 200, h);
      }
      if (path === '/api/id/move/start') {   // "Move my account": a one-time code (10 min) for another app / phone
        if (!idMoves.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
        const r = await (moderation(env) as any).moveStart(who!.device);
        return r ? json({ ok: true, ...r }, 200, h) : json({ ok: false, error: 'busy' }, 503, h);
      }
      // "Move my account" v2 — everything, end to end: the server relays ENCRYPTED chunks (key derived from the code on the phones)
      if (path === '/api/id/move/put' || path === '/api/id/move/status' || path === '/api/id/move/get' || path === '/api/id/move/done') {
        const lookup = String(body.lookup || ''), mod: any = moderation(env);
        if (!okLookup(lookup)) return json({ ok: false, error: 'bad' }, 400, h);
        if (path === '/api/id/move/put') {
          const idx = Number(body.idx), total = Number(body.total), data = String(body.data || '');
          if (!Number.isInteger(total) || total < 1 || total > MOVE.chunksMax || !Number.isInteger(idx) || idx < 0 || idx >= total || !okChunk(data)) return json({ ok: false, error: 'bad' }, 400, h);
          if (!mvPuts.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
          const r = await mod.mvPut(who!.device, lookup, idx, total, data); return json(r, r.ok ? 200 : 409, h);
        }
        if (path === '/api/id/move/status') { const r = await mod.mvStatus(who!.device, lookup); return json(r, r.ok ? 200 : 404, h); }
        const claim = String(body.claim || '');
        if (claim && !okClaim(claim)) return json({ ok: false, error: 'bad' }, 400, h);
        if (path === '/api/id/move/get') {
          const idx = Number(body.idx); if (!Number.isInteger(idx) || idx < 0 || idx >= MOVE.chunksMax) return json({ ok: false, error: 'bad' }, 400, h);
          if (!mvGets.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
          const r = await mod.mvGet(lookup, idx, claim); if (r.ok && idx === 0) ctx.waitUntil(guard(env).count('id_move'));
          return json(r, r.ok ? 200 : r.error === 'not_ready' ? 202 : 404, h);
        }
        const r = await mod.mvDone(lookup, claim, who!.device); return json(r, 200, h);
      }
      // a saved link chat: this device's new PUBLIC key (before a move: a key that can travel; nothing ever blocks chatting)
      if (path === '/api/lchat/rekey') {
        const id = String(body.id || ''), pk = String(body.pk || '');
        if (!/^[a-z0-9]{24}$/.test(id)) return json({ ok: false, error: 'bad' }, 400, h);
        const r = await (env.LINKCHAT.get(env.LINKCHAT.idFromName('l:' + id)) as any).rekeyDevice(who!.device, pk);
        return json(r, r.ok ? 200 : 400, h);
      }
      if (path === '/api/id/move/claim') {
        if (!idClaims.hit(ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
        const code = cleanMoveCode(body.code);
        if (!okMoveCode(code)) return json({ ok: false, error: 'bad_code' }, 400, h);
        const dev = await (moderation(env) as any).moveClaim(code);
        if (!dev) return json({ ok: false, error: 'bad_code' }, 404, h);
        ctx.waitUntil(guard(env).count('id_move'));
        return json({ ok: true, device: dev }, 200, h);
      }
      if (path === '/api/games/board') return json({ ok: true, ...(await (moderation(env) as any).gameBoard(who!.device)) }, 200, h);   // G7: weekly + all-time boards, my points / rank
      if (path === '/api/amsg/key') return json(await (env.FRIEND.get(env.FRIEND.idFromName(who!.friend)) as any).inboxAdd(String(body.pub || '')), 200, h);
      if (path === '/api/amsg/send' || path === '/api/amsg/to') {   // 💌 a visitor leaves a message at someone's anonymous link (/to: the keys to seal it for)
        const link = String(body.link || ''), code = link.toLowerCase();
        const m: any = moderation(env);
        const card = handleShape(code) ? await m.maskByHandle(code) : null, idp = card ? card : parseLinkMask(link);
        const dev: string | null = idp ? await m.resolveMask(idp.name, idp.num) : null;
        const owner = dev ? await liveOwner(env, await friendKey(env.HMAC_SECRET, dev)) : '';
        if (owner && owner === who!.friend) return json({ ok: false, error: 'mask_is_you' }, 400, h);
        const box: any = owner ? env.FRIEND.get(env.FRIEND.idFromName(owner)) : null;
        if (!box || !(await box.linkLive())) return json({ ok: false, error: 'off' }, 404, h);
        if (path === '/api/amsg/to') { const t: any = await box.amsgTo(); return json({ ok: true, keys: t.keys }, 200, h); }
        const sealed = body.e !== undefined;   // end-to-end encrypted: the server can't read (or filter) it — the sender's device did
        if (sealed && !okSealed(body.e)) return json({ ok: false, error: 'bad' }, 400, h);
        const c: any = sealed ? { ok: true, text: '', selfharm: false } : checkAmsg(body.text, extraTerms(env));
        if (!c.ok) return json({ ok: false, error: c.error }, 400, h);
        const lim = await (env.FRIEND.get(env.FRIEND.idFromName(who!.friend)) as any).amsgGateMine(owner);   // the sender's own limits
        if (lim) return json({ ok: false, error: lim }, 429, h);
        const r = await box.amsgAdd({ id: randomId(9).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16).padEnd(10, '0'), text: c.text, ...(sealed ? { e: body.e } : {}), sender: who!.friend, selfharm: c.selfharm, dev: who!.device, iph: who!.iph });
        ctx.waitUntil(guard(env).count('amsg'));
        if (r.ok) ctx.waitUntil((env.FRIEND.get(env.FRIEND.idFromName(who!.friend)) as any).gmNudgeArm().catch(() => {}));
        return json({ ...r, selfharm: c.selfharm }, r.ok ? 200 : 404, h);
      }
      // 👀 Guess Me storage (Part 5D): background sync of a saved link chat — what this app (rep) hasn't got yet, then "got it"
      if (path === '/api/lchat/pull' || path === '/api/lchat/ack') {
        const id = String(body.id || ''), rep = String(body.rep || '');
        if (!/^[a-z0-9]{24}$/.test(id)) return json({ ok: false, error: 'bad' }, 400, h);
        const st: any = env.LINKCHAT.get(env.LINKCHAT.idFromName('l:' + id));
        const r = path === '/api/lchat/pull' ? await st.pull(who!.device, rep) : await st.ack(who!.device, rep, Number(body.upto) || 0);
        return json(r, r.ok ? 200 : 404, h);
      }
      // ✏️ private nicknames (POST {op:'get'} | {op:'set', key, name, at}) — kept on my own account, never shown to the other person
      if (path === '/api/nicks') {
        const me: any = env.FRIEND.get(env.FRIEND.idFromName(who!.friend));
        if (body.op !== 'set') return json(await me.nicksGet(), 200, h);
        const key = String(body.key || ''), n = cleanNickname(body.name);
        if (!okNickKey(key) || n === null) return json({ ok: false, error: 'bad' }, 400, h);
        if (n && abuseReason(n, extraTerms(env))) return json({ ok: false, error: 'abuse' }, 400, h);
        if (!nickSets.hit(who!.iph || ip)) return json({ ok: false, error: 'slow_down' }, 429, h);
        const at = Math.min(Number(body.at) || Date.now(), Date.now());
        return json(await me.nicksSet(key, n, at), 200, h);
      }
      if (path === '/api/amsg/list') return json(await (env.FRIEND.get(env.FRIEND.idFromName(who!.friend)) as any).amsgList(), 200, h);
      if (path === '/api/amsg/act') {
        const r: any = await (env.FRIEND.get(env.FRIEND.idFromName(who!.friend)) as any).amsgAct(String(body.id || ''), String(body.action || ''), typeof body.e === 'string' ? body.e : '');
        if (r.ok && r.report) {   // the owner reported it: to the moderation queue like any chat report (the message is gone from the inbox)
          await (moderation(env) as any).report({ reporter: who!.device, reporterIph: who!.iph, target: r.report.dev || 'amsg', targetPub: '', targetIph: r.report.iph || '', targetMask: 'anonymous message',
            context: 'anonymous link message', reason: ['harass', 'sexual', 'spam', 'other', 'threat', 'hate', 'minor'].includes(body.reason) ? body.reason : 'other', transcript: [{ from: 'them', text: r.report.sealed ? reportText(body.text) : r.report.text, at: r.report.at, ...(r.report.sealed ? { sentBy: 'reporter device' } : {}) }] });   // encrypted: the owner's device sent this one message's text with the report
          delete r.report;
        }
        return json(r, r.ok ? 200 : 400, h);
      }
      if (path === '/api/mask/peek') {
        const p = parseMaskId(String(body.mask || '')), code = String(body.code || '').toLowerCase();
        const card = validLinkCode(code) ? await (moderation(env) as any).maskByCode(code) : p ? await (moderation(env) as any).maskPublic(p.name, p.num) : null;
        return json(card ? { ok: true, card } : { ok: false, error: 'mask_not_found' }, card ? 200 : 404, h);
      }
      if (path === '/api/mask/handle') {
        const r: any = await (moderation(env) as any).setHandle(who!.device, String(body.handle || '').slice(0, 40), extraTerms(env), body.check === true, Number(body.seed) || 0);
        if (r.ok && !body.check) forgetDevice(who!.device);
        return json(r, r.ok ? 200 : 400, h);
      }
      if (path === '/api/link/own') {   // the growth loop: someone made their own link from a link page / after a link chat
        const from = ['link', 'sent', 'chat_end', 'declined', 'timeout', 'nudge'].includes(body.from) ? body.from : 'link';
        ctx.waitUntil((moderation(env) as any).count('own_link_' + from));
        return json({ ok: true }, 200, h);
      }
      if (path === '/api/mask/update') {
        const ch: any = {};
        if (typeof body.name === 'string') ch.name = body.name;
        if (typeof body.avatar === 'string') ch.avatar = body.avatar;
        if (body.color !== undefined) ch.color = Number(body.color);
        if (typeof body.bio === 'string') ch.bio = body.bio;
        const r: any = await moderation(env).updateMask(who!.device, ch, extraTerms(env));
        forgetDevice(who!.device);
        return json(r, r.ok ? 200 : 400, h);
      }
      if (path === '/api/group') {
        const st = await currentStage(env, ctx);
        if (!st.roomsOpen) return json({ ok: false, error: 'rooms_full' }, 503, h);
        // Groups 2.0: anyone can make a public or private group; the name check only refuses abuse / sexual / hate words,
        // contact details and links (never a topic); 5 new groups per device a day
        const tpl = TEMPLATES.find((x: any) => x.id === body.template);
        const title = cleanTitle(body.title) || (tpl ? tpl.title : '');
        const vibe = cleanTitle(typeof body.vibe === 'string' ? body.vibe : '', GROUP.vibeMax);
        const bad = checkGroupText(title, extraTerms(env)) || checkGroupText(vibe, extraTerms(env), { allowEmpty: true });
        if (bad) return json({ ok: false, error: 'bad_name', reason: bad }, 400, h);
        const pub = body.pub === true, emoji = cleanEmoji(body.icon, tpl ? tpl.emoji : '💬'), tags = inferTags(title, vibe, tpl && tpl.id);
        const id = randomId(9), ownerToken = randomId(16), code = randomId(8);
        const reg: any = await directory(env).create({ id, title, emoji, vibe, tags, pub, jcode: pub ? null : code, dev: who!.pub, iph: who!.iph });
        if (!reg.ok) return json({ ok: false, error: reg.error, ...(reg.group ? { group: reg.group } : {}) }, reg.error === 'name_taken' ? 409 : 429, h);
        const made: any = await (env.CHATROOM.get(env.CHATROOM.idFromName('g:' + id)) as any).initGroup(id, await sha256(ownerToken), title, who, emoji, { pub, vibe, tags, slug: reg.slug, code });
        ctx.waitUntil(guard(env).count('group_create'));
        groupsCache = null;
        return json({ ok: true, id, ownerToken, title, icon: emoji, pub, vibe, tags, slug: reg.slug, code: made.code }, 200, h);
      }
      if (path === '/api/group/invite') {
        const group = String(body.group || '');
        if (!/^[a-z0-9]{6,32}$/.test(group)) return json({ ok: false, error: 'no_group' }, 400, h);
        let friend = typeof body.to === 'string' ? body.to : undefined;
        const mask = typeof body.mask === 'string' ? body.mask.slice(0, 40) : undefined;
        if (body.chat) {   // the stranger of my 1-to-1 chat (I never learn who they are)
          const chat = String(body.chat);
          if (!/^[a-z0-9]{8,32}$/.test(chat) || !safeEqual(await chatToken(env.HMAC_SECRET, chat, who!.device), String(body.token || ''))) return json({ ok: false, error: 'bad_token' }, 403, h);
          friend = (await (env.CHATROOM.get(env.CHATROOM.idFromName('p:' + chat)) as any).peerFriend(who!.device)) || undefined;
          if (!friend) return json({ ok: false, error: 'bad_target' }, 400, h);
        }
        const r: any = await (env.CHATROOM.get(env.CHATROOM.idFromName('g:' + group)) as any).invite(who, { friend, mask });
        return json(r, r.ok ? 200 : 400, h);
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
      if (path === '/api/rate') {
        const chat = String(body.chat || '');
        if (!/^[a-z0-9]{8,32}$/.test(chat) || !safeEqual(await chatToken(env.HMAC_SECRET, chat, who!.device), String(body.token || ''))) return json({ ok: false, error: 'bad_token' }, 403, h);
        const peer: any = await (env.CHATROOM.get(env.CHATROOM.idFromName('p:' + chat)) as any).peerOf(who!.device, RATE_AFTER_MS);
        if (!peer) return json({ ok: false, error: 'too_late' }, 410, h);
        const r: any = await moderation(env).rate({ rater: who!.device, chat, target: peer.device, targetPub: peer.pub, targetIph: peer.iph || '', up: !!body.up });
        return json({ ok: !!r.ok, error: r.error }, r.ok ? 200 : 409, h);
      }
      // ── মাঝরাতের কনফেশন (stranger-core/confess.js): one shared wall; the device / friend key never leave the server ──
      if (path.startsWith('/api/confess')) return json({ ok: false, error: 'retired' }, 410, h);   // Confess is retired (2026-12-29): no new posts; old data stays, unshown
      if (false && path.startsWith('/api/confess')) {
        const c = confession(env), dev = who!.device, op = path.slice('/api/confess'.length) || '/wall';
        let r: any;
        if (op === '/wall') r = await c.wall(dev, body.peek === true);
        else if (op === '/summary') { const [s, a] = await Promise.all([c.summary(), c.activity(dev)]); r = { ...s, activity: a.total }; }
        else if (op === '/post') r = await c.post(dev, who!.iph, body, who!.friend, { nick: who!.nick, emoji: who!.emoji, hue: who!.hue });
        else if (op === '/clike') r = await c.likeComment(dev, String(body.id || ''));
        else if (op === '/react') r = await c.react(dev, String(body.id || ''), String(body.kind || ''));
        else if (op === '/comments') r = await c.comments(dev, String(body.id || ''));
        else if (op === '/comment') r = await c.comment(dev, String(body.id || ''), body);
        else if (op === '/report') r = await c.report(dev, String(body.target || ''), String(body.reason || ''));
        else if (op === '/remind') r = await c.remind(who!.friend, body.on !== false);
        else return json({ ok: false, error: 'not_found' }, 404, h);
        const code = r.ok ? 200 : r.error === 'slow_down' || r.error === 'limit' ? 429 : r.error === 'closed' ? 409 : r.error === 'gone' ? 404 : 400;
        return json(r, code, h);
      }
      if (path === '/api/push/test') {   // 🔔 "Test notification": a real push to my own apps (the same path a live-chat request takes)
        const r = await (env.FRIEND.get(env.FRIEND.idFromName(who!.friend)) as any).pushTest();
        return json({ ok: r === 'pushed', result: r }, r === 'slow_down' ? 429 : 200, h);
      }
      if (path === '/api/push/subscribe') {
        const sub = body.subscription;
        const ok = sub === null || (sub && typeof sub.endpoint === 'string' && /^https:\/\//.test(sub.endpoint) && sub.endpoint.length < 1000);
        if (!ok) return json({ ok: false, error: 'bad_subscription' }, 400, h);
        await (env.FRIEND.get(env.FRIEND.idFromName(who!.friend)) as any).setPush(sub ? cleanSub(sub) : null, String(body.rep || 'legacy'));
        if (sub) ctx.waitUntil(guard(env).count(/^g/.test(String(body.rep || '')) ? 'notif_on_gm' : 'notif_on').catch(() => {}));   // admin stats (counts only)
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
      if (path === '/admin/stats') {   // admin.html "Guess Me" / "Stranger" tabs: 14 days of counts only
        const g: any = await guard(env).daily(14), m: any = await (mod as any).statsCounts(14);
        return json({ ok: true, ...g, mod: m }, 200, h);
      }
      if (path === '/admin/overview') {
        const g: any = await guard(env).status(), c: any = await mod.counts();
        return json({ ok: true, backend: 'cf', usage: { used: g.used, limit: g.limit, pct: g.pct, roomsOpen: g.stage.roomsOpen, newSessions: g.stage.newSessions },
          online: g.online, today: g.today, moderation: c, overflowConfigured: !!env.ORACLE_WS_URL }, 200, h);
      }
      if (path === '/admin/call-reports') return json({ ok: true, reports: await (mod as any).listCallReports() }, 200, h);
      if (path === '/admin/reports') return json({ ok: true, reports: await mod.listReports(url.searchParams.get('status') || 'open') }, 200, h);
      if (path === '/admin/bans') return json({ ok: true, bans: await mod.listBans() }, 200, h);
      if (path === '/admin/filter-feedback') return json({ ok: true, feedback: await (mod as any).listFilterFeedback() }, 200, h);
      if (path === '/admin/groups') return json({ ok: true, groups: await directory(env).adminList() }, 200, h);
      if (path === '/admin/confessions') return json({ ok: true, posts: await confession(env).reviewQueue() }, 200, h);
      if (req.method === 'POST') {
        const b = await readJson(req);
        if (path === '/admin/ban') return json(await mod.banFromReport(Number(b.report), b.duration === 'permanent' ? 'permanent' : '7d', String(b.reason || 'admin').slice(0, 100)), 200, h);
        if (path === '/admin/confession') {   // the review queue: approve | delete | ban (deletes, then bans the device 7 days)
          const r: any = await confession(env).adminAct(String(b.id || ''), String(b.action || ''));
          if (r.ok && r.ban) { await (mod as any).banDirect(r.ban.dev, r.ban.iph, '7d', 'confession'); return json({ ok: true, banned: true }, 200, h); }
          return json(r, 200, h);
        }
        if (path === '/admin/unban') return json(await mod.unban(Number(b.ban)), 200, h);
        if (path === '/admin/dismiss') return json(await mod.dismiss(Number(b.report)), 200, h);
        if (path === '/admin/group-hide') { groupsCache = null; return json(await directory(env).setHidden(String(b.id || ''), b.on !== false), 200, h); }
      }
      return json({ ok: false, error: 'not_found' }, 404, h);
    }
    return json({ ok: true, service: 'stranger', proto: PROTO }, 200, h);
  },
};
