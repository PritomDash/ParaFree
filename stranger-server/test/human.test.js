// Part E on the overflow server: the same human-ticket gate, Turnstile answers, honeypot and rhythm as the worker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hub } from '../src/hub.js';
import { openStore } from '../src/store.js';

const store = openStore(':memory:');
const hub = new Hub({ secret: 'test-secret', store, turnstile: { enabled: true, siteKey: 'site', testSecret: 'tests-only', verify: (t) => t === 'good' } });
test.after(() => hub.stop());
const dev = (n) => ('device-hum-' + String(n).padStart(6, '0') + '-xxxxxxx').slice(0, 30);
function sock() { const s = { frames: [], closed: null, meta: null }; s.send = (t) => s.frames.push(JSON.parse(t)); s.close = (c) => { if (s.closed === null) { s.closed = c; hub.close(s); } }; return s; }
const open = async (path, p) => { const s = sock(); await hub.open(path, new URLSearchParams({ age: '18', ...p }), '10.9.9.' + p.device.slice(-9, -8).charCodeAt(0), s); return s; };
const human = (device, body) => hub.http('POST', '/api/human', new URLSearchParams(), { age: 18, device, ...body }, {}, '10.1.1.1', 'h');

test('no ticket → refused; a verified Turnstile token → a ticket that opens sockets; webdriver → refused', async () => {
  const d = dev(1);
  const s = await open('/ws/friend', { device: d });
  assert.equal(s.closed, 4401); assert.equal(s.frames[0].code, 'human_required');
  assert.equal((await human(d, { token: 'bad', sig: { it: true } })).body.error, 'challenge');
  assert.equal((await human(d, { token: 'good', sig: { wd: true, it: true } })).body.error, 'automation');
  const ok = await human(d, { token: 'good', sig: { wd: false, hl: false, it: true } });
  assert.equal(ok.body.ok, true);
  const f = await open('/ws/friend', { device: d, ticket: ok.body.ticket });
  assert.equal(f.closed, null); assert.equal(f.frames[0].t, 'friends');
  const other = await open('/ws/friend', { device: dev(2), ticket: ok.body.ticket });
  assert.equal(other.closed, 4401);
  assert.equal((await human(dev(3), { test: 'tests-only' })).body.ok, true);   // our own automated tests
  const cfg = await hub.http('GET', '/config', new URLSearchParams(), {}, {}, '1', 'h');
  assert.equal(cfg.body.turnstile, 'site');
});
