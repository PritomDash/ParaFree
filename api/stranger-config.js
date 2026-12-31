// ═══════════════════════════════════════════════════
// Stranger — backend config for the app and the home-page card (GET /api/stranger-config)
// Picks the backend for NEW sessions (stranger-core/routing.js): Cloudflare by default; Oracle when Cloudflare's
// usage is above 90 % or its health check failed twice; back after Cloudflare's daily reset AND healthy. Running chats
// stay where they are. Friend sockets stay on Cloudflare (that's where friend lists live) unless it is down.
// Cheap on the free plans: the decision + answer are cached in Upstash and Cloudflare is probed at most every 30 s
// site-wide (one request), and the CDN caches the answer for 30 s. No AI calls, no keys in the answer or in logs.
// Env: STRANGER_CF_URL (https://stranger-worker.<sub>.workers.dev), ORACLE_WS_URL (optional; unset = no overflow)
// ═══════════════════════════════════════════════════
const PROBE_MS = 30000;
const STATE_KEY = 'pf_stranger_route';

let redis = null;
try {
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) redis = require('@upstash/redis').Redis.fromEnv();
} catch (_) { redis = null; }
let memo = null;   // per-instance fallback when Upstash isn't configured

const httpBase = (u) => String(u || '').trim().replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/+$/, '');
const wsBase = (u) => httpBase(u).replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');

async function getJson(url, ms = 2500) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { accept: 'application/json' } });
    if (!r.ok) return null;
    return await r.json();
  } catch (_) { return null; } finally { clearTimeout(t); }
}

async function load() {
  if (redis) { try { return (await redis.get(STATE_KEY)) || null; } catch (_) { return memo; } }
  return memo;
}
async function save(v) {
  memo = v;
  if (redis) { try { await redis.set(STATE_KEY, v, { ex: 3 * 86400 }); } catch (_) {} }
}

const PROBES_KEY = 'pf_stranger_probes';   // the last 24 h of health checks (one every ≥ 30 s, while people use the site)
async function recordProbe(t, ok) {
  if (!redis) return;
  try { await redis.lpush(PROBES_KEY, JSON.stringify({ t, ok })); await redis.ltrim(PROBES_KEY, 0, 2879); } catch (_) {}
}
async function config(now = Date.now()) {
  const cf = httpBase(process.env.STRANGER_CF_URL), oracle = httpBase(process.env.ORACLE_WS_URL);
  if (!cf) return { proto: 1, configured: false, backend: null, full: true, online: 0, rooms: [] };
  const prev = await load();
  if (prev && prev.answer && now - prev.at < PROBE_MS) return prev.answer;

  const { decideBackend } = await import('../stranger-core/routing.js');
  const [cfCfg, orHealth] = await Promise.all([getJson(cf + '/config'), oracle ? getJson(oracle + '/health') : Promise.resolve(null)]);
  await recordProbe(now, !!cfCfg);   // the public /status page: uptime from these checks
  const decided = decideBackend(prev && prev.state, {
    cf: cfCfg ? { ok: true, usagePct: cfCfg.usagePct, newSessions: cfCfg.newSessions !== false } : { ok: false },
    oracle: oracle ? { ok: !!(orHealth && orHealth.ok) } : null,
    now,
  });
  let src = cfCfg;
  if (decided.backend === 'oracle') src = (await getJson(oracle + '/config')) || { online: orHealth && orHealth.online, rooms: [] };
  const answer = {
    proto: 1,
    configured: true,
    backend: decided.backend,
    ws: decided.backend === 'oracle' ? wsBase(oracle) : wsBase(cf),          // new random chats, rooms, groups
    friendWs: cfCfg ? wsBase(cf) : (oracle && orHealth ? wsBase(oracle) : wsBase(cf)),
    api: decided.backend === 'oracle' ? oracle : cf,                        // POST /api/* (groups, invites, push)
    friendApi: cfCfg ? cf : (oracle && orHealth ? oracle : cf),
    online: (src && Number(src.online)) || 0,
    rooms: (src && src.rooms) || [],
    roomsOpen: decided.backend === 'oracle' ? true : !!(cfCfg && cfCfg.roomsOpen),
    full: decided.full,
    vapid: (cfCfg && cfCfg.vapid) || null,
    turnstile: (cfCfg && cfCfg.turnstile) || null,   // Part E: Turnstile's public site key while it is on (null = off)
    google: (cfCfg && cfCfg.google) || null,          // "Continue with Google": the PUBLIC OAuth client id while it is on (null = off)
    switchedAt: decided.state.switchedAt || null,
    at: now,
  };
  await save({ state: decided.state, answer, at: now });
  if (decided.switched) console.log(`[Stranger] backend switch → ${decided.backend} (${decided.state.reason})`);   // no keys, no URLs
  return answer;
}

// ── one identity on both sites (👀 Guess Me, Part 5) ──
// stranger.parafree.app and guessme.parafree.app keep their own storage, so a person would get two identities. The
// device id is mirrored in a first-party cookie on .parafree.app (Secure, HttpOnly — no page script can read it, not
// even ours) that only this endpoint sees: POST ?id=1 stores it (first one wins), GET ?id=1 gives it back — and only to
// a same-origin request from one of the two sites (Sec-Fetch-Site: same-origin; no CORS headers). A brand-new visit
// on either site asks first, so it continues as the same person (same Mask, same Guess Me link, same friends).
// The cookie is the source of truth (one identity per device, stranger-core/account.js); each site's localStorage caches it.
// Our own sites only (any other *.parafree.app name is refused).
const ID_COOKIE = 'gm_dev', ID_HOSTS = /^(stranger|guessme|www)\.parafree\.app$|^parafree\.app$/, DEV = /^[A-Za-z0-9_-]{16,64}$/;
const cookieOf = (req, k) => { const m = String(req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + k + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; };
async function identity(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  if (!ID_HOSTS.test(host) || req.headers['sec-fetch-site'] !== 'same-origin') return res.status(403).json({ ok: false });
  const cur = cookieOf(req, ID_COOKIE), have = DEV.test(cur) ? cur : null;
  if (req.method === 'GET') return res.status(200).json({ ok: true, device: have });
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (_) { body = null; } }
  const dev = body && typeof body.device === 'string' ? body.device : '';
  if (!DEV.test(dev)) return res.status(400).json({ ok: false });
  // replace only with proof of the current one (prev = what GET gave): after the server's merge decision, or a
  // "Move my account" code — never a silent overwrite
  if (have && have !== dev && body.prev !== have) return res.status(200).json({ ok: true, device: have });
  if (have === dev) return res.status(200).json({ ok: true, device: have });
  res.setHeader('Set-Cookie', `${ID_COOKIE}=${dev}; Domain=.parafree.app; Path=/api/stranger-config; Max-Age=34560000; Secure; HttpOnly; SameSite=Lax`);
  return res.status(200).json({ ok: true, device: dev });
}

module.exports = async function handler(req, res) {
  if (req.query && req.query.id !== undefined) return identity(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  try {
    const answer = await config();
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=30');
    res.setHeader('Access-Control-Allow-Origin', '*');   // only public numbers (no personal data)
    return res.status(200).json(answer);
  } catch (e) {
    return res.status(200).json({ proto: 1, configured: false, backend: null, full: true, online: 0, rooms: [] });
  }
};
module.exports._config = config;   // tests
module.exports._identity = identity;
module.exports._probesKey = PROBES_KEY;
