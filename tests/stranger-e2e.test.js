'use strict';
// Part 3 — the end-to-end crypto (WebCrypto only): random-chat sessions open each other's messages; a tampered,
// replayed or reordered message fails; another chat's keys can't open it; an ended session can't be used; the safety
// code is the same on both sides and changes with any key.
const path = require('node:path'); const { pathToFileURL } = require('node:url');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
(async () => {
  const E = await import(pathToFileURL(path.join(__dirname, '..', 'stranger', 'js', 'e2e.js')).href);
  ok('WebCrypto available', E.supported());
  const a = await E.randomKeys(), b = await E.randomKeys();
  ok('raw P-256 public keys', /^[A-Za-z0-9_-]{87}$/.test(a.pub) && a.pub !== b.pub);
  const A = await a.finish(b.pub, 'chat1'), B = await b.finish(a.pub, 'chat1');
  const m1 = await A.encrypt({ text: 'hello ভাই 👋' }), m2 = await A.encrypt({ text: 'second' });
  ok('ciphertext hides the text', !m1.e.includes('hello') && m1.e.length > 40);
  ok('B opens A’s message', (await B.decrypt(m1.e, m1.n)).text === 'hello ভাই 👋');
  ok('replayed message fails', (await B.decrypt(m1.e, m1.n)) === null);
  const back = await B.encrypt({ text: 'from B' });
  ok('the other direction works', (await A.decrypt(back.e, back.n)).text === 'from B');
  ok('A can’t open its own message as incoming (keys per direction)', (await A.decrypt(m2.e, m2.n)) === null);
  const m3 = await A.encrypt({ text: 'third' });
  ok('in order: third opens', (await B.decrypt(m3.e, m3.n)).text === 'third');
  ok('out of order: an older counter fails', (await B.decrypt(m2.e, m2.n)) === null);
  const m4 = await A.encrypt({ text: 'tamper me' });
  const raw = E.unb64(m4.e); raw[20] ^= 1;
  ok('tampered ciphertext fails', (await B.decrypt(E.b64(raw), m4.n)) === null);
  ok('a changed counter (additional data) fails', (await B.decrypt(m4.e, m4.n + 1)) === null);
  const c = await E.randomKeys(), C = await c.finish(a.pub, 'chat1');
  const m5 = await A.encrypt({ text: 'only for B' });
  ok('a third person’s keys can’t open it', (await C.decrypt(m5.e, m5.n)) === null);
  const other = await (await E.randomKeys()).finish(b.pub, 'chat2');
  ok('the same people in another chat: different keys', (await other.decrypt(m5.e, m5.n)) === null);
  const before = E.liveSessions(); A.end(); B.end();
  ok('ended sessions are dropped (keys gone)', E.liveSessions() === before - 2 && A.ended);
  let threw = false; try { await A.encrypt({ text: 'x' }); } catch (_) { threw = true; }
  ok('an ended session can’t encrypt', threw);
  let bad = false; try { await (await E.randomKeys()).finish('not-a-key', 'x'); } catch (_) { bad = true; }
  ok('a malformed peer key is refused', bad);
  const k1 = await E.randomKeys(), k2 = await E.randomKeys();
  const s1 = await E.safetyCode(k1.pub, k2.pub), s2 = await E.safetyCode(k2.pub, k1.pub), s3 = await E.safetyCode(k1.pub, (await E.randomKeys()).pub);
  ok('safety code: 12 digits, same on both sides', /^\d{4} \d{4} \d{4}$/.test(s1) && s1 === s2);
  ok('safety code changes when a key changes', s1 !== s3);
  const n1 = E.nextCounter(), n2 = E.nextCounter();
  ok('counters only grow', n2 > n1);
  console.log(`${pass} passed, ${fail} failed`); if (fail) process.exit(1);
})();
