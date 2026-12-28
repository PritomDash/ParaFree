// Games inside a chat (G1–G3): one shared engine — lobby, turns, timers, disconnect grace, end screen — and the
// games that plug into it. Server-authoritative: the secret word / roles live here; every player is sent only
// what they may see (viewFor). Pure JS (no I/O): the worker's ChatRoomDO and the Oracle hub both host it through
// GameHost with their own send / timer adapters. Real people only (no bots), points only (no money, no trading).
import { DRAW_WORDS } from './games-words.js';
import { chor, spy, ludo, callbreak } from './games-more.js';

export const GAMES = {
  draw: { icon: '🎨', min: 2, max: 10, duoMax: 2, where: ['g', 'p'] },
  chor: { icon: '🚨', min: 4, max: 8, where: ['g'] },
  spy: { icon: '🕵️', min: 4, max: 8, where: ['g'] },
  ludo: { icon: '🎲', min: 2, max: 4, duoMax: 2, where: ['g', 'p'] },
  callbreak: { icon: '🃏', min: 4, max: 4, where: ['g'] },
};
export const GAME = { lobbyMs: 60000, graceMs: 30000, pickMs: 12000, drawMs: 60000, hardDrawMs: 80000, revealMs: 4500, duoTurnsEach: 3, duoTarget: 600, maxStrokePts: 8000, segMax: 160 };

// ── words: Bangla / Banglish / English guesses ──
const BN_FIX = [[/\u09DF/g, '\u09AF\u09BC'], [/\u09DC/g, '\u09A1\u09BC'], [/\u09DD/g, '\u09A2\u09BC'], [/[\u200b-\u200d\u2060\ufeff]/g, '']];
export function canon(s) {
  let x = String(s || '').normalize('NFC').toLowerCase();
  for (const [a, b] of BN_FIX) x = x.replace(a, b);
  x = x.normalize('NFC').replace(/[\s\p{P}\p{S}]/gu, '');
  if (/^[a-z0-9]+$/.test(x)) {   // Banglish: the many ways people spell the same sound meet in one form
    x = x.replace(/chh/g, 'c').replace(/ch/g, 'c').replace(/sh/g, 's').replace(/ph/g, 'f').replace(/bh/g, 'b').replace(/v/g, 'b')
      .replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/th/g, 't').replace(/dh/g, 'd').replace(/jh/g, 'j').replace(/z/g, 'j')
      .replace(/w/g, 'o').replace(/y/g, 'i').replace(/q/g, 'k').replace(/x/g, 'ks').replace(/ee/g, 'i').replace(/oo/g, 'u')
      .replace(/h/g, '').replace(/(.)\1+/g, '$1').replace(/^o/, 'o');
  }
  return x;
}
function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length; if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
/** 'yes' | 'close' | 'no' */
export function judgeGuess(guess, word) {
  const g = canon(guess); if (!g) return 'no';
  const forms = [word.w, ...(word.a || [])].map(canon).filter(Boolean);
  if (forms.includes(g)) return 'yes';
  for (const f of forms) {
    const d = lev(g, f), L = Math.max(f.length, 3);
    if ((L >= 4 && d <= 1) || (L >= 7 && d <= 2)) return 'close';
    if (g.length >= 3 && f.length >= 3 && (f.includes(g) || g.includes(f))) return 'close';
  }
  return 'no';
}
/** does a chat line give the word away? (the drawer, or someone who already guessed it) */
export function revealsWord(text, word) {
  const t = canon(text); if (!t || !word) return false;
  return [word.w, ...(word.a || [])].map(canon).some((f) => f.length >= 2 && t.includes(f));
}
const SEG = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('bn', { granularity: 'grapheme' }) : null;
export const graphemes = (w) => (SEG ? [...SEG.segment(w)].map((s) => s.segment) : [...w]);

// ── helpers ──
const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
const P = (p) => ({ pub: p.pub, nick: p.nick, emoji: p.emoji, hue: p.hue, pts: p.pts || 0, away: !!p.away, guessed: !!p.guessed, rank: p.rank || undefined });
const clean = (who) => ({ pub: String(who.pub), nick: String(who.nick || '').slice(0, 40), emoji: who.emoji, hue: who.hue, pts: 0, away: 0, dev: who.device || '', iph: who.iph || '' });

// ══════════ কী আঁকলাম? (draw & guess) ══════════
const draw = {
  begin(g, now, ctx) {
    g.order = g.players.map((p) => p.pub);
    if (g.mode === 'duo') g.order = [...g.order, ...g.order, ...g.order].slice(0, g.players.length * GAME.duoTurnsEach);
    g.turn = -1; g.used = []; g.strokes = [];
    this.nextTurn(g, now, ctx);
  },
  nextTurn(g, now, ctx) {
    g.strokes = []; ctx.drawReset(g);
    for (const p of g.players) { p.guessed = false; delete p.got; }
    do { g.turn++; } while (g.turn < g.order.length && !g.players.some((p) => p.pub === g.order[g.turn]));
    if (g.turn >= g.order.length) return ctx.finish(g, now);
    g.drawer = g.order[g.turn];
    const words = ctx.words(), rnd = ctx.rnd;
    const fresh = (d) => words.filter((w) => w.d === d && !g.used.includes(w.w));
    g.options = ['e', 'm', 'h'].map((d) => { const l = fresh(d); return l.length ? pick(l, rnd) : pick(words, rnd); });
    g.word = null; g.phase = 'pick'; g.deadline = now + GAME.pickMs; g.revealed = [];
    ctx.sys('draw_turn', { nick: nickOf(g, g.drawer), round: g.turn + 1, of: g.order.length });
  },
  startDrawing(g, i, now, ctx) {
    const w = g.options[Math.max(0, Math.min(2, i | 0))] || g.options[0];
    g.word = w; g.used.push(w.w); g.options = null; g.phase = 'draw';
    g.drawMs = w.d === 'h' ? GAME.hardDrawMs : GAME.drawMs;
    g.started = now; g.deadline = now + g.drawMs; g.revealed = [];
    ctx.changed();
  },
  endTurn(g, now, ctx, why) {
    g.phase = 'reveal'; g.deadline = now + GAME.revealMs; g.why = why || '';
    if (g.word) ctx.sys('draw_word', { word: g.word.w, n: g.players.filter((p) => p.guessed).length });
    ctx.changed();
  },
  act(g, who, m, now, ctx) {
    const me = g.players.find((p) => p.pub === who.pub);
    if (m.a === 'pick' && g.phase === 'pick' && who.pub === g.drawer) return this.startDrawing(g, Number(m.i), now, ctx);
    if (m.a === 'stroke' && g.phase === 'draw' && who.pub === g.drawer) return ctx.stroke(g, m.s);
    if ((m.a === 'undo' || m.a === 'clear') && g.phase === 'draw' && who.pub === g.drawer) {
      if (m.a === 'clear') g.strokes = [];
      else { const last = g.strokes.length ? g.strokes[g.strokes.length - 1].i : null; g.strokes = g.strokes.filter((s) => s.i !== last); }
      return ctx.drawReset(g, true);
    }
    if (m.a === 'guess') {
      const text = String(m.text || '').slice(0, 120);
      if (!me || g.phase !== 'draw' || who.pub === g.drawer || me.guessed) { ctx.to(who.pub, { r: 'no', id: m.id, text }); return 'no'; }
      const r = judgeGuess(text, g.word);
      if (r === 'yes') {
        const left = Math.max(0, g.deadline - now), pts = 20 + Math.round(80 * left / g.drawMs);
        me.guessed = true; me.pts += pts; me.got = pts;
        const d = g.players.find((p) => p.pub === g.drawer); if (d) d.pts += 25;
        ctx.to(who.pub, { r: 'yes', id: m.id, word: g.word.w, pts });
        ctx.sys('draw_guessed', { nick: me.nick });
        const guessers = g.players.filter((p) => p.pub !== g.drawer);
        if (guessers.every((p) => p.guessed)) this.endTurn(g, now, ctx, 'all'); else ctx.changed();
        return 'yes';
      }
      ctx.to(who.pub, { r: r === 'close' ? 'close' : 'no', id: m.id, text });
      return r === 'close' ? 'close' : 'no';
    }
  },
  tick(g, now, ctx) {
    if (g.phase === 'pick' && now >= g.deadline) return this.startDrawing(g, 0, now, ctx);
    if (g.phase === 'draw') {
      const d = g.players.find((p) => p.pub === g.drawer);
      if (!d || (d.away && now - d.away > GAME.graceMs)) return this.endTurn(g, now, ctx, 'away');
      if (now >= g.deadline) return this.endTurn(g, now, ctx, 'time');
      const frac = (g.deadline - now) / g.drawMs, n = graphemes(g.word.w).filter((c) => c.trim()).length;
      const want = (frac <= 0.25 ? 2 : frac <= 0.5 ? 1 : 0) - (n <= 3 && frac > 0.25 ? 1 : 0);
      if (g.revealed.length < Math.max(0, want)) {
        const gs = graphemes(g.word.w), idx = gs.map((c, i) => i).filter((i) => gs[i].trim() && !g.revealed.includes(i));
        if (idx.length > 1) { g.revealed.push(pick(idx, ctx.rnd)); ctx.changed(); }
      }
    }
    if (g.phase === 'pick') { const d = g.players.find((p) => p.pub === g.drawer); if (!d || (d.away && now - d.away > GAME.graceMs)) return this.endTurn(g, now, ctx, 'away'); }
    if (g.phase === 'reveal' && now >= g.deadline) return this.nextTurn(g, now, ctx);
  },
  removed(g, pub, now, ctx) { if ((g.phase === 'draw' || g.phase === 'pick') && pub === g.drawer) this.endTurn(g, now, ctx, 'left'); },
  view(g, pub) {
    const isDrawer = pub === g.drawer, me = g.players.find((p) => p.pub === pub);
    const knows = isDrawer || (me && me.guessed) || g.phase === 'reveal' || g.phase === 'end';
    const v = { drawer: g.drawer, turn: Math.min(g.turn + 1, (g.order || []).length), turns: (g.order || []).length, drawMs: g.drawMs || GAME.drawMs };
    if (g.phase === 'pick' && isDrawer) v.options = g.options.map((w) => ({ w: w.w, d: w.d }));
    if (g.word) {
      v.len = graphemes(g.word.w).filter((c) => c.trim()).length;
      v.hint = knows ? g.word.w : graphemes(g.word.w).map((c, i) => (!c.trim() ? ' ' : g.revealed.includes(i) ? c : '_')).join('\u2009');
      if (knows) v.word = g.word.w;
      v.cat = g.word.c;
    }
    if (g.mode === 'duo') { v.team = g.players.reduce((a, p) => a + (p.pts || 0), 0); v.target = GAME.duoTarget; }
    return v;
  },
};
const nickOf = (g, pub) => (g.players.find((p) => p.pub === pub) || {}).nick || '';
export const ENGINES = { draw, chor, spy, ludo, callbreak };

// ══════════ GameHost: one per chat (group "g" or 1-to-1 "p") ══════════
// io = { kind: 'g'|'p', now(), rnd(), send(pub, frameObj), sendAll(frameObj, exceptPub?), online(): Set<pub>,
//        save(state|null), timer(ms|null), words?(): list, onResult?(game) }
export class GameHost {
  constructor(io) { this.io = io; this.g = null; this.segTimes = new Map(); }
  load(state) { this.g = state || null; if (this.g && !this.g.strokes) this.g.strokes = []; this.arm(); }
  get active() { return !!this.g && !['end', 'cancelled'].includes(this.g.phase); }
  ctx() {
    const io = this.io, self = this;
    return {
      rnd: io.rnd || Math.random,
      words: () => (io.words && io.words()) || DRAW_WORDS,
      sys: (k, p = {}) => io.sendAll({ t: 'gsys', k, game: self.g && self.g.kind, ...p }),
      to: (pub, r) => io.send(pub, { t: 'gguess', ...r }),
      reveals: (text, word) => revealsWord(text, { w: word }),
      changed: () => self.push(),
      finish: (g, now, why) => self.finish(now, why),
      stroke: (g, s) => self.stroke(s),
      drawReset: (g, send) => { if (send) io.sendAll({ t: 'gdraw', reset: true, strokes: g.strokes }); },
    };
  }
  /** a frame { t:'game', a, ... } from one person in this chat */
  handle(who, m) {
    const now = this.io.now(), a = String(m.a || '');
    this.tick(now, true);
    if (a === 'state') { this.sendView(who.pub); if (this.g && this.g.kind === 'draw' && this.g.strokes.length) this.io.send(who.pub, { t: 'gdraw', reset: true, strokes: this.g.strokes }); return; }
    if (a === 'new') return this.create(who, String(m.g || ''), now, m);
    if (a === 'again') { if (this.g && ['end', 'cancelled'].includes(this.g.phase)) return this.create(who, this.g.kind, now, { again: this.g.players.map((p) => p.pub) }); return; }
    const g = this.g; if (!g) { this.io.send(who.pub, { t: 'game', game: null }); return a === 'guess' ? 'no' : undefined; }
    if (a === 'join') return this.join(who, now);
    if (a === 'start') { if (g.phase === 'lobby' && who.pub === g.starter.pub && g.players.length >= g.min) return this.begin(now); return; }
    if (a === 'leave') return this.leave(who.pub, now);
    if (g.phase === 'lobby' || g.phase === 'end' || g.phase === 'cancelled') return a === 'guess' ? 'no' : undefined;
    if (!g.players.some((p) => p.pub === who.pub)) return a === 'guess' ? 'no' : undefined;
    const r = ENGINES[g.kind].act(g, who, m, now, this.ctx());
    this.persist();
    return r;
  }
  create(who, kind, now, m = {}) {
    const def = GAMES[kind];
    if (!def || def.soon || !def.where.includes(this.io.kind)) return this.io.send(who.pub, { t: 'game_err', code: 'unavailable' });
    if (this.active) return this.io.send(who.pub, { t: 'game_err', code: 'busy' });
    const duo = this.io.kind !== 'g';
    const online = this.io.online();
    const g = { id: Math.random().toString(36).slice(2, 10), kind, mode: duo ? 'duo' : 'group', phase: 'lobby', created: now, lobbyEnd: now + GAME.lobbyMs,
      starter: { pub: who.pub, nick: who.nick }, min: def.min, max: duo ? (def.duoMax || def.max) : def.max, players: [clean(who)], strokes: [] };
    for (const pub of (m.again || [])) { const p = (this.g && this.g.players || []).find((x) => x.pub === pub); if (p && pub !== who.pub && online.has(pub) && g.players.length < g.max) g.players.push({ ...clean(p), dev: p.dev, iph: p.iph }); }
    this.g = g;
    this.io.sendAll({ t: 'gsys', k: 'started', game: kind, nick: who.nick });
    this.push(); this.arm();
  }
  join(who, now) {
    const g = this.g;
    if (['end', 'cancelled'].includes(g.phase)) return;
    if (g.players.some((p) => p.pub === who.pub)) return this.push();
    if (g.players.length >= g.max) return this.io.send(who.pub, { t: 'game_err', code: 'full' });
    if (g.phase !== 'lobby' && (g.mode === 'duo' || g.kind !== 'draw')) return this.io.send(who.pub, { t: 'game_err', code: 'running' });
    g.players.push(clean(who));
    if (g.phase !== 'lobby' && g.kind === 'draw') g.order.push(who.pub);   // joins the drawing queue
    this.io.sendAll({ t: 'gsys', k: 'joined', game: g.kind, nick: who.nick });
    this.push();
  }
  leave(pub, now) {
    const g = this.g; const i = g.players.findIndex((p) => p.pub === pub);
    if (i < 0 || ['end', 'cancelled'].includes(g.phase)) return;
    const [p] = g.players.splice(i, 1);
    this.io.sendAll({ t: 'gsys', k: 'left', game: g.kind, nick: p.nick });
    if (g.phase === 'lobby') { if (!g.players.length) return this.cancel(); if (g.starter.pub === pub) g.starter = { pub: g.players[0].pub, nick: g.players[0].nick }; return this.push(); }
    if (g.players.length < 2) return this.finish(now, 'forfeit');
    ENGINES[g.kind].removed(g, pub, now, this.ctx());
    this.push();
  }
  begin(now) {
    const g = this.g; g.phase = 'play'; g.began = now;
    this.io.sendAll({ t: 'gsys', k: 'begin', game: g.kind, n: g.players.length });
    ENGINES[g.kind].begin(g, now, this.ctx());
    this.push(); this.arm();
  }
  cancel() { const g = this.g; g.phase = 'cancelled'; g.deadline = 0; this.io.sendAll({ t: 'gsys', k: 'cancelled', game: g.kind }); this.push(); this.arm(); }
  finish(now, why) {
    const g = this.g; if (!g || g.phase === 'end') return;
    g.phase = 'end'; g.deadline = 0; g.ended = now; g.why = why || '';
    const rank = [...g.players].sort((a, b) => (b.pts || 0) - (a.pts || 0));
    g.podium = rank.slice(0, 3).map((p) => ({ pub: p.pub, nick: p.nick, emoji: p.emoji, hue: p.hue, pts: p.pts || 0 }));
    if (rank[0]) this.io.sendAll({ t: 'gsys', k: 'won', game: g.kind, nick: rank[0].nick, pts: rank[0].pts || 0 });
    try { this.io.onResult && this.io.onResult(g); } catch (_) {}
    this.push(); this.arm();
  }
  stroke(s) {
    const g = this.g;
    if (!s || typeof s !== 'object') return;
    const p = Array.isArray(s.p) ? s.p.slice(0, GAME.segMax * 2).map((n) => Math.max(0, Math.min(1000, Math.round(Number(n) || 0)))) : [];
    if (p.length < 2) return;
    const total = g.strokes.reduce((a, x) => a + x.p.length, 0);
    if (total + p.length > GAME.maxStrokePts * 2) return;
    const seg = { i: Math.max(0, Math.min(99999, s.i | 0)), c: Math.max(0, Math.min(7, s.c | 0)), w: s.w ? 1 : 0, e: s.e ? 1 : 0, p };
    g.strokes.push(seg);
    this.io.sendAll({ t: 'gdraw', s: seg }, g.drawer);
  }
  /** timers + who is here (30 s grace); quiet=true: called on an incoming frame (no extra push unless something changed) */
  tick(now = this.io.now(), quiet = false) {
    const g = this.g; if (!g) return;
    const online = this.io.online();
    let moved = false;
    for (const p of g.players) { const here = online.has(p.pub); if (!here && !p.away) { p.away = now; moved = true; } else if (here && p.away) { p.away = 0; moved = true; } }
    if (g.phase === 'lobby') {
      if (now >= g.lobbyEnd) { if (g.players.length >= g.min) this.begin(now); else this.cancel(); return; }
      if (!g.players.some((p) => !p.away)) return this.cancel();
    } else if (g.phase === 'play' || ENGINES[g.kind] && !['end', 'cancelled', 'lobby'].includes(g.phase)) {
      const before = g.phase + ':' + (g.turn || 0) + ':' + (g.revealed || []).length;
      ENGINES[g.kind].tick(g, now, this.ctx());
      if (g.phase !== 'end' && g.players.every((p) => p.away && now - p.away > GAME.graceMs)) return this.finish(now, 'away');
      if (before !== g.phase + ':' + (g.turn || 0) + ':' + (g.revealed || []).length) moved = true;
    }
    if (moved && !quiet) this.push();
    else if (moved) this.persist();
  }
  arm() {
    const on = this.active;
    this.io.timer(on ? 1000 : null, () => { this.tick(); this.arm(); });
  }
  viewFor(pub) {
    const g = this.g; if (!g) return null;
    const me = g.players.find((p) => p.pub === pub);
    const base = { self: pub, id: g.id, kind: g.kind, mode: g.mode, phase: g.phase, min: g.min, max: g.max, starter: g.starter, lobbyEnd: g.lobbyEnd, deadline: g.deadline || 0, now: this.io.now(),
      players: g.players.map(P), you: me ? 'player' : 'watch', podium: g.podium || null, why: g.why || '' };
    if (g.phase === 'lobby' || g.phase === 'cancelled') return base;
    return { ...base, ...ENGINES[g.kind].view(g, pub) };
  }
  /** a drawing report: the strokes of this turn are the snapshot (vector, small) */
  snapshot() { const g = this.g; if (!g || g.kind !== 'draw' || !g.drawer || !['draw', 'reveal'].includes(g.phase)) return null; return { drawer: g.drawer, nick: nickOf(g, g.drawer), word: g.word && g.word.w, strokes: g.strokes.slice(-400) }; }
  sendView(pub) { this.io.send(pub, { t: 'game', game: this.viewFor(pub) }); }
  push() { for (const pub of this.io.online()) this.sendView(pub); this.persist(); }
  persist() { const g = this.g; this.io.save(g ? { ...g, strokes: undefined } : null); }
  /** a chat line from this person while a game runs: blocked if it gives the secret word away */
  blocksChat(pub, text) {
    const g = this.g; if (!g) return false;
    if (g.kind === 'spy' && !['end', 'cancelled', 'lobby', 'reveal'].includes(g.phase) && g.word) {   // nobody can type their own word in the chat
      const me = g.players.find((p) => p.pub === pub); if (!me) return false;
      return revealsWord(text, { w: pub === g.spy ? g.spyWord : g.word });
    }
    if (g.kind !== 'draw' || g.phase !== 'play' && !['pick', 'draw'].includes(g.phase)) return false;
    if (!g.word) return false;
    const me = g.players.find((p) => p.pub === pub);
    return (pub === g.drawer || (me && me.guessed)) && revealsWord(text, g.word);
  }
}
