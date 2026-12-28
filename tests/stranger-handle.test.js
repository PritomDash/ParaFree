// Personal link names (chatwithme-anonymously.parafree.app/<handle>): the rules (stranger-core/masks.js), uniqueness against
// handles AND short codes, once a week, and the 5-requests-an-hour limit for link visitors (stranger-core/knock.js).
// Uses the Oracle hub's store (the same rules as the worker's ModerationDO) on an in-memory database. No network.
const path = require('path');
const { pathToFileURL } = require('url');
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ✅ ' + name); } else { fail++; console.log('  ❌ FAIL: ' + name + (extra ? ' — ' + JSON.stringify(extra) : '')); } };
const imp = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);
(async () => {
  const { cleanHandle, handleShape, handleNextAt, handleIdeas, LINK_HOST } = await imp('stranger-core/masks.js');
  const { knockHourOk, KNOCK } = await imp('stranger-core/knock.js');
  const { openStore } = await imp('stranger-server/src/store.js');
  console.log('Handle rules');
  ok('the link host', LINK_HOST === 'chatwithme-anonymously.parafree.app');
  ok('pritom, tyza27, pritom.dash, p_d_2 are fine (lower-cased, @ dropped)', ['pritom', 'tyza27', 'pritom.dash', 'p_d_2'].every((h) => cleanHandle(h).ok) && cleanHandle('@Pritom').handle === 'pritom');
  ok('length 1–20', cleanHandle('').code === 'handle_length' && cleanHandle('a'.repeat(21)).code === 'handle_length' && cleanHandle('p').ok && cleanHandle('ab').ok && cleanHandle('a'.repeat(20)).ok);
  ok('only a-z 0-9 . _ ; no dot at the ends or twice; underscores anywhere', ['pri tom', 'প্রীতম', 'pri-tom', '.pritom', 'pritom.', 'pri..tom'].every((h) => cleanHandle(h).code === 'handle_chars') && ['pritom_', '_pritom', 'pri__tom', 'pri._tom'].every((h) => cleanHandle(h).ok));
  ok('paths the subdomain serves itself are reserved', ['og', 'js', 'robots.txt', 'favicon.ico', 'manifest.webmanifest', 'm'].every((h) => cleanHandle(h).code === 'handle_reserved'));
  ok('bad words blocked (also split at dots / underscores)', cleanHandle('fuck').code === 'handle_language' && cleanHandle('big.fuck').code === 'handle_language' && cleanHandle('sex_chat').ok === false);
  ok('site / admin names reserved', ['admin', 'admin1', 'stranger', 'parafree', 'support', 'assets', 'icons', 'official.me'].every((h) => cleanHandle(h).code === 'handle_reserved'));
  ok('no phone numbers in a link', cleanHandle('01712345678').ok === false && cleanHandle('me01712345678').ok === false);
  ok('shape check for routes', handleShape('pritom') && handleShape('k7x2p9') && !handleShape('Pritom') && !handleShape('a<b>') && handleShape('ab') && handleShape('p') && !handleShape(''));
  ok('no time limit', handleNextAt(Date.now(), Date.now()) === 0);
  const ideas = handleIdeas('Pritom', 0);
  ok('suggestions: one plain word (a-z 0-9, ≤ 12), versions of the name + cute names', ideas.length >= 8 && ideas.every((x) => /^[a-z0-9]{2,12}$/.test(x)) && ideas.some((x) => x.includes('pritom')) && ideas.some((x) => !x.includes('pritom')), ideas);
  ok('"show more" gives another set', handleIdeas('Pritom', 1).slice(0, 4).join() !== ideas.slice(0, 4).join());

  console.log('Store: choose a link name');
  const S = openStore(':memory:');
  const a = S.mask('deviceaaaaaaaaaaaaaaaaaaaaaaaaaa'), b = S.mask('devicebbbbbbbbbbbbbbbbbbbbbbbbbb');
  ok('everyone starts with their short code as the handle', a.handle === a.code && /^[a-hjkmnp-z2-9]{6}$/.test(a.code));
  ok('the code finds the Mask', S.maskByHandle(a.code) && S.maskByHandle(a.code).id === a.id);
  let r = S.setHandle('deviceaaaaaaaaaaaaaaaaaaaaaaaaaa', 'Pritom', [], true);
  ok('check: available (nothing saved yet)', r.ok && r.available && r.handle === 'pritom' && !S.maskByHandle('pritom'), r);
  r = S.setHandle('deviceaaaaaaaaaaaaaaaaaaaaaaaaaa', 'pritom');
  ok('save: the handle is the link now, the code still works', r.ok && r.mask.handle === 'pritom' && S.maskByHandle('pritom').code === a.code && S.maskByHandle(a.code).handle === 'pritom', r);
  ok('the public card carries the handle', S.maskByCode(a.code).handle === 'pritom' && S.maskPublic(a.name, a.num).handle === 'pritom');
  r = S.setHandle('devicebbbbbbbbbbbbbbbbbbbbbbbbbb', 'pritom', [], true);
  ok('unique: taken for someone else', !r.ok && r.error === 'handle_taken');
  r = S.setHandle('devicebbbbbbbbbbbbbbbbbbbbbbbbbb', a.code, [], true);
  ok('unique against every short code too', !r.ok && r.error === 'handle_taken');
  ok('taken → 4 free one-word suggestions', r.suggestions.length === 4 && r.suggestions.every((x) => /^[a-z0-9]{1,12}$/.test(x) && !S.maskByHandle(x)), r);
  r = S.setHandle('devicebbbbbbbbbbbbbbbbbbbbbbbbbb', '', [], true);
  ok('empty → suggestions too', !r.ok && r.error === 'handle_empty' && r.suggestions.length === 4);
  for (const n of ['pritom2', 'pritom3', 'pritom4']) { r = S.setHandle('deviceaaaaaaaaaaaaaaaaaaaaaaaaaa', n); if (!r.ok) break; }
  ok('rename 3 times in a row: no limit', r.ok && r.mask.handle === 'pritom4' && r.old === 'pritom3', r);
  ok('the old names stop working at once', !S.maskByHandle('pritom') && !S.maskByHandle('pritom2') && !S.maskByHandle('pritom3') && S.maskByHandle('pritom4').code === a.code);
  ok('the code still finds them (→ the current name)', S.maskByHandle(a.code).handle === 'pritom4');
  r = S.setHandle('devicebbbbbbbbbbbbbbbbbbbbbbbbbb', 'pritom');
  ok('an old name is free for anyone', r.ok && r.mask.handle === 'pritom');
  r = S.setHandle('devicebbbbbbbbbbbbbbbbbbbbbbbbbb', 'bad word fuck');
  ok('bad input refused with a reason', !r.ok && r.error === 'handle_chars');
  r = S.setHandle('devicebbbbbbbbbbbbbbbbbbbbbbbbbb', 'friend.b');
  ok('and changes again right away', r.ok && r.mask.handle === 'friend.b' && r.mask.handleNext === 0);
  S.count('own_link_sent'); S.count('own_link_sent'); S.count('own_link_link');
  const c = S.counters();
  ok('"own link made from someone else\'s link" is counted (numbers only)', c.find((x) => x.k === 'own_link_sent').n === 2 && c.find((x) => x.k === 'own_link_link').n === 1);

  console.log('Link visitors: 5 new chat requests an hour');
  const log = [], t0 = 1e12;
  const first5 = [1, 2, 3, 4, 5].map((i) => knockHourOk(log, 'k' + i, t0 + i));
  ok('5 allowed, the 6th refused', KNOCK.perHour === 5 && first5.every(Boolean) && !knockHourOk(log, 'k6', t0 + 10));
  ok('a reconnect (same request) is never refused', knockHourOk(log, 'k3', t0 + 20));
  ok('an hour later: allowed again', knockHourOk(log, 'k7', t0 + 3600001 + 5));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('  ❌ FAIL: crashed — ' + e.message); process.exit(1); });
