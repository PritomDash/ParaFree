// Games G4–G6 on the shared engine (stranger-core/games.js): চোর পুলিশ, কে স্পাই?, লুডু, কল ব্রিজ.
// Server-authoritative like কী আঁকলাম: chits, words, cards and dice live here; view(g, pub) gives each person only
// what they may see. Pure JS (no I/O). Real people only (no bots), points only (no money, no trading).

const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const byPub = (g, pub) => g.players.find((p) => p.pub === pub);
const nickOf = (g, pub) => (byPub(g, pub) || {}).nick || '';
const gone = (g, p, now, grace) => !p || (p.away && now - p.away > grace);
export const MORE = { graceMs: 30000 };

// ══════════ 🚨 চোর পুলিশ (chits): রাজা 1000 · মন্ত্রী 800 · পুলিশ 500 · চোর 0 (· প্রজা 300 for players 5–8) ══════════
// Each round everyone draws a chit. রাজা and পুলিশ show themselves; the police has 30 s to catch the thief among the
// rest. Caught: police 500, thief 0. Wrong / no answer: police 0, thief 500. 5 rounds; most points wins.
export const CHOR = { rounds: 5, chitsMs: 4000, guessMs: 30000, revealMs: 6000, value: { king: 1000, minister: 800, police: 500, thief: 0, praja: 300 } };
export const chor = {
  begin(g, now, ctx) { g.round = 0; g.rounds = CHOR.rounds; this.deal(g, now, ctx); },
  deal(g, now, ctx) {
    g.round++;
    if (g.round > g.rounds) return ctx.finish(g, now);
    const roles = ['king', 'minister', 'police', 'thief'];
    while (roles.length < g.players.length) roles.push('praja');
    shuffle(roles, ctx.rnd);
    g.roles = {}; g.players.forEach((p, i) => { g.roles[p.pub] = roles[i]; });
    g.accused = null; g.caught = null; g.gain = null;
    g.phase = 'chits'; g.deadline = now + CHOR.chitsMs;
    ctx.sys('chor_round', { round: g.round, of: g.rounds });
    ctx.changed();
  },
  who(g, role) { return Object.keys(g.roles || {}).find((k) => g.roles[k] === role); },
  settle(g, now, ctx, accused) {
    const police = this.who(g, 'police'), thief = this.who(g, 'thief');
    g.accused = accused || null; g.caught = !!accused && accused === thief;
    g.gain = {};
    for (const p of g.players) {
      const r = g.roles[p.pub]; let v = CHOR.value[r] || 0;
      if (r === 'police') v = g.caught ? CHOR.value.police : 0;
      if (r === 'thief') v = g.caught ? 0 : CHOR.value.police;
      g.gain[p.pub] = v; p.pts = (p.pts || 0) + Math.round(v / 10);   // (shown as 100 / 80 / 50 / 30 points)
    }
    ctx.sys(g.caught ? 'chor_caught' : 'chor_escaped', { police: nickOf(g, police), thief: nickOf(g, thief) });
    g.phase = 'reveal'; g.deadline = now + CHOR.revealMs;
    ctx.changed();
  },
  act(g, who, m, now, ctx) {
    if (m.a !== 'accuse' || g.phase !== 'guess' || g.roles[who.pub] !== 'police') return;
    const t = String(m.v || '');
    if (!g.roles[t] || ['king', 'police'].includes(g.roles[t])) return;
    this.settle(g, now, ctx, t);
  },
  tick(g, now, ctx) {
    if (g.phase === 'chits' && now >= g.deadline) {
      g.phase = 'guess'; g.deadline = now + CHOR.guessMs;
      ctx.sys('chor_police', { nick: nickOf(g, this.who(g, 'police')) });
      return ctx.changed();
    }
    if (g.phase === 'guess') {
      const pol = byPub(g, this.who(g, 'police'));
      if (now >= g.deadline || gone(g, pol, now, MORE.graceMs)) return this.settle(g, now, ctx, null);
    }
    if (g.phase === 'reveal' && now >= g.deadline) return this.deal(g, now, ctx);
  },
  removed(g, pub, now, ctx) {
    if (g.players.length < 4) return ctx.finish(g, now, 'forfeit');
    if (g.roles && g.roles[pub] && g.phase !== 'reveal') { g.round--; this.deal(g, now, ctx); }   // that round is drawn again without them
  },
  view(g, pub) {
    const v = { round: g.round, rounds: g.rounds, turn: g.round, turns: g.rounds, king: this.who(g, 'king'), police: this.who(g, 'police') };
    if (g.roles && g.roles[pub]) v.my = g.roles[pub];
    if (g.phase === 'guess' && g.roles[pub] === 'police') v.suspects = g.players.filter((p) => !['king', 'police'].includes(g.roles[p.pub])).map((p) => p.pub);
    if (g.phase === 'reveal' || g.phase === 'end') { v.roles = g.roles; v.accused = g.accused; v.caught = g.caught; v.gain = g.gain; }
    return v;
  },
};

// ══════════ 🕵️ কে স্পাই? — everyone gets the same word, the spy a similar one; one clue each, then a vote ══════════
export const SPY = { rounds: 3, wordMs: 6000, clueMs: 25000, voteMs: 30000, revealMs: 7000, clueMax: 30 };
export const SPY_PAIRS = [
  ['আম', 'লিচু'], ['চা', 'কফি'], ['বিড়াল', 'কুকুর'], ['ট্রেন', 'বাস'], ['ইলিশ', 'রুই'], ['বিরিয়ানি', 'খিচুড়ি'], ['ফুটবল', 'ক্রিকেট'],
  ['সমুদ্র', 'নদী'], ['চাঁদ', 'সূর্য'], ['বৃষ্টি', 'কুয়াশা'], ['স্কুল', 'কলেজ'], ['ডাক্তার', 'নার্স'], ['মোবাইল', 'ল্যাপটপ'], ['ফুচকা', 'চটপটি'],
  ['রিকশা', 'সিএনজি'], ['ঈদ', 'পূজা'], ['শীত', 'গরম'], ['গিটার', 'বাঁশি'], ['সিনেমা', 'নাটক'], ['বই', 'খাতা'], ['জুতা', 'স্যান্ডেল'],
  ['আইসক্রিম', 'মিষ্টি'], ['পাহাড়', 'জঙ্গল'], ['কলম', 'পেন্সিল'], ['ফেসবুক', 'ইউটিউব'], ['বাঘ', 'সিংহ'], ['হাঁস', 'মুরগি'], ['কাঁঠাল', 'আনারস'],
  ['লুঙ্গি', 'পাঞ্জাবি'], ['শাড়ি', 'সালোয়ার'], ['বিমান', 'হেলিকপ্টার'], ['নৌকা', 'জাহাজ'], ['দুধ', 'দই'], ['ভাত', 'রুটি'], ['ডিম', 'আলু'],
  ['ঘড়ি', 'ক্যালেন্ডার'], ['টিভি', 'রেডিও'], ['ফ্রিজ', 'এসি'], ['মশা', 'মাছি'], ['প্রজাপতি', 'মৌমাছি'], ['গোলাপ', 'শাপলা'], ['বাগান', 'মাঠ'],
  ['বিয়ে', 'জন্মদিন'], ['পরীক্ষা', 'রেজাল্ট'], ['বাজার', 'মার্কেট'], ['সাইকেল', 'বাইক'], ['টুপি', 'ছাতা'], ['চিরুনি', 'টুথব্রাশ'], ['সাবান', 'শ্যাম্পু'],
  ['চকলেট', 'বিস্কুট'], ['পিঠা', 'পায়েস'], ['কোক', 'জুস'], ['হাসপাতাল', 'ফার্মেসি'], ['পুলিশ', 'আর্মি'], ['গান', 'কবিতা'], ['লাইব্রেরি', 'ক্লাসরুম'],
];
export const spy = {
  begin(g, now, ctx) { g.round = 0; g.rounds = SPY.rounds; g.usedPairs = []; this.deal(g, now, ctx); },
  deal(g, now, ctx) {
    g.round++;
    if (g.round > g.rounds) return ctx.finish(g, now);
    const free = SPY_PAIRS.map((p, i) => i).filter((i) => !g.usedPairs.includes(i));
    const pi = free[Math.floor(ctx.rnd() * free.length)] ?? 0; g.usedPairs.push(pi);
    const flip = ctx.rnd() < 0.5, pair = SPY_PAIRS[pi];
    g.word = flip ? pair[1] : pair[0]; g.spyWord = flip ? pair[0] : pair[1];
    g.spy = g.players[Math.floor(ctx.rnd() * g.players.length)].pub;
    g.order = shuffle(g.players.map((p) => p.pub), ctx.rnd); g.cluer = -1; g.clues = []; g.votes = {}; g.out = null; g.caught = null;
    g.phase = 'word'; g.deadline = now + SPY.wordMs;
    ctx.sys('spy_round', { round: g.round, of: g.rounds });
    ctx.changed();
  },
  nextClue(g, now, ctx) {
    do { g.cluer++; } while (g.cluer < g.order.length && !byPub(g, g.order[g.cluer]));
    if (g.cluer >= g.order.length) { g.phase = 'vote'; g.deadline = now + SPY.voteMs; ctx.sys('spy_vote', {}); return ctx.changed(); }
    g.phase = 'clue'; g.deadline = now + SPY.clueMs; ctx.changed();
  },
  settle(g, now, ctx) {
    const tally = {};
    for (const v of Object.values(g.votes)) tally[v] = (tally[v] || 0) + 1;
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    const tie = top.length > 1 && top[0][1] === top[1][1];
    g.out = top.length && !tie ? top[0][0] : null;
    g.caught = g.out === g.spy; g.tally = tally;
    for (const p of g.players) {
      if (p.pub === g.spy) { if (!g.caught) p.pts = (p.pts || 0) + 60; }
      else if (g.caught) p.pts = (p.pts || 0) + 20 + (g.votes[p.pub] === g.spy ? 10 : 0);
    }
    ctx.sys(g.caught ? 'spy_caught' : 'spy_escaped', { nick: nickOf(g, g.spy), word: g.word, spyWord: g.spyWord });
    g.phase = 'reveal'; g.deadline = now + SPY.revealMs; ctx.changed();
  },
  act(g, who, m, now, ctx) {
    if (m.a === 'clue' && g.phase === 'clue' && g.order[g.cluer] === who.pub) {
      const mine = who.pub === g.spy ? g.spyWord : g.word;
      const text = String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, SPY.clueMax);
      if (!text) return;
      if (ctx.reveals(text, mine) || ctx.reveals(text, g.word) || ctx.reveals(text, g.spyWord)) { ctx.to(who.pub, { r: 'word', id: m.id }); return; }
      if (ctx.bad && ctx.bad(text)) { ctx.to(who.pub, { r: 'bad', id: m.id }); return; }
      g.clues.push({ pub: who.pub, text });
      return this.nextClue(g, now, ctx);
    }
    if (m.a === 'vote' && g.phase === 'vote') {
      const t = String(m.v || '');
      if (!byPub(g, t) || t === who.pub) return;
      g.votes[who.pub] = t;
      if (g.players.every((p) => g.votes[p.pub] || (p.away && now - p.away > MORE.graceMs))) return this.settle(g, now, ctx);
      return ctx.changed();
    }
  },
  tick(g, now, ctx) {
    if (g.phase === 'word' && now >= g.deadline) return this.nextClue(g, now, ctx);
    if (g.phase === 'clue') { const c = byPub(g, g.order[g.cluer]); if (now >= g.deadline || gone(g, c, now, MORE.graceMs)) { g.clues.push({ pub: g.order[g.cluer], text: '…' }); return this.nextClue(g, now, ctx); } }
    if (g.phase === 'vote' && now >= g.deadline) return this.settle(g, now, ctx);
    if (g.phase === 'reveal' && now >= g.deadline) return this.deal(g, now, ctx);
  },
  removed(g, pub, now, ctx) {
    if (g.players.length < 3) return ctx.finish(g, now, 'forfeit');
    if (pub === g.spy && !['reveal', 'end'].includes(g.phase)) { g.round--; return this.deal(g, now, ctx); }
    if (g.phase === 'clue' && g.order[g.cluer] === pub) this.nextClue(g, now, ctx);
  },
  view(g, pub) {
    const v = { round: g.round, rounds: g.rounds, turn: g.round, turns: g.rounds, clues: g.clues || [], cluer: g.order ? g.order[g.cluer] : null, voted: Object.keys(g.votes || {}) };
    if (byPub(g, pub)) v.myWord = pub === g.spy ? g.spyWord : g.word;   // (nobody is told they are the spy: that is the game)
    if (g.votes && g.votes[pub]) v.myVote = g.votes[pub];
    if (g.phase === 'reveal' || g.phase === 'end') { v.spy = g.spy; v.word = g.word; v.spyWord = g.spyWord; v.out = g.out; v.caught = g.caught; v.tally = g.tally || {}; }
    return v;
  },
};

// ══════════ 🎲 লুডু — 2–4 players, 4 tokens each, the standard board ══════════
// A token: -1 = in its yard, 0–50 = on the track (steps from its start), 51–55 = its home column, 56 = home.
// 6 to come out; 6, a capture or reaching home = another roll; safe squares: the 4 starts + 4 stars.
export const LUDO = { rollMs: 15000, moveMs: 15000, home: 56, track: 51, safe: [0, 8, 13, 21, 26, 34, 39, 47] };
export const ludoCell = (seat, pos) => (pos < 0 || pos > 50 ? -1 : (seat * 13 + pos) % 52);
export const ludo = {
  begin(g, now, ctx) {
    const seats = g.players.length === 2 ? [0, 2] : g.players.length === 3 ? [0, 1, 2] : [0, 1, 2, 3];
    g.seat = {}; g.tok = {}; g.caps = {};
    g.players.forEach((p, i) => { g.seat[p.pub] = seats[i]; g.tok[p.pub] = [-1, -1, -1, -1]; g.caps[p.pub] = 0; });
    g.order = g.players.map((p) => p.pub); g.cur = -1; g.done = [];
    g.round = 1; g.turns = 0;
    this.next(g, now, ctx, false);
  },
  legal(g, pub, d) {
    const t = g.tok[pub] || [];
    return t.map((pos, i) => (pos === -1 ? (d === 6 ? i : -1) : pos < LUDO.home && pos + d <= LUDO.home ? i : -1)).filter((i) => i >= 0);
  },
  next(g, now, ctx, again) {
    if (!again) { let k = 0; do { g.cur = (g.cur + 1) % g.order.length; k++; } while (k <= g.order.length && (!byPub(g, g.order[g.cur]) || g.done.includes(g.order[g.cur]))); }
    g.phase = 'roll'; g.dice = 0; g.moves = []; g.deadline = now + LUDO.rollMs; g.sixes = again ? g.sixes || 0 : 0;
    ctx.changed();
  },
  roll(g, now, ctx) {
    const pub = g.order[g.cur], d = 1 + Math.floor(ctx.rnd() * 6);
    g.dice = d; g.lastRoll = { pub, d }; g.sixes = d === 6 ? (g.sixes || 0) + 1 : 0;
    if (g.sixes >= 3) { g.sixes = 0; ctx.sys('ludo_three6', { nick: nickOf(g, pub) }); return this.next(g, now, ctx, false); }   // three sixes in a row: the turn passes
    g.moves = this.legal(g, pub, d);
    if (!g.moves.length) { g.phase = 'pass'; g.deadline = now + 1200; return ctx.changed(); }   // nothing can move: the turn passes after a moment
    g.phase = 'move'; g.deadline = now + LUDO.moveMs;
    ctx.changed();
  },
  move(g, now, ctx, i) {
    const pub = g.order[g.cur], d = g.dice, t = g.tok[pub];
    if (!g.moves.includes(i)) return;
    const from = t[i]; t[i] = from === -1 ? 0 : from + d;
    let extra = d === 6, cap = null;
    const cell = ludoCell(g.seat[pub], t[i]);
    if (cell >= 0 && !LUDO.safe.includes(cell)) {
      for (const o of g.order) {
        if (o === pub) continue;
        g.tok[o].forEach((pos, k) => { if (ludoCell(g.seat[o], pos) === cell) { g.tok[o][k] = -1; cap = o; } });
      }
    }
    if (cap) { extra = true; g.caps[pub]++; const me = byPub(g, pub); if (me) me.pts = (me.pts || 0) + 10; ctx.sys('ludo_cut', { nick: nickOf(g, pub), them: nickOf(g, cap) }); }
    if (t[i] === LUDO.home) { extra = true; const me = byPub(g, pub); if (me) me.pts = (me.pts || 0) + 25; }
    g.lastMove = { pub, i, from, to: t[i], cap };
    if (t.every((p) => p === LUDO.home)) {
      g.done.push(pub); const me = byPub(g, pub);
      if (me) me.pts = (me.pts || 0) + [100, 50, 25][g.done.length - 1] || 0;
      ctx.sys('ludo_home', { nick: nickOf(g, pub), place: g.done.length });
      const left = g.order.filter((o) => byPub(g, o) && !g.done.includes(o));
      if (left.length <= 1) return ctx.finish(g, now);
      return this.next(g, now, ctx, false);
    }
    this.next(g, now, ctx, extra);
  },
  act(g, who, m, now, ctx) {
    if (g.order[g.cur] !== who.pub) return;
    if (m.a === 'roll' && g.phase === 'roll') return this.roll(g, now, ctx);
    if (m.a === 'move' && g.phase === 'move') return this.move(g, now, ctx, Number(m.i));
  },
  tick(g, now, ctx) {
    const pub = g.order[g.cur], p = byPub(g, pub);
    if (!p) return this.next(g, now, ctx, false);
    if (g.phase === 'pass' && now >= g.deadline) return this.next(g, now, ctx, false);
    if (g.phase === 'roll' && now >= g.deadline) return this.roll(g, now, ctx);   // no answer: the dice roll by themselves
    if (g.phase === 'move' && now >= g.deadline) return this.move(g, now, ctx, g.moves[0]);
  },
  removed(g, pub, now, ctx) {
    if (g.tok) delete g.tok[pub];
    const i = g.order.indexOf(pub); if (i < 0) return;
    const wasCur = i === g.cur;
    g.order.splice(i, 1); if (i < g.cur || wasCur) g.cur--;
    const left = g.order.filter((o) => byPub(g, o) && !g.done.includes(o));
    if (left.length <= 1) return ctx.finish(g, now, 'forfeit');
    if (wasCur) this.next(g, now, ctx, false);
  },
  view(g) { return { seat: g.seat, tok: g.tok, cur: g.order ? g.order[g.cur] : null, dice: g.dice, moves: g.moves || [], last: g.lastMove || null, roll: g.lastRoll || null, done: g.done || [] }; },
};

// ══════════ 🃏 কল ব্রিজ — 4 players, 13 cards each, spades are trump; bid, then win at least that many tricks ══════════
// Follow the suit led if you can; if you can't, you must play a spade if you have one. Made it: +bid (+0.1 per extra
// trick); missed: −bid. 3 rounds; the highest total wins.
export const CB = { rounds: 3, bidMs: 20000, playMs: 20000, trickMs: 1600, revealMs: 5000 };
const SUITS = ['S', 'H', 'D', 'C'];
export const cbRank = (c) => '23456789TJQKA'.indexOf(c[0]);
export const cbLegal = (hand, trick) => {
  if (!trick.length) return hand.slice();
  const led = trick[0].c[1], follow = hand.filter((c) => c[1] === led);
  if (follow.length) return follow;
  const spades = hand.filter((c) => c[1] === 'S');
  return spades.length ? spades : hand.slice();
};
export const cbWinner = (trick) => {
  const led = trick[0].c[1], sp = trick.filter((t) => t.c[1] === 'S');
  const pool = sp.length ? sp : trick.filter((t) => t.c[1] === led);
  return pool.reduce((a, b) => (cbRank(b.c) > cbRank(a.c) ? b : a)).pub;
};
export const callbreak = {
  begin(g, now, ctx) { g.round = 0; g.rounds = CB.rounds; g.total = {}; g.order = g.players.map((p) => p.pub); g.dealer = -1; for (const p of g.players) g.total[p.pub] = 0; this.deal(g, now, ctx); },
  deal(g, now, ctx) {
    g.round++;
    if (g.round > g.rounds) return ctx.finish(g, now);
    const deck = []; for (const s of SUITS) for (const r of '23456789TJQKA') deck.push(r + s);
    shuffle(deck, ctx.rnd);
    g.hands = {}; g.order.forEach((pub, i) => { g.hands[pub] = deck.slice(i * 13, i * 13 + 13).sort((a, b) => SUITS.indexOf(a[1]) - SUITS.indexOf(b[1]) || cbRank(b) - cbRank(a)); });
    g.dealer = (g.dealer + 1) % g.order.length;
    g.bids = {}; g.won = {}; for (const pub of g.order) g.won[pub] = 0;
    g.cur = (g.dealer + 1) % g.order.length; g.trick = []; g.lastTrick = null; g.tricks = 0;
    g.phase = 'bid'; g.deadline = now + CB.bidMs;
    ctx.sys('cb_round', { round: g.round, of: g.rounds });
    ctx.changed();
  },
  bid(g, now, ctx, pub, n) {
    g.bids[pub] = Math.max(1, Math.min(8, n | 0 || 1));
    g.cur = (g.cur + 1) % g.order.length;
    if (Object.keys(g.bids).length >= g.order.length) { g.phase = 'play'; g.cur = (g.dealer + 1) % g.order.length; g.deadline = now + CB.playMs; }
    else g.deadline = now + CB.bidMs;
    ctx.changed();
  },
  play(g, now, ctx, pub, card) {
    const hand = g.hands[pub];
    if (!cbLegal(hand, g.trick).includes(card)) return;
    hand.splice(hand.indexOf(card), 1);
    g.trick.push({ pub, c: card });
    if (g.trick.length < g.order.length) { g.cur = (g.cur + 1) % g.order.length; g.deadline = now + CB.playMs; return ctx.changed(); }
    const w = cbWinner(g.trick); g.won[w]++; g.tricks++;
    g.lastTrick = { cards: g.trick, win: w }; g.phase = 'trick'; g.deadline = now + CB.trickMs; g.cur = g.order.indexOf(w);
    ctx.changed();
  },
  score(g, now, ctx) {
    g.roundScore = {};
    for (const p of g.players) {
      const b = g.bids[p.pub] || 1, w = g.won[p.pub] || 0;
      const s = w >= b ? b + (w - b) / 10 : -b;
      g.roundScore[p.pub] = Math.round(s * 10) / 10; g.total[p.pub] = Math.round(((g.total[p.pub] || 0) + s) * 10) / 10;
      p.pts = Math.round(g.total[p.pub] * 10);   // (a total of 7.2 shows as 72 points)
    }
    g.phase = 'reveal'; g.deadline = now + CB.revealMs; ctx.changed();
  },
  act(g, who, m, now, ctx) {
    if (g.order[g.cur] !== who.pub) return;
    if (m.a === 'bid' && g.phase === 'bid' && g.bids[who.pub] === undefined) return this.bid(g, now, ctx, who.pub, Number(m.v));
    if (m.a === 'play' && g.phase === 'play') return this.play(g, now, ctx, who.pub, String(m.v || ''));
  },
  tick(g, now, ctx) {
    const pub = g.order[g.cur];
    if (g.phase === 'bid' && now >= g.deadline) return this.bid(g, now, ctx, pub, 2);   // no answer: a bid of 2
    if (g.phase === 'play' && now >= g.deadline) return this.play(g, now, ctx, pub, cbLegal(g.hands[pub], g.trick)[0]);   // no answer: the first card that may be played
    if (g.phase === 'trick' && now >= g.deadline) {
      g.trick = [];
      if (g.tricks >= 13) return this.score(g, now, ctx);
      g.phase = 'play'; g.deadline = now + CB.playMs; return ctx.changed();
    }
    if (g.phase === 'reveal' && now >= g.deadline) return this.deal(g, now, ctx);
  },
  removed(g, pub, now, ctx) { ctx.finish(g, now, 'forfeit'); },   // 4 exactly: someone leaving ends the game
  view(g, pub) {
    const v = { round: g.round, rounds: g.rounds, turn: g.round, turns: g.rounds, order: g.order, cur: g.order ? g.order[g.cur] : null, bids: g.bids || {}, won: g.won || {}, total: g.total || {},
      trick: g.trick || [], lastTrick: g.lastTrick || null, counts: {} };
    for (const p of g.order || []) v.counts[p] = (g.hands && g.hands[p] || []).length;
    if (g.hands && g.hands[pub]) { v.hand = g.hands[pub]; if (g.phase === 'play' && g.order[g.cur] === pub) v.legal = cbLegal(g.hands[pub], g.trick); }
    if (g.phase === 'reveal' || g.phase === 'end') v.roundScore = g.roundScore || {};
    return v;
  },
};
