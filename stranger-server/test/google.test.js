// "Continue with Google" + the two-link choice + the test notification on the hub (same as the worker). A local RSA key
// stands in for Google's (nothing goes to Google). Run: npm test (in stranger-server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { Hub } from '../src/hub.js';
import { openStore } from '../src/store.js';
import { friendKey } from '../../stranger-core/identity.js';

const AUD = 'pw-client.apps.googleusercontent.com';
const kp = await webcrypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwks = { keys: [{ ...(await webcrypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1', alg: 'RS256' }] };
const b64u = (b) => Buffer.from(b).toString('base64url');
async function token(sub) {
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'RS256', kid: 'k1' })), p = b64u(JSON.stringify({ iss: 'https://accounts.google.com', aud: AUD, sub, exp: now + 600, iat: now }));
  return h + '.' + p + '.' + b64u(await webcrypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(h + '.' + p)));
}
const store = openStore(':memory:');
const hub = new Hub({ secret: 'test-secret', adminToken: 'admin-x', store, google: AUD, googleJwks: jwks });
test.after(() => hub.stop());
const dev = (n) => ('device-goo-' + String(n).padStart(6, '0') + '-xxxxxxx').slice(0, 30);
const api = (path, body) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, '10.9.9.' + (Math.floor(Math.random() * 200) + 1), 'h');
const seen = (d) => store.db.prepare('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)').run(d, Date.now() - 3600000);
async function withLink(d, msgs) {   // an account whose Guess Me link has messages
  seen(d); const f = await friendKey('test-secret', d);
  store.setKv(f, 'link', '1'); store.setKv(f, 'link_made', '1');
  for (let i = 0; i < msgs; i++) store.amsgAdd(f, { id: 'm' + d.slice(-12, -8) + i + 'aaaaaa', text: 'hi ' + i, sender: 'snd' + i, selfharm: false, dev: 'x', iph: 'y' });
  return f;
}

test('config tells the pages the public client id', async () => {
  const c = await hub.http('GET', '/config', new URLSearchParams(), {}, {}, '1.1.1.1', 'ws.example');
  assert.equal(c.body.google, AUD);
  const off = new Hub({ secret: 's', adminToken: 'a', store: openStore(':memory:') });
  assert.equal((await off.http('GET', '/config', new URLSearchParams(), {}, {}, '1.1.1.1', 'ws.example')).body.google, null);
  assert.equal((await off.http('POST', '/api/id/google', new URLSearchParams(), { age: 18, device: dev(99), credential: 'x' }, {}, '1.1.1.2', 'h')).status, 503);
  off.stop();
});

test('save → a second browser switches to the same account → status says saved', async () => {
  const A = dev(1), B = dev(2);
  await withLink(A, 2); seen(B);
  assert.equal((await api('/api/id/google', { device: A, status: true })).body.saved, false);
  const s = await api('/api/id/google', { device: A, credential: await token('g-111') });
  assert.equal(s.body.act, 'save'); assert.equal(s.body.device, A);
  assert.equal((await api('/api/id/google', { device: A, status: true })).body.saved, true);
  const again = await api('/api/id/google', { device: A, credential: await token('g-111') });
  assert.equal(again.body.act, 'same');
  const sw = await api('/api/id/google', { device: B, credential: await token('g-111') });   // a new browser with nothing in use
  assert.equal(sw.body.act, 'switch'); assert.equal(sw.body.device, A);
});

test('a bad or foreign token is refused; nothing is stored', async () => {
  const C = dev(3); seen(C);
  assert.equal((await api('/api/id/google', { device: C, credential: 'nope.nope.nope' })).status, 401);
  const t = await token('g-222'), [h, , s] = t.split('.');
  const forged = h + '.' + b64u(JSON.stringify({ iss: 'https://accounts.google.com', aud: AUD, sub: 'g-111', exp: Math.floor(Date.now() / 1000) + 600 })) + '.' + s;
  assert.equal((await api('/api/id/google', { device: C, credential: forged })).status, 401);
  assert.equal((await api('/api/id/google', { device: C, status: true })).body.saved, false);
});

test('two links in use → choose; keeping this one moves the other\'s messages in and re-points Google', async () => {
  const P = dev(4), Q = dev(5);
  const fp = await withLink(P, 3), fq = await withLink(Q, 2);
  await api('/api/id/google', { device: P, credential: await token('g-333') });
  const ch = await api('/api/id/google', { device: Q, credential: await token('g-333') });
  assert.equal(ch.body.act, 'choose'); assert.deepEqual([ch.body.here.amsg, ch.body.google.amsg], [2, 3]);
  const kept = await api('/api/id/google', { device: Q, credential: await token('g-333'), keep: 'this' });
  assert.equal(kept.body.act, 'merged'); assert.equal(kept.body.device, Q);
  assert.equal(store.accountInfo(fq).amsg, 5, 'the other link\'s messages moved in');
  assert.equal(store.kv(fp, 'merged_into'), fq, 'the old link forwards to the kept one');
  assert.equal((await api('/api/id/google', { device: Q, status: true })).body.saved, true);
  assert.equal((await api('/api/id/google', { device: P, status: true })).body.saved, false);
});

test('move code merge: check first (two links in use), then the person\'s choice is kept', async () => {
  const X = dev(6), Y = dev(7);
  const fx = await withLink(X, 1), fy = await withLink(Y, 4);
  const c = await api('/api/id/merge', { device: X, other: Y, check: true });
  assert.equal(c.body.both, true); assert.equal(c.body.other.amsg, 4);
  assert.equal(store.kv(fy, 'merged_into'), null, 'check merges nothing');
  const m = await api('/api/id/merge', { device: X, other: Y, keep: 'this' });   // the server alone would keep Y (more messages)
  assert.equal(m.body.keep, X); assert.equal(store.accountInfo(fx).amsg, 5); assert.equal(store.kv(fy, 'merged_into'), fx);
});

test('test notification: no subscription → offline; twice in a row → slow down', async () => {
  const T = dev(8); seen(T);
  const a = await api('/api/push/test', { device: T });
  assert.equal(a.status, 200); assert.equal(a.body.ok, false); assert.equal(a.body.result, 'offline');
  const b = await api('/api/push/test', { device: T });
  assert.equal(b.status, 429);
});
