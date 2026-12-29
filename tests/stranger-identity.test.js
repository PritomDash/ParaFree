// One identity per device: the shared cookie (api/stranger-config.js ?id=1) is the source of truth; the rules in
// stranger-core/account.js decide what a site does on load and which account a merge keeps. Run: node tests/stranger-identity.test.js
(async () => {
  const A = await import('../stranger-core/account.js');
  const { _identity } = require('../api/stranger-config.js');
  let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
  const L = 'local000000000000000000000000001', S = 'shared00000000000000000000000002';
  // reconcile: what a site does on load
  ok('no cookie, a local id → keep it, write it to the cookie', JSON.stringify(A.reconcile(L, null)) === JSON.stringify({ use: L, merge: false, store: true }));
  ok('a cookie, no local id → the cookie\'s id (never a new one)', JSON.stringify(A.reconcile(null, S)) === JSON.stringify({ use: S, merge: false, store: false }));
  ok('both, different → ask the server to merge', A.reconcile(L, S).merge === true);
  ok('both, the same → nothing to do', JSON.stringify(A.reconcile(S, S)) === JSON.stringify({ use: S, merge: false, store: false }));
  ok('garbage ids ignored', A.reconcile('x', 'y').use === null);
  // which account is kept
  ok('a used link beats friends', A.keepLocal({ link: true, amsg: 3 }, { friends: 50 }) === true);
  ok('a used link on the shared side is kept', A.keepLocal({ friends: 2 }, { link: true, lco: 1 }) === false);
  ok('a tie keeps the shared account', A.keepLocal({}, {}) === false && A.keepLocal({ link: true }, { link: true }) === false);
  ok('more messages win between two used links', A.keepLocal({ link: true, amsg: 10 }, { link: true, amsg: 2 }) === true);
  ok('an account merged away never wins again (no cycles)', A.keepLocal({ merged: true, friends: 99, link: true, amsg: 9 }, {}) === false && A.keepLocal({}, { merged: true, amsg: 5 }) === true);
  // move codes
  const c = A.newMoveCode(); ok('move code: 8 chars, no confusables', A.okMoveCode(c) && !/[01OIL]/.test(c));
  ok('move code typed loosely is cleaned', A.cleanMoveCode(' ab cd-ef gh ') === 'ABCDEFGH');
  ok('bad move codes refused', !A.okMoveCode('ABC') && !A.okMoveCode('ABCDEFG0'));
  // the cookie endpoint
  const call = async (method, host, body, cookie, site = 'same-origin') => {
    const out = {}; const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    await _identity({ method, headers: { host, cookie: cookie ? 'gm_dev=' + cookie : '', 'sec-fetch-site': site }, body, query: { id: '1' } }, res);
    return { ...out, cookie: res.headers['Set-Cookie'] || null };
  };
  for (const h of ['guessme.parafree.app', 'stranger.parafree.app', 'parafree.app', 'www.parafree.app']) ok(h + ': allowed', (await call('GET', h, null, S)).json.device === S);
  for (const h of ['other.parafree.app', 'guessme.parafree.app.evil.test']) ok(h + ': not one of our identity hosts', (await call('GET', h, null, S)).status === 403);
  ok('another site\'s request refused', (await call('GET', 'guessme.parafree.app', null, S, 'cross-site')).status === 403);
  const set = await call('POST', 'guessme.parafree.app', { device: L }, null);
  ok('first id → the cookie (Secure, HttpOnly, SameSite=Lax, Domain=.parafree.app)', /gm_dev=local0+1; Domain=\.parafree\.app;.*Secure; HttpOnly; SameSite=Lax/.test(set.cookie || ''));
  const keep = await call('POST', 'guessme.parafree.app', { device: L }, S);
  ok('a different id without proof never overwrites the cookie', keep.json.device === S && !keep.cookie);
  const rep = await call('POST', 'guessme.parafree.app', { device: L, prev: S }, S);
  ok('with proof (after the merge / a move code) the cookie is replaced', rep.json.device === L && /gm_dev=local0+1;/.test(rep.cookie || ''));
  const wrong = await call('POST', 'guessme.parafree.app', { device: L, prev: 'other000000000000000000000000009' }, S);
  ok('wrong proof: no change', wrong.json.device === S && !wrong.cookie);
  const fs = require('fs'), path = require('path');
  ok('the app copy of account.js is identical to stranger-core', fs.readFileSync(path.join(__dirname, '..', 'stranger', 'js', 'account.js'), 'utf8') === fs.readFileSync(path.join(__dirname, '..', 'stranger-core', 'account.js'), 'utf8'));
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
