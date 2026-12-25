// ═══════════════════════════════════════════════════
// Stranger — public status (GET /api/stranger-status): is chat up right now, and the uptime over the last 24 hours
// from the health checks the config endpoint records (one every ≥ 30 s while the site is in use). Public numbers only.
// ═══════════════════════════════════════════════════
let redis = null;
try { if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) redis = require('@upstash/redis').Redis.fromEnv(); } catch (_) { redis = null; }
const httpBase = (u) => String(u || '').trim().replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/+$/, '');

async function getJson(url, ms = 3000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal, headers: { accept: 'application/json' } }); return r.ok ? await r.json() : null; } catch (_) { return null; } finally { clearTimeout(t); }
}
/** uptime from the recorded checks: { pct, checks, since } (null when there are none yet) */
function uptime(rows, now = Date.now()) {
  const day = rows.map((r) => (typeof r === 'string' ? JSON.parse(r) : r)).filter((r) => r && now - r.t <= 86400000);
  if (!day.length) return null;
  const ok = day.filter((r) => r.ok).length;
  return { pct: Math.round((ok / day.length) * 1000) / 10, checks: day.length, since: Math.min(...day.map((r) => r.t)) };
}
async function status(now = Date.now()) {
  const cf = httpBase(process.env.STRANGER_CF_URL);
  const health = cf ? await getJson(cf + '/health') : null;
  let rows = [];
  if (redis) { try { rows = await redis.lrange('pf_stranger_probes', 0, 2879); } catch (_) { rows = []; } }
  return { at: now, website: true, chat: !!(health && health.ok), newChats: !!(health && health.newSessions), groupChats: !!(health && health.roomsOpen), uptime24h: uptime(rows, now) };
}
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=30');
    return res.status(200).json(await status());
  } catch (_) { return res.status(200).json({ at: Date.now(), website: true, chat: false, uptime24h: null }); }
};
module.exports._uptime = uptime;
