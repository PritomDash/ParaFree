// G7 game points: awards by place, Game Night ×2, anti-farming (short games, one network, same group, day cap), ranks,
// BD week/day, and the hub store's board (only the Mask shown, never a device id).
import assert from 'node:assert/strict';
import { awardsFor, applyAwards, rankOf, nextRank, bdWeek, bdDay, isGameNight, GP } from '../stranger-core/gamepoints.js';
import { openStore } from '../stranger-server/src/store.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok -', name); };
const NOON = Date.UTC(2026, 11, 28, 6, 0, 0);          // 12:00 BD, a Monday
const NIGHT = Date.UTC(2026, 11, 28, 16, 30, 0);       // 22:30 BD
const P = (pub, pts, iph) => ({ pub, nick: pub.toUpperCase() + '#1234', pts, dev: 'dev' + pub, iph: iph ?? 'net' + pub });
const game = (players, began = NOON - 5 * 60000, why = '') => ({ phase: 'end', kind: 'chor', began, why, players });

ok('awards by place: 30 / 20 / 10, everyone else 5; a win = first place', () => {
  const r = awardsFor(game([P('a', 900), P('b', 500), P('c', 300), P('d', 0)]), NOON);
  assert.deepEqual(r.awards.map((a) => [a.pub, a.pts, a.win]), [['a', 30, true], ['b', 20, false], ['c', 10, false], ['d', 5, false]]);
  assert.equal(r.night, false); assert.equal(r.day, '2026-12-28');
});
ok('Game Night (10–11 PM BD): points ×2', () => {
  assert.equal(isGameNight(NIGHT), true); assert.equal(isGameNight(NOON), false); assert.equal(isGameNight(Date.UTC(2026, 11, 28, 17, 0, 0)), false);
  const r = awardsFor(game([P('a', 9), P('b', 1)], NIGHT - 120000), NIGHT);
  assert.deepEqual(r.awards.map((a) => a.pts), [60, 40]); assert.equal(r.night, true);
});
ok('anti-farming: a game under a minute, everyone away, one person, or one network → nothing', () => {
  assert.equal(awardsFor(game([P('a', 9), P('b', 1)], NOON - 30000), NOON).awards.length, 0);
  assert.equal(awardsFor(game([P('a', 9), P('b', 1)], NOON - 300000, 'away'), NOON).awards.length, 0);
  assert.equal(awardsFor(game([P('a', 9)]), NOON).awards.length, 0);
  assert.equal(awardsFor(game([P('a', 9, 'same'), P('b', 1, 'same')]), NOON).awards.length, 0);
  assert.equal(awardsFor({ ...game([P('a', 9), P('b', 1)]), phase: 'draw' }, NOON).awards.length, 0);
});
ok('anti-farming: two people on one network share places (the second only gets 5)', () => {
  const r = awardsFor(game([P('a', 900, 'x'), P('b', 800, 'x'), P('c', 100, 'y')]), NOON);
  assert.deepEqual(r.awards.map((a) => a.pts), [30, 5, 20]);
});
ok('the store: day cap 300, same group 5 games a day, weekly reset, totals', () => {
  const rows = new Map(), day = new Map();
  const db = { get: (d) => rows.get(d), put: (r) => rows.set(r.dev, { ...r }), dayGet: (k) => day.get(k) || 0, dayAdd: (k, v) => day.set(k, (day.get(k) || 0) + v) };
  const r = awardsFor(game([P('a', 9), P('b', 1)]), NOON);
  for (let i = 0; i < 5; i++) applyAwards(r, db);
  assert.equal(rows.get('deva').total, 150); assert.equal(rows.get('deva').wins, 5);
  const sixth = applyAwards(r, db); assert.ok(sixth.every((a) => a.pts === 0 && a.capped === 'group'));
  // a different group: the day cap (300) still stops a.
  for (let i = 0; i < 10; i++) applyAwards(awardsFor(game([P('a', 9), P('x' + i, 1)]), NOON), db);
  assert.equal(rows.get('deva').total, GP.dayCap);
  const next = awardsFor(game([P('a', 9), P('b', 1)]), NOON + 7 * 86400000); applyAwards(next, db);
  assert.equal(rows.get('deva').wpts, 30); assert.equal(rows.get('deva').total, GP.dayCap + 30);
});
ok('ranks + BD week (starts Saturday) + BD day', () => {
  assert.equal(rankOf(0).id, 'new'); assert.equal(rankOf(100).id, 'player'); assert.equal(rankOf(499).id, 'player'); assert.equal(rankOf(5000).id, 'legend');
  assert.equal(nextRank(120).min, 500); assert.equal(nextRank(9999), null);
  assert.equal(bdWeek(NOON), '2026-12-26'); assert.equal(bdWeek(Date.UTC(2026, 11, 25, 18, 30)), '2026-12-26');   // Sat 00:30 BD
  assert.equal(bdDay(Date.UTC(2026, 11, 28, 19, 0)), '2026-12-29');
});
ok('hub store: points saved; the board shows Masks only (no device ids), my place + rank', () => {
  const s = openStore(':memory:');
  s.check('deva', 'neta', 'en'); s.check('devb', 'netb', 'en');
  const out = s.gamePoints(awardsFor(game([P('a', 9), P('b', 1)]), NOON));
  assert.deepEqual(out.map((a) => [a.pub, a.pts, a.total]), [['a', 30, 30], ['b', 20, 20]]);
  const b = s.gameBoard('devb', NOON);
  assert.equal(b.week.length, 2); assert.equal(b.week[0].pts, 30); assert.equal(b.week[1].me, true);
  assert.ok(!JSON.stringify(b).includes('deva'));
  assert.equal(b.me.wpts, 20); assert.equal(b.me.wplace, 2); assert.equal(b.me.rank, 'new'); assert.equal(b.me.next.min, 100);
  assert.equal(b.night, false);
});
ok('a tie shares the place: 125 / 125 → 30 / 30; the next one is third (10)', () => {
  assert.deepEqual(awardsFor(game([P('a', 125), P('b', 125)]), NOON).awards.map((a) => [a.pts, a.win]), [[30, true], [30, true]]);
  assert.deepEqual(awardsFor(game([P('a', 9), P('b', 9), P('c', 5)]), NOON).awards.map((a) => a.pts), [30, 30, 10]);
});
console.log(`\n${n} passed`);
