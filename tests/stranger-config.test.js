'use strict';
// parafree.app/api/stranger-config — backend switching with mocked backends (global.fetch; nothing leaves the process).
// Run: node tests/stranger-config.test.js
let passed = 0, failed = 0;
function assert(label, cond, detail = '') {
  if (cond) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ FAIL: ${label}${detail ? ' — ' + String(detail).slice(0, 300) : ''}`); failed++; }
}
delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN;
process.env.STRANGER_CF_URL = 'https://cf.example.workers.dev';
process.env.ORACLE_WS_URL = 'wss://ws.stranger.example';

let cf = { up: true, usagePct: 10, online: 42 }, oracle = { up: true, online: 7 }, calls = [];
global.fetch = async (url) => {
  calls.push(url);
  const ok = (j) => ({ ok: true, status: 200, json: async () => j });
  if (url.startsWith('https://cf.example.workers.dev/')) {
    if (!cf.up) throw new Error('down');
    return ok({ online: cf.online, usagePct: cf.usagePct, newSessions: cf.usagePct < 95, roomsOpen: cf.usagePct < 90, rooms: [{ room: 'everyone', online: 5 }], vapid: 'PUBKEY' });
  }
  if (url.startsWith('https://ws.stranger.example/')) {
    if (!oracle.up) throw new Error('down');
    return ok(url.endsWith('/health') ? { ok: true, online: oracle.online } : { online: oracle.online, rooms: [] });
  }
  throw new Error('UNMOCKED ' + url);
};
const { _config: config } = require('../api/stranger-config.js');
const T0 = Date.UTC(2026, 11, 23, 12, 0, 0);

(async () => {
  console.log('\n── stranger-config ──');
  let r = await config(T0);
  assert('Cloudflare by default; ws/api point at the worker', r.backend === 'cf' && r.ws === 'wss://cf.example.workers.dev' && r.api === 'https://cf.example.workers.dev' && r.online === 42 && !r.full, JSON.stringify(r));
  assert('the answer carries no secrets (only public numbers + URLs + the public push key)', !/token|secret|hmac|admin/i.test(JSON.stringify(r)));
  calls = [];
  r = await config(T0 + 10000);
  assert('cached for 30 s: no backend probed again', calls.length === 0 && r.backend === 'cf', calls.join(','));
  cf.usagePct = 91;
  r = await config(T0 + 31000);
  assert('usage above 90 % → new sessions go to Oracle (friends stay on Cloudflare)', r.backend === 'oracle' && r.ws === 'wss://ws.stranger.example' && r.friendWs === 'wss://cf.example.workers.dev' && r.online === 7, JSON.stringify(r));
  cf.usagePct = 5;
  r = await config(T0 + 3600000);
  assert('same UTC day: stays on Oracle even though Cloudflare looks fine', r.backend === 'oracle');
  r = await config(Date.UTC(2026, 11, 24, 0, 2, 0));
  assert('after the daily reset and healthy → back to Cloudflare', r.backend === 'cf', JSON.stringify(r));
  cf.up = false;
  r = await config(Date.UTC(2026, 11, 24, 1, 0, 0));
  assert('one failed health check: still Cloudflare', r.backend === 'cf');
  r = await config(Date.UTC(2026, 11, 24, 1, 1, 0));
  assert('two in a row → Oracle', r.backend === 'oracle' && !r.full);
  oracle.up = false;
  r = await config(Date.UTC(2026, 11, 24, 1, 2, 0));
  assert('both down → "full" (Stranger is full right now)', r.full === true, JSON.stringify(r));
  delete process.env.ORACLE_WS_URL;
  cf.up = true; cf.usagePct = 96;
  r = await config(Date.UTC(2026, 11, 25, 1, 0, 0));
  assert('ORACLE_WS_URL unset: overflow skipped, full when Cloudflare is full', r.backend === 'cf' && r.full === true, JSON.stringify(r));
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
