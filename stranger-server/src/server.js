// Stranger overflow server — uWebSockets.js adapter around Hub (same protocol v1 as the Cloudflare worker).
// Runs behind Cloudflare (proxied DNS, origin certificate); the firewall only lets Cloudflare's IP ranges reach 443,
// so CF-Connecting-IP can be trusted for per-IP limits and IP-hash bans.
// Environment (see /etc/stranger/stranger.env): PORT, CERT_FILE, KEY_FILE, HMAC_SECRET, ADMIN_TOKEN, DB_FILE,
// ALLOWED_ORIGINS, VAPID_PUBLIC_KEY, VAPID_PRIVATE_JWK_FILE, VAPID_SUBJECT, BLOCKED_TERMS
import uWS from 'uWebSockets.js';
import { readFileSync } from 'node:fs';
import { Hub } from './hub.js';
import { openStore } from './store.js';
import { frame } from '../../stranger-core/protocol.js';

const env = process.env;
if (!env.HMAC_SECRET) { console.error('HMAC_SECRET is not set (it must be the same value as the Cloudflare worker\'s).'); process.exit(1); }
const store = openStore(env.DB_FILE || '/var/lib/stranger/stranger.db');
const vapid = env.VAPID_PRIVATE_JWK_FILE && env.VAPID_PUBLIC_KEY
  ? { VAPID_PRIVATE_JWK: readFileSync(env.VAPID_PRIVATE_JWK_FILE, 'utf8').trim(), VAPID_PUBLIC_KEY: env.VAPID_PUBLIC_KEY, VAPID_SUBJECT: env.VAPID_SUBJECT || 'mailto:hello@parafree.app' }
  : null;
const hub = new Hub({ secret: env.HMAC_SECRET, adminToken: env.ADMIN_TOKEN || '', store, vapid, testClock: env.STRANGER_TEST_CLOCK === '1', knockGraceMs: env.STRANGER_TEST_CLOCK === '1' ? Number(env.STRANGER_KNOCK_GRACE_MS) || 0 : 0, ipConnectsPerMin: Number(env.IP_CONNECTS_PER_MIN) || 60,
  google: env.GOOGLE_CLIENT_ID || '', googleJwks: env.STRANGER_TEST_CLOCK === '1' && env.STRANGER_GOOGLE_TEST_JWKS ? JSON.parse(env.STRANGER_GOOGLE_TEST_JWKS) : null,   // (test runs only: a local key instead of Google's)
  extraTerms: (env.BLOCKED_TERMS || '').split(',').map((s) => s.trim()).filter(Boolean),
  turnstile: { enabled: env.TURNSTILE_ENABLED === '1', siteKey: env.TURNSTILE_SITE_KEY || '', secret: env.TURNSTILE_SECRET || '', preview: env.TURNSTILE_PREVIEW === '1', testSecret: env.TEST_TICKET_SECRET || '' } });
setInterval(() => store.housekeeping(), 6 * 3600 * 1000).unref();
const origins = (env.ALLOWED_ORIGINS || 'https://stranger.parafree.app,https://guessme.parafree.app,https://parafree.app').split(',').map((s) => s.trim());

const app = env.CERT_FILE ? uWS.SSLApp({ cert_file_name: env.CERT_FILE, key_file_name: env.KEY_FILE }) : uWS.App();
const ipOf = (res, req) => req.getHeader('cf-connecting-ip') || Buffer.from(res.getRemoteAddressAsText()).toString();

app.ws('/ws/*', {
  compression: uWS.DISABLED,
  maxPayloadLength: 16384,   // (only call_signal frames may exceed 4 KB — parseClient enforces it)
  idleTimeout: 75,            // the app pings every 25 s
  maxBackpressure: 256 * 1024,
  sendPingsAutomatically: true,
  upgrade: (res, req, context) => {
    const data = { url: req.getUrl(), q: req.getQuery() || '', ip: ipOf(res, req), host: req.getHeader('host'), closed: false, queue: [], ready: null, sock: null };
    res.upgrade(data, req.getHeader('sec-websocket-key'), req.getHeader('sec-websocket-protocol'), req.getHeader('sec-websocket-extensions'), context);
  },
  open: (ws) => {
    const d = ws.getUserData();
    d.sock = {
      meta: null,
      send: (t) => { if (!d.closed) try { ws.send(t, false); } catch (_) {} },
      close: (code, reason) => { if (!d.closed) { d.closed = true; try { ws.end(code, reason); } catch (_) {} } },
    };
    d.ready = hub.open(d.url, new URLSearchParams(d.q), d.ip, d.sock).catch((e) => { console.error('open failed', e.message); d.sock.close(1011, 'error'); });
  },
  message: (ws, msg, isBinary) => {
    const d = ws.getUserData();
    if (isBinary) return d.sock.send(frame('error', { code: 'text_only' }));
    const text = Buffer.from(msg).toString('utf8');
    d.ready.then(() => hub.message(d.sock, text)).catch(() => {});
  },
  close: (ws) => { const d = ws.getUserData(); d.closed = true; if (d.ready) d.ready.then(() => hub.close(d.sock)); },
});

function cors(res, origin) {
  if (origins.includes(origin)) {
    res.writeHeader('access-control-allow-origin', origin);
    res.writeHeader('access-control-allow-headers', 'content-type, authorization');
    res.writeHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
    res.writeHeader('vary', 'origin');
  }
}
app.any('/*', (res, req) => {
  const method = req.getMethod().toUpperCase(), path = req.getUrl(), q = new URLSearchParams(req.getQuery() || '');
  const origin = req.getHeader('origin'), auth = req.getHeader('authorization'), ip = ipOf(res, req), host = req.getHeader('host');
  let aborted = false, chunks = [], size = 0;
  res.onAborted(() => { aborted = true; });
  if (method === 'OPTIONS') { res.cork(() => { res.writeStatus('204 No Content'); cors(res, origin); res.end(); }); return; }
  res.onData(async (chunk, last) => {
    size += chunk.byteLength;
    if (size > 16384) { if (!aborted) res.cork(() => res.writeStatus('413 Payload Too Large').end()); aborted = true; return; }
    chunks.push(Buffer.from(chunk));
    if (!last) return;
    let body = {};
    try { body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') : {}; } catch (_) {}
    const r = await hub.http(method, path, q, body, { authorization: auth }, ip, host).catch(() => ({ status: 500, body: { ok: false } }));
    if (aborted) return;
    res.cork(() => {
      res.writeStatus(String(r.status));
      cors(res, origin);
      res.writeHeader('content-type', 'application/json; charset=utf-8');
      res.writeHeader('cache-control', path === '/config' ? 'public, max-age=30' : 'no-store');
      res.end(JSON.stringify(r.body));
    });
  });
});

const port = Number(env.PORT || 8443);
app.listen(port, (ok) => { console.log(ok ? `stranger-server listening on ${port}` : `could not listen on ${port}`); if (!ok) process.exit(1); });
