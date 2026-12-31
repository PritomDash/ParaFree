// "Continue with Google" (stranger-core/google.js) + the once-a-day notification ask (stranger-core/account.js NAG):
// a Google ID token is checked against Google's public keys (here: a local test key — nothing goes to Google), only
// tokens for OUR client id, from Google, not expired, are accepted. Run: node tests/stranger-google.test.js
(async () => {
  const G = await import('../stranger-core/google.js');
  const A = await import('../stranger-core/account.js');
  const { webcrypto } = require('node:crypto');
  let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
  const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const kp = await webcrypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const pub = await webcrypto.subtle.exportKey('jwk', kp.publicKey);
  const jwks = { keys: [{ ...pub, kid: 'k1', alg: 'RS256', use: 'sig' }] };
  const AUD = 'test-client.apps.googleusercontent.com', now = Math.floor(Date.now() / 1000);
  const sign = async (claims, head = { alg: 'RS256', kid: 'k1', typ: 'JWT' }, key = kp.privateKey) => {
    const h = b64u(JSON.stringify(head)), p = b64u(JSON.stringify(claims));
    return h + '.' + p + '.' + b64u(await webcrypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(h + '.' + p)));
  };
  const good = { iss: 'https://accounts.google.com', aud: AUD, sub: '1234567890', exp: now + 3600, iat: now, email: 'x@example.com' };
  const keys = async () => jwks;
  ok('a good token → its sub', (await G.verifyIdToken(await sign(good), AUD, keys)) === '1234567890');
  ok('issuer without https also accepted (Google uses both)', (await G.verifyIdToken(await sign({ ...good, iss: 'accounts.google.com' }), AUD, keys)) === '1234567890');
  ok('another app\'s client id → refused', (await G.verifyIdToken(await sign({ ...good, aud: 'other.apps.googleusercontent.com' }), AUD, keys)) === null);
  ok('not from Google → refused', (await G.verifyIdToken(await sign({ ...good, iss: 'https://evil.test' }), AUD, keys)) === null);
  ok('expired → refused', (await G.verifyIdToken(await sign({ ...good, exp: now - 3600 }), AUD, keys)) === null);
  ok('issued in the future → refused', (await G.verifyIdToken(await sign({ ...good, iat: now + 3600 }), AUD, keys)) === null);
  ok('no sub → refused', (await G.verifyIdToken(await sign({ ...good, sub: undefined }), AUD, keys)) === null);
  const other = await webcrypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  ok('signed by another key → refused', (await G.verifyIdToken(await sign(good, undefined, other.privateKey), AUD, keys)) === null);
  ok('unknown key id → refused', (await G.verifyIdToken(await sign(good, { alg: 'RS256', kid: 'nope' }), AUD, keys)) === null);
  ok('alg none → refused', (await G.verifyIdToken(await sign(good, { alg: 'none', kid: 'k1' }), AUD, keys)) === null);
  const t = await sign(good), parts = t.split('.');
  const forged = parts[0] + '.' + b64u(JSON.stringify({ ...good, sub: '999' })) + '.' + parts[2];
  ok('a changed payload → refused', (await G.verifyIdToken(forged, AUD, keys)) === null);
  ok('garbage → refused (no throw)', (await G.verifyIdToken('a.b', AUD, keys)) === null && (await G.verifyIdToken(null, AUD, keys)) === null && (await G.verifyIdToken('x'.repeat(5000), AUD, keys)) === null);
  ok('no client id configured → refused', (await G.verifyIdToken(t, '', keys)) === null);
  // what a sign-in does
  ok('no account under this Google → save', G.googleAction(null, 'dev1', {}) === 'save');
  ok('the same account → same', G.googleAction('dev1', 'dev1', {}) === 'same');
  ok('nothing in use here → switch to the Google account', G.googleAction('devG', 'dev1', { link: true, amsg: 0, lco: 0 }) === 'switch' && G.googleAction('devG', 'dev1', { amsg: 4 }) === 'switch');
  ok('a link in use here AND one under Google → the person chooses', G.googleAction('devG', 'dev1', { link: true, amsg: 2 }) === 'choose');
  // the once-a-day ask
  const day = 24 * 3600 * 1000, T = Date.parse('2026-12-31T12:00:00Z');
  ok('never asked → may ask', A.nagOk(null, T) && A.nagOk(0, T));
  ok('asked an hour ago → not again', !A.nagOk(T - 3600000, T));
  ok('asked 24 h ago → may ask again', A.nagOk(T - day, T));
  ok('a clock that went backwards never blocks forever', A.nagOk(T + day, T));
  const ns = [{ kind: 'knock_missed', at: T - 1000 }, { kind: 'knock_missed', at: T - 3 * day }, { kind: 'knock_missed', at: T - 8 * day }, { kind: 'friend_msg', at: T - 1000 }, null];
  ok('missed count: the last week\'s missed live-chat requests only', A.missedCount(ns, T) === 2 && A.missedCount(null, T) === 0);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
