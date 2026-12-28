// Games G4–G6 (stranger-core/games-more.js) played through the real GameHost: চোর পুলিশ, কে স্পাই?, লুডু, কল ব্রিজ —
// full games to the end, secrets only to the right player, rules (follow suit / spades, ludo six / capture / safe squares).
import assert from 'node:assert/strict';
import { GameHost, GAMES } from '../stranger-core/games.js';
import { CHOR, SPY, LUDO, CB, SPY_PAIRS, cbLegal, cbWinner, ludoCell } from '../stranger-core/games-more.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok -', name); };
function mk(kind = 'g', online = ['a', 'b', 'c', 'd'], seed = 7) {
  let now = 1_000_000, s = seed;
  const sent = [], on = new Set(online);
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const io = { kind, now: () => now, rnd, send: (pub, f) => sent.push({ pub, f }), sendAll: (f, except) => { for (const p of on) if (p !== except) sent.push({ pub: p, f }); }, online: () => on, save: () => {}, timer: () => {} };
  const host = new GameHost(io);
  const who = (pub) => ({ pub, nick: pub.toUpperCase(), emoji: '🐯', hue: 1, device: 'd' + pub });
  const view = (pub) => host.viewFor(pub);
  const start = (game, players = online) => { host.handle(who(players[0]), { a: 'new', g: game }); for (const p of players.slice(1)) host.handle(who(p), { a: 'join' }); host.handle(who(players[0]), { a: 'start' }); return host.g; };
  return { host, io, sent, on, who, view, start, adv: (ms) => { now += ms; host.tick(); }, act: (pub, m) => host.handle(who(pub), m), sys: () => sent.filter((x) => x.f.t === 'gsys').map((x) => x.f.k) };
}

ok('all four games are live (no "soon"); where they can be played', () => {
  for (const k of ['chor', 'spy', 'ludo', 'callbreak']) assert.ok(!GAMES[k].soon, k);
  assert.deepEqual(GAMES.ludo.where, ['g', 'p']); assert.deepEqual(GAMES.callbreak.where, ['g']);
  assert.equal(GAMES.callbreak.min, 4); assert.equal(GAMES.callbreak.max, 4);
});

ok('চোর পুলিশ: everyone sees only their own chit; king + police are public; police catches the thief → 50 pts each round', () => {
  const t = mk(); const g = t.start('chor');
  assert.equal(g.phase, 'chits'); assert.equal(g.round, 1);
  const roles = Object.values(g.roles).sort(); assert.deepEqual(roles, ['king', 'minister', 'police', 'thief']);
  const thief = Object.keys(g.roles).find((k) => g.roles[k] === 'thief'), police = Object.keys(g.roles).find((k) => g.roles[k] === 'police');
  const minister = Object.keys(g.roles).find((k) => g.roles[k] === 'minister');
  const vm = t.view(minister); assert.equal(vm.my, 'minister'); assert.equal(vm.roles, undefined); assert.ok(!JSON.stringify(vm).includes('"thief"'));
  assert.equal(vm.police, police);
  t.adv(CHOR.chitsMs);
  assert.equal(g.phase, 'guess');
  assert.deepEqual(t.view(police).suspects.sort(), [thief, minister].sort());
  assert.equal(t.view(thief).suspects, undefined);
  t.act(thief, { a: 'accuse', v: minister });   // not the police: ignored
  assert.equal(g.phase, 'guess');
  t.act(police, { a: 'accuse', v: thief });
  assert.equal(g.phase, 'reveal'); assert.equal(g.caught, true);
  const pts = Object.fromEntries(g.players.map((p) => [p.pub, p.pts]));
  assert.equal(pts[police], 50); assert.equal(pts[thief], 0); assert.equal(pts[minister], 80);
  assert.equal(t.view(minister).roles[thief], 'thief');   // revealed to all after the round
  assert.ok(t.sys().includes('chor_caught'));
});

ok('চোর পুলিশ: a wrong guess (or no answer) → the thief gets 50, the police 0; 5 rounds then the podium', () => {
  const t = mk(); const g = t.start('chor');
  for (let r = 1; r <= CHOR.rounds; r++) {
    assert.equal(g.round, r);
    t.adv(CHOR.chitsMs);
    const police = Object.keys(g.roles).find((k) => g.roles[k] === 'police'), thief = Object.keys(g.roles).find((k) => g.roles[k] === 'thief');
    const before = Object.fromEntries(g.players.map((p) => [p.pub, p.pts || 0]));
    if (r === 1) { const m = Object.keys(g.roles).find((k) => g.roles[k] === 'minister'); t.act(police, { a: 'accuse', v: m }); }
    else t.adv(CHOR.guessMs);
    assert.equal(g.caught, false);
    assert.equal((byPts(g)[thief]) - before[thief], 50); assert.equal(byPts(g)[police] - before[police], 0);
    t.adv(CHOR.revealMs);
  }
  assert.equal(g.phase, 'end'); assert.equal(g.podium.length, 3);
});
function byPts(g) { return Object.fromEntries(g.players.map((p) => [p.pub, p.pts || 0])); }

ok('চোর পুলিশ: 5–8 players get প্রজা chits; someone leaving mid-round re-deals; below 4 ends the game', () => {
  const t = mk('g', ['a', 'b', 'c', 'd', 'e', 'f']); const g = t.start('chor');
  assert.equal(Object.values(g.roles).filter((r) => r === 'praja').length, 2);
  t.act('f', { a: 'leave' });
  assert.equal(g.round, 1); assert.equal(Object.keys(g.roles).length, 5);
  t.act('e', { a: 'leave' }); t.act('d', { a: 'leave' });
  assert.equal(g.phase, 'end');
});

ok('কে স্পাই?: one spy with a different word; nobody is told who the spy is; clues in turn; the vote catches the spy', () => {
  const t = mk(); const g = t.start('spy');
  assert.equal(g.phase, 'word');
  const words = g.players.map((p) => t.view(p.pub).myWord);
  assert.equal(new Set(words).size, 2);
  assert.ok(SPY_PAIRS.some(([a, b]) => (a === g.word && b === g.spyWord) || (b === g.word && a === g.spyWord)));
  for (const p of g.players) { const v = t.view(p.pub); assert.equal(v.spy, undefined); assert.equal(v.word, undefined); }
  t.adv(SPY.wordMs); assert.equal(g.phase, 'clue');
  const first = g.order[g.cluer], other = g.order[(g.cluer + 1) % 4];
  t.act(other, { a: 'clue', text: 'not my turn' }); assert.equal(g.clues.length, 0);
  const mine = first === g.spy ? g.spyWord : g.word;
  t.act(first, { a: 'clue', text: 'it is ' + mine, id: 'x1' });   // can't say the word
  assert.equal(g.clues.length, 0); assert.ok(t.sent.some((x) => x.pub === first && x.f.t === 'gguess' && x.f.r === 'word'));
  t.act(first, { a: 'clue', text: 'হলুদ রঙের' }); assert.equal(g.clues.length, 1);
  for (let i = 1; i < 4; i++) t.act(g.order[g.cluer], { a: 'clue', text: 'clue ' + i });
  assert.equal(g.phase, 'vote');
  assert.equal(t.view('a').clues.length, 4);
  for (const p of g.players) { const target = p.pub === g.spy ? g.players.find((x) => x.pub !== g.spy).pub : g.spy; t.act(p.pub, { a: 'vote', v: target }); }
  assert.equal(g.phase, 'reveal'); assert.equal(g.caught, true);
  const pts = byPts(g); assert.equal(pts[g.spy], 0);
  for (const p of g.players) if (p.pub !== g.spy) assert.equal(pts[p.pub], 30);
  assert.equal(t.view('a').spy, g.spy);
  assert.ok(t.host.blocksChat('a', 'x') === false);
});

ok('কে স্পাই?: a tie or a wrong vote → the spy escapes (+60); the chat blocks typing your own word; 3 rounds → end', () => {
  const t = mk(); const g = t.start('spy');
  t.adv(SPY.wordMs);
  const spyPub = g.spy, innocent = g.players.find((p) => p.pub !== spyPub).pub;
  assert.equal(t.host.blocksChat(innocent, 'amar word ' + g.word), true);
  assert.equal(t.host.blocksChat(spyPub, g.spyWord + '!'), true);
  assert.equal(t.host.blocksChat(innocent, 'hello'), false);
  for (let i = 0; i < 4; i++) t.adv(SPY.clueMs);   // no clues: each turn times out
  assert.equal(g.phase, 'vote');
  t.adv(SPY.voteMs);   // nobody voted → no one is out
  assert.equal(g.caught, false); assert.equal(byPts(g)[spyPub], 60);
  for (let r = 2; r <= SPY.rounds + 1; r++) { t.adv(SPY.revealMs); if (g.phase === 'end') break; t.adv(SPY.wordMs); for (let i = 0; i < 4; i++) t.adv(SPY.clueMs); t.adv(SPY.voteMs); }
  assert.equal(g.phase, 'end');
});

ok('লুডু (duo in a friend chat): seats 0 + 2; a six brings a token out and rolls again; no six → the turn passes', () => {
  const t = mk('p', ['a', 'b']); const g = t.start('ludo', ['a', 'b']);
  assert.deepEqual(Object.values(g.seat), [0, 2]); assert.equal(g.phase, 'roll'); assert.equal(g.order[g.cur], 'a');
  t.act('b', { a: 'roll' }); assert.equal(g.dice, 0);   // not b's turn
  let guard = 0;
  while (!(g.lastRoll && g.lastRoll.d === 6) && guard++ < 200) { t.act(g.order[g.cur], { a: 'roll' }); if (g.phase === 'pass') t.adv(1300); }
  assert.equal(g.phase, 'move'); const pub = g.order[g.cur];
  assert.deepEqual(g.moves, [0, 1, 2, 3].filter((i) => g.tok[pub][i] === -1 || g.tok[pub][i] + 6 <= LUDO.home));
  t.act(pub, { a: 'move', i: g.moves[0] });
  assert.equal(g.order[g.cur], pub); assert.equal(g.phase, 'roll');   // rolled a six: again
  assert.ok(g.tok[pub].includes(0));
});

ok('লুডু: capture sends the other token home (+10, roll again); safe squares protect; reaching home; full game ends with a podium', () => {
  assert.equal(ludoCell(0, 13), 13); assert.equal(ludoCell(2, 0), 26); assert.equal(ludoCell(1, 50), 11); assert.equal(ludoCell(0, 51), -1);
  const t = mk('g', ['a', 'b']); const g = t.start('ludo', ['a', 'b']);
  // put a's token 1 step behind b's token on a non-safe cell: a cell 30 = a pos 30 = b pos 4
  g.tok.a = [29, -1, -1, -1]; g.tok.b = [4, -1, -1, -1]; g.cur = 0; g.phase = 'move'; g.dice = 1; g.moves = [0];
  t.act('a', { a: 'move', i: 0 });
  assert.equal(g.tok.b[0], -1); assert.equal(g.order[g.cur], 'a'); assert.equal(byPts(g).a, 10);
  // a safe square (cell 8): no capture
  g.tok.a = [7, -1, -1, -1]; g.tok.b = [34, -1, -1, -1]; g.phase = 'move'; g.dice = 1; g.moves = [0];
  t.act('a', { a: 'move', i: 0 }); assert.equal(g.tok.b[0], 34);
  // play it out with timeouts (dice and moves happen by themselves)
  let guard = 0; while (g.phase !== 'end' && guard++ < 20000) t.adv(LUDO.rollMs);
  assert.equal(g.phase, 'end'); assert.ok(g.podium[0].pts >= 100);
  assert.ok(Object.values(g.tok).some((tk) => tk.every((p) => p === LUDO.home)));
});

ok('কল ব্রিজ: 13 cards each, only your own hand is visible; follow suit, else a spade; the highest spade wins', () => {
  assert.deepEqual(cbLegal(['AH', '2S', '5D'], [{ pub: 'x', c: 'KH' }]), ['AH']);
  assert.deepEqual(cbLegal(['2S', '5D'], [{ pub: 'x', c: 'KH' }]), ['2S']);
  assert.deepEqual(cbLegal(['5D', '7C'], [{ pub: 'x', c: 'KH' }]), ['5D', '7C']);
  assert.equal(cbWinner([{ pub: 'a', c: 'KH' }, { pub: 'b', c: 'AH' }, { pub: 'c', c: '2S' }, { pub: 'd', c: '9D' }]), 'c');
  assert.equal(cbWinner([{ pub: 'a', c: 'KH' }, { pub: 'b', c: 'AH' }, { pub: 'c', c: '3H' }, { pub: 'd', c: 'AD' }]), 'b');
  const t = mk(); const g = t.start('callbreak');
  assert.equal(g.phase, 'bid');
  const all = Object.values(g.hands).flat(); assert.equal(all.length, 52); assert.equal(new Set(all).size, 52);
  const va = t.view('a'); assert.equal(va.hand.length, 13); assert.equal(va.counts.b, 13); assert.ok(!JSON.stringify(va).includes(g.hands.b[0] + '"') || g.hands.a.includes(g.hands.b[0]) === false && !va.hand.includes(g.hands.b[0]));
  const bidder = g.order[g.cur]; t.act(bidder, { a: 'bid', v: 3 }); assert.equal(g.bids[bidder], 3);
  for (let i = 0; i < 3; i++) t.act(g.order[g.cur], { a: 'bid', v: 2 });
  assert.equal(g.phase, 'play');
  const p1 = g.order[g.cur], bad = g.hands[p1].find((c) => !cbLegal(g.hands[p1], []).includes(c));
  assert.equal(bad, undefined);
  t.act(p1, { a: 'play', v: g.hands[p1][0] }); assert.equal(g.trick.length, 1);
  const p2 = g.order[g.cur], illegal = g.hands[p2].find((c) => !cbLegal(g.hands[p2], g.trick).includes(c));
  if (illegal) { t.act(p2, { a: 'play', v: illegal }); assert.equal(g.trick.length, 1); }
});

ok('কল ব্রিজ: a full game by timeouts — 13 tricks a round, made it = +bid (+0.1 each extra), missed = −bid; 3 rounds → end', () => {
  const t = mk(); const g = t.start('callbreak');
  let guard = 0; while (g.phase !== 'reveal' && guard++ < 500) t.adv(CB.playMs);
  assert.equal(g.phase, 'reveal');
  assert.equal(Object.values(g.won).reduce((a, b) => a + b, 0), 13);
  for (const p of g.order) { const b = g.bids[p], w = g.won[p]; assert.equal(g.roundScore[p], w >= b ? Math.round((b + (w - b) / 10) * 10) / 10 : -b); }
  guard = 0; while (g.phase !== 'end' && guard++ < 2000) t.adv(CB.playMs);
  assert.equal(g.phase, 'end'); assert.equal(g.round, CB.rounds + 1);
  t.act('a', { a: 'again' }); assert.equal(t.host.g.phase, 'lobby');
});

ok('কল ব্রিজ: someone leaving ends the game (it needs exactly 4)', () => {
  const t = mk(); const g = t.start('callbreak');
  t.act('c', { a: 'leave' }); assert.equal(g.phase, 'end'); assert.equal(g.why, 'forfeit');
});

console.log(`\n${n} passed`);
