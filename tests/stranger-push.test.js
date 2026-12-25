'use strict';
// Fix 1 — push like Messenger (mocked, no real push service): the service worker turns each encrypted push into the
// right notification (never message text); a call rings with Answer/Decline, a per-call tag and long vibration; taps open
// the right screen ("Missed call" after 30 s); the server's push carries only { k, n, f, c } (decrypted like a browser).
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
(async () => {
  // ── the service worker in a sandbox ──
  const handlers = {}, shown = [], opened = [], posted = [];
  const self = { addEventListener: (t, f) => { handlers[t] = f; }, registration: { scope: 'https://stranger.parafree.app/', showNotification: async (title, o) => { shown.push({ title, ...o }); } },
    clients: { matchAll: async () => [], openWindow: async (u) => { opened.push(u); } }, skipWaiting() {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'stranger', 'sw.js'), 'utf8'), { self, caches: {}, fetch: () => {}, URL, Date, console });
  const push = async (d) => { let p; handlers.push({ data: d ? { json: () => d } : null, waitUntil: (x) => { p = x; } }); await p; return shown[shown.length - 1]; };
  const m = await push({ k: 'msg', n: 'Prit#5094', f: 'abc123' });
  ok('message: "New message from Prit#5094"', m.title === 'New message from Prit#5094' && m.tag === 'msg-abc123' && m.data.open === 'app#friend=abc123');
  ok('message: no text in the notification', !/hello|secret/i.test(JSON.stringify(m)));
  const r = await push({ k: 'req', n: 'Prit#5094', f: 'abc123' });
  ok('friend request', /wants to be friends/.test(r.title) && r.data.open === 'app#friends');
  const a = await push({ k: 'call_ask', n: 'Prit#5094', f: 'abc123' });
  ok('call request', /wants to turn on calls/.test(a.title));
  const c = await push({ k: 'call', n: 'Prit#5094', f: 'abc123', c: 'call42' });
  ok('call: "📞 Prit#5094 is calling…"', c.title === '📞 Prit#5094 is calling…');
  ok('call: requireInteraction, long vibration, Answer/Decline, tag per call', c.requireInteraction === true && JSON.stringify(c.vibrate) === '[500,300,500,300,500]' && c.actions.map((x) => x.action).join() === 'answer,decline' && c.tag === 'call-call42');
  const mc = await push({ k: 'missed', n: 'Prit#5094', f: 'abc123', c: 'call42' });
  ok('missed call replaces the ringing one (same tag)', mc.title === 'Missed call from Prit#5094' && mc.tag === 'call-call42');
  const g = await push(null);
  ok('an empty push → a generic notification', /Something new/.test(g.body));
  const click = async (data, action = '') => { let p; handlers.notificationclick({ action, notification: { data, close() {} }, waitUntil: (x) => { p = x; } }); await p; };
  await click(c.data, 'answer');
  ok('Answer while ringing → the app opens on the call', opened.pop() === 'https://stranger.parafree.app/app#call=call42&from=abc123');
  await click({ ...c.data, at: Date.now() - 31000 }, 'answer');
  ok('after 30 s → "Missed call" (opens the friend chat)', opened.pop() === 'https://stranger.parafree.app/app#missed=abc123');
  const before = opened.length; await click(c.data, 'decline');
  ok('Decline opens nothing', opened.length === before);
  await click(m.data);
  ok('tapping a message opens that friend chat', opened.pop() === 'https://stranger.parafree.app/app#friend=abc123');

  // ── the server side: pushData encrypts only { k, n, f, c } ──
  const P = await import(pathToFileURL(path.join(ROOT, 'stranger-core', 'push.js')).href);
  const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16);
  const vapid = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const env = { VAPID_PRIVATE_JWK: JSON.stringify(vapid.privateKey.export({ format: 'jwk' })), VAPID_PUBLIC_KEY: 'BPUBLIC' };
  let sent = null; const realFetch = global.fetch;
  global.fetch = async (url, o) => { sent = { url, o }; return { ok: true, status: 201 }; };
  const res = await P.pushData({ endpoint: 'https://push.example/x', keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } }, env, { k: 'msg', n: 'Prit#5094', f: 'abc123', text: 'should never travel' }, 3600);
  global.fetch = realFetch;
  ok('pushData sent', res === 'sent' && sent.o.headers['Content-Encoding'] === 'aes128gcm' && sent.o.headers.Urgency === 'normal');
  const body = Buffer.from(sent.o.body), salt = body.subarray(0, 16), idlen = body[20], asPub = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
  const hk = (s, i, info, n) => Buffer.from(crypto.hkdfSync('sha256', i, s, info, n));
  const ikm = hk(auth, ua.computeSecret(asPub), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asPub]), 32);
  const dc = crypto.createDecipheriv('aes-128-gcm', hk(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), hk(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12));
  dc.setAuthTag(ct.subarray(ct.length - 16));
  const plain = Buffer.concat([dc.update(ct.subarray(0, ct.length - 16)), dc.final()]);
  ok('the push carries only kind, name and friend — never text', plain.subarray(0, plain.length - 1).toString() === '{"k":"msg","n":"Prit#5094","f":"abc123"}');
  console.log(`${pass} passed, ${fail} failed`); if (fail) process.exit(1);
})();
