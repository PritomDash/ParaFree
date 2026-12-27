// Games engine (G1–G3): lobby, কী আঁকলাম turns, guesses (Bangla / Banglish / English, close guesses), hints, scoring,
// secrets only to the right player, disconnect grace, forfeit, play again, word list.
import assert from 'node:assert/strict';
import { GameHost, GAME, GAMES, judgeGuess, canon, revealsWord, graphemes } from '../stranger-core/games.js';
import { DRAW_WORDS } from '../stranger-core/games-words.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok -', name); };
function mk(kind = 'g', online = ['a', 'b', 'c']) {
  let now = 1_000_000;
  const sent = [], all = [];
  const on = new Set(online);
  const io = { kind, now: () => now, rnd: () => 0.1, send: (pub, f) => sent.push({ pub, f }), sendAll: (f, except) => { all.push(f); for (const p of on) if (p !== except) sent.push({ pub: p, f }); },
    online: () => on, save: () => {}, timer: () => {} };
  const host = new GameHost(io);
  const who = (pub) => ({ pub, nick: pub.toUpperCase(), emoji: '🐯', hue: 1, device: 'd' + pub });
  return { host, io, sent, all, on, who, adv: (ms) => { now += ms; host.tick(); }, at: () => now, last: (pub, t = 'game') => [...sent].reverse().find((x) => x.pub === pub && x.f.t === t)?.f };
}

ok('word list: 400+ words, every word has a Banglish/English alias, easy/medium/hard all present, no duplicates', () => {
  assert.ok(DRAW_WORDS.length >= 400, String(DRAW_WORDS.length));
  for (const w of DRAW_WORDS) assert.ok(w.a.length >= 1, w.w);
  for (const d of ['e', 'm', 'h']) assert.ok(DRAW_WORDS.filter((w) => w.d === d).length >= 30, d);
  assert.equal(new Set(DRAW_WORDS.map((w) => w.w)).size, DRAW_WORDS.length);
});
ok('guesses: Bangla, Banglish spellings and English all count; near misses are "close"', () => {
  const w = DRAW_WORDS.find((x) => x.w === 'ফুচকা');
  for (const g of ['ফুচকা', 'fuchka', 'Phuchka', 'FUSKA', 'puchka', ' ফুচকা! ']) assert.equal(judgeGuess(g, w), 'yes', g);
  assert.equal(judgeGuess('fuchk', w), 'close');
  assert.equal(judgeGuess('ফুচক', w), 'close');
  assert.equal(judgeGuess('biriyani', w), 'no');
  const r = DRAW_WORDS.find((x) => x.w === 'রিকশা');
  for (const g of ['riksha', 'rickshaw', 'rikshaw', 'রিকশা']) assert.equal(judgeGuess(g, r), 'yes', g);
  assert.equal(canon('য়'), canon('য়'));   // composed / decomposed য়
  assert.ok(revealsWord('eta fuchka na', w));
  assert.equal(graphemes('ফুচকা').length, 3);
});
ok('lobby: one game per chat, Start now only for the starter once the minimum joined, 60 s without enough people → cancelled', () => {
  const t = mk('g', ['a', 'b', 'c']);
  t.host.handle(t.who('a'), { a: 'new', g: 'draw' });
  assert.equal(t.host.g.phase, 'lobby');
  t.host.handle(t.who('b'), { a: 'new', g: 'draw' });
  assert.equal(t.last('b', 'game_err').code, 'busy');
  t.host.handle(t.who('a'), { a: 'start' });
  assert.equal(t.host.g.phase, 'lobby', 'needs 2');
  t.host.handle(t.who('b'), { a: 'join' });
  t.host.handle(t.who('b'), { a: 'start' });
  assert.equal(t.host.g.phase, 'lobby', 'only the starter');
  t.host.handle(t.who('a'), { a: 'start' });
  assert.equal(t.host.g.phase, 'pick');
  const u = mk('g', ['a']);
  u.host.handle(u.who('a'), { a: 'new', g: 'draw' });
  u.adv(GAME.lobbyMs + 10);
  assert.equal(u.host.g.phase, 'cancelled');
  assert.ok(u.all.some((f) => f.t === 'gsys' && f.k === 'cancelled'));
});
ok('games not built yet / not for this chat are refused (no secret engines for "soon" games)', () => {
  const t = mk('p', ['a', 'b']);
  t.host.handle(t.who('a'), { a: 'new', g: 'chor' });
  assert.equal(t.last('a', 'game_err').code, 'unavailable');
  assert.ok(GAMES.draw.where.includes('p'));
});
ok('draw: only the drawer sees the 3 word options and the word; guessers see blanks; strokes go to everyone but the drawer', () => {
  const t = mk('g', ['a', 'b', 'c']);
  t.host.handle(t.who('a'), { a: 'new', g: 'draw' }); t.host.handle(t.who('b'), { a: 'join' }); t.host.handle(t.who('c'), { a: 'join' }); t.host.handle(t.who('a'), { a: 'start' });
  const d = t.host.g.drawer; assert.equal(d, 'a');
  assert.equal(t.last('a').game.options.length, 3);
  assert.equal(t.last('b').game.options, undefined);
  t.host.handle(t.who('a'), { a: 'pick', i: 1 });
  const word = t.host.g.word.w;
  assert.equal(t.last('a').game.word, word);
  assert.equal(t.last('b').game.word, undefined);
  assert.ok(!JSON.stringify(t.sent.filter((x) => x.pub !== 'a')).includes(word), 'the word never reaches a guesser');
  assert.match(t.last('b').game.hint, /_/);
  t.host.handle(t.who('a'), { a: 'stroke', s: { i: 1, c: 2, w: 0, p: [10, 10, 20, 20] } });
  assert.ok(t.last('b', 'gdraw').s); assert.equal(t.last('a', 'gdraw'), undefined);
  t.host.handle(t.who('b'), { a: 'stroke', s: { i: 2, c: 1, p: [1, 1, 2, 2] } });
  assert.equal(t.host.g.strokes.length, 1, 'only the drawer draws');
});
ok('draw: correct guess hidden from others ("X guessed it"), faster = more points, drawer +25, all guessed → reveal; hints at 50 % / 25 %', () => {
  const t = mk('g', ['a', 'b', 'c']);
  t.host.handle(t.who('a'), { a: 'new', g: 'draw' }); t.host.handle(t.who('b'), { a: 'join' }); t.host.handle(t.who('c'), { a: 'join' }); t.host.handle(t.who('a'), { a: 'start' });
  t.host.handle(t.who('a'), { a: 'pick', i: 0 });
  const w = t.host.g.word;
  t.host.handle(t.who('b'), { a: 'guess', text: w.a[0], id: 'x1' });
  const r = t.last('b', 'gguess'); assert.equal(r.r, 'yes'); assert.ok(r.pts >= 95, String(r.pts));
  assert.ok(t.all.some((f) => f.t === 'gsys' && f.k === 'draw_guessed' && f.nick === 'B' && !JSON.stringify(f).includes(w.w)));
  assert.equal(t.host.g.players.find((p) => p.pub === 'a').pts, 25);
  t.host.handle(t.who('c'), { a: 'guess', text: 'zzzz', id: 'x2' });
  assert.equal(t.last('c', 'gguess').r, 'no');
  t.adv(t.host.g.drawMs * 0.55); assert.equal(t.host.g.revealed.length, graphemes(w.w).length <= 3 ? 0 : 1);
  t.adv(t.host.g.drawMs * 0.25); assert.ok(t.host.g.revealed.length >= 1);
  t.host.handle(t.who('c'), { a: 'guess', text: w.w, id: 'x3' });
  assert.ok(t.last('c', 'gguess').pts < r.pts, 'slower guess, fewer points');
  assert.equal(t.host.g.phase, 'reveal');
});
ok('draw: a whole game = everyone draws once (groups) → end with podium, winner line, Play again with the same players', () => {
  const t = mk('g', ['a', 'b']);
  t.host.handle(t.who('a'), { a: 'new', g: 'draw' }); t.host.handle(t.who('b'), { a: 'join' }); t.host.handle(t.who('a'), { a: 'start' });
  for (let i = 0; i < 2; i++) { t.adv(GAME.pickMs + 10); t.adv(GAME.hardDrawMs + 10); t.adv(GAME.revealMs + 10); }
  assert.equal(t.host.g.phase, 'end');
  assert.equal(t.host.g.podium.length, 2);
  assert.ok(t.all.some((f) => f.t === 'gsys' && f.k === 'won'));
  t.host.handle(t.who('b'), { a: 'again' });
  assert.equal(t.host.g.phase, 'lobby'); assert.equal(t.host.g.players.length, 2); assert.equal(t.host.g.starter.pub, 'b');
});
ok('1-to-1: 2-player mode, 3 turns each, team score vs a target; nobody else can join', () => {
  const t = mk('p', ['a', 'b']);
  t.host.handle(t.who('a'), { a: 'new', g: 'draw' }); t.host.handle(t.who('b'), { a: 'join' }); t.host.handle(t.who('a'), { a: 'start' });
  assert.equal(t.host.g.order.length, 6);
  assert.equal(t.last('b').game.target, GAME.duoTarget);
  t.on.add('z'); t.host.handle(t.who('z'), { a: 'join' });
  assert.equal(t.host.g.players.length, 2);
});
ok('disconnect: the drawer away > 30 s → turn skipped; leaving = forfeit; one player left → game ends', () => {
  const t = mk('g', ['a', 'b', 'c']);
  t.host.handle(t.who('a'), { a: 'new', g: 'draw' }); t.host.handle(t.who('b'), { a: 'join' }); t.host.handle(t.who('c'), { a: 'join' }); t.host.handle(t.who('a'), { a: 'start' });
  t.host.handle(t.who('a'), { a: 'pick', i: 0 });
  t.on.delete('a'); t.adv(1000); t.adv(GAME.graceMs - 5000);
  assert.equal(t.host.g.phase, 'draw', 'still inside the grace');
  t.adv(6000);
  assert.equal(t.host.g.phase, 'reveal'); assert.equal(t.host.g.why, 'away');
  t.host.handle(t.who('b'), { a: 'leave' });
  t.host.handle(t.who('c'), { a: 'leave' });
  assert.equal(t.host.g.phase, 'end');
});
ok('drawer (and people who already guessed) cannot type the word in the chat', () => {
  const t = mk('g', ['a', 'b', 'c']);
  t.host.handle(t.who('a'), { a: 'new', g: 'draw' }); t.host.handle(t.who('b'), { a: 'join' }); t.host.handle(t.who('a'), { a: 'start' });
  t.host.handle(t.who('a'), { a: 'pick', i: 0 });
  const w = t.host.g.word;
  assert.ok(t.host.blocksChat('a', 'hint: ' + w.a[0]));
  assert.ok(!t.host.blocksChat('b', w.a[0]), 'a guesser typing a guess is fine');
  assert.ok(!t.host.blocksChat('a', 'haha'));
});
console.log(`\n${n} passed`);
