// The "Incoming call" push is RFC 8291 (aes128gcm) encrypted: decrypt it the way a browser would and check it says only { k: 'call' }.
'use strict';
const crypto = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
(async () => {
const { encryptPayload, cleanSub } = await import(pathToFileURL(path.join(__dirname, '..', 'stranger-core', 'push.js')).href);
let pass = 0, fail = 0;
const ok = (name, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + name); } };
const b64u = (b) => Buffer.from(b).toString('base64url');
const hkdf = (salt, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, n));

const ua = crypto.createECDH('prime256v1'); ua.generateKeys();
const uaPublic = ua.getPublicKey(), auth = crypto.randomBytes(16);
const body = Buffer.from(await encryptPayload(b64u(uaPublic), b64u(auth), JSON.stringify({ k: 'call' })));
const salt = body.subarray(0, 16), rs = body.readUInt32BE(16), idlen = body[20], asPublic = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
ok('header: rs 4096, 65-byte key', rs === 4096 && idlen === 65);
const ecdh = ua.computeSecret(asPublic);
const ikm = hkdf(auth, ecdh, Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]), 32);
const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.subarray(ct.length - 16));
const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
ok('padding delimiter 0x02', plain[plain.length - 1] === 2);
const msg = JSON.parse(plain.subarray(0, plain.length - 1).toString());
ok('decrypts to { k: "call" } only', JSON.stringify(msg) === '{"k":"call"}');
ok('no plaintext in the body', !body.toString('latin1').includes('call'));
ok('cleanSub keeps endpoint + keys', JSON.stringify(cleanSub({ endpoint: 'https://x', keys: { p256dh: b64u(uaPublic), auth: b64u(auth) }, extra: 1 })) === JSON.stringify({ endpoint: 'https://x', keys: { p256dh: b64u(uaPublic), auth: b64u(auth) } }));
ok('cleanSub drops odd keys', JSON.stringify(cleanSub({ endpoint: 'https://x', keys: { p256dh: '<script>', auth: 'a' } })) === '{"endpoint":"https://x"}');
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
})();
