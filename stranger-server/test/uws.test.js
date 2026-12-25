// Real uWebSockets.js end to end on localhost: start server.js, two WebSocket clients match and chat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = 18000 + Math.floor(Math.random() * 1000);
const db = join(tmpdir(), `stranger-test-${process.pid}.db`);
let proc;
test.before(async () => {
  proc = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', fileURLToPath(new URL('../src/server.js', import.meta.url))],
    { env: { ...process.env, PORT: String(port), HMAC_SECRET: 'uws-test-secret', ADMIN_TOKEN: 'a', DB_FILE: db }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    proc.stdout.on('data', (d) => { if (/listening/.test(String(d))) resolve(); });
    proc.on('exit', (c) => reject(new Error('server exited ' + c)));
    setTimeout(() => reject(new Error('server did not start')), 10000);
  });
});
test.after(() => proc && proc.kill());

function client(path, params) {
  const u = new URL(`ws://127.0.0.1:${port}${path}`);
  for (const [k, v] of Object.entries({ age: '18', ...params })) u.searchParams.set(k, v);
  const ws = new WebSocket(u), frames = [], waiting = [];
  ws.onmessage = (e) => { const f = JSON.parse(e.data); frames.push(f); for (const w of [...waiting]) if (w.t === f.t) { waiting.splice(waiting.indexOf(w), 1); w.resolve(f); } };
  const next = (t) => new Promise((resolve, reject) => {
    const f = frames.find((x) => x.t === t && !x._used); if (f) { f._used = true; return resolve(f); }
    waiting.push({ t, resolve: (x) => { x._used = true; resolve(x); } });
    setTimeout(() => reject(new Error('timeout ' + t + ' got ' + frames.map((x) => x.t))), 8000);
  });
  const opened = new Promise((r) => (ws.onopen = r));
  return { ws, next, opened, send: (o) => ws.send(JSON.stringify(o)) };
}

test('health over HTTP', async () => {
  const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
  assert.equal(h.backend, 'oracle');
});

test('two clients match and exchange a message over uWebSockets.js', async () => {
  const a = client('/ws/match', { device: 'device-uws-aaaaaaaaaaaa' }), b = client('/ws/match', { device: 'device-uws-bbbbbbbbbbbb' });
  await Promise.all([a.opened, b.opened]);
  await a.next('queued'); await b.next('queued');
  a.send({ t: 'find', blocked: [] }); b.send({ t: 'find', blocked: [] });
  const fa = await a.next('matched'), fb = await b.next('matched');
  assert.equal(fa.chat, fb.chat);
  const ca = client('/ws/chat/' + fa.chat, { device: 'device-uws-aaaaaaaaaaaa', token: fa.token });
  const cb = client('/ws/chat/' + fb.chat, { device: 'device-uws-bbbbbbbbbbbb', token: fb.token });
  await ca.next('chat_ready'); await cb.next('chat_ready');
  ca.send({ t: 'ping' });
  await ca.next('pong');
  ca.send({ t: 'typing', on: true });                       // relayed through the server
  assert.equal((await cb.next('typing')).on, true);
  ca.send({ t: 'msg', e: 'A'.repeat(48), n: 1, id: 't' });   // (1-to-1 is end-to-end encrypted) a brand-new device waits 10 s before its first message
  assert.equal((await ca.next('blocked')).reason, 'new_device');
  for (const c of [a, b, ca, cb]) c.ws.close();
});
