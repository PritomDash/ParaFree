// Stranger — public group chat engagement (pure; one instance per public group chat shard, in memory).
// Hot Topic (Team A/B, one vote per Mask per topic, live %, team badges, yesterday's winner), threads (as long as the
// parent message is among the last 50), "Top today" (5 most-reacted messages, resets daily), polls (2–4 options, one
// per hour per Mask, closes after 1 h), daily badges (Debate Champ, Funniest today, Top replier) and safety (3 blocked
// messages in 10 min → 10-min mute; a heated group — 3+ reports in 10 min — gets 10 s slow mode for 30 min).
// Both backends drive it the same way; votes / results / poll limits can be saved and restored (toJSON / restore).
import { hotSlot, hotTopic, dayNumber, HOT_EVERY_MS } from './topics.js';
import { LIMITS } from './protocol.js';

export const ENGAGE = {
  threadMax: 50,            // replies kept per thread (memory only, while the parent message is kept)
  topMax: 5,
  pollMinOptions: 2, pollMaxOptions: 4, pollQMax: 120, pollOptionMax: 40,
  pollEveryMs: 3600 * 1000, pollOpenMs: 3600 * 1000,
  flagWindowMs: 10 * 60 * 1000, flagMax: 3, flagMuteMs: 10 * 60 * 1000,
  heatWindowMs: 10 * 60 * 1000, heatReports: 3, heatSlowMs: 10000, heatForMs: 30 * 60 * 1000,
  busyThread: 10,           // 🔥 badge from this many replies
};

export class Engage {
  /** @param {number} groupIndex the public group's index (topics differ per group) */
  constructor(groupIndex = 0) {
    this.gi = groupIndex;
    this.votes = {};          // slot → { topic, a, b, voters: { pub: 'a'|'b' } }
    this.results = [];        // finished topics: { slot, topic, a, b, at }
    this.threads = new Map(); // parent id → [line]
    this.day = -1;
    this.reacts = new Map();  // message id → { line, n }   (today)
    this.stats = { champ: new Map(), funny: new Map(), replies: new Map() };   // pub → count (today)
    this.polls = new Map();   // poll id → poll
    this.pollLast = {};       // device → time of their last poll
    this.flags = new Map();   // device → [times]
    this.muted = new Map();   // device → until
    this.reports = [];        // times
    this.slowUntil = 0;
  }

  // ── daily reset ──
  roll(now) {
    const d = dayNumber(now);
    if (d === this.day) return;
    this.day = d;
    this.reacts.clear();
    for (const m of Object.values(this.stats)) m.clear();
  }

  // ── Hot Topic ──
  slot(now) { return hotSlot(now); }
  current(now) {
    const slot = this.slot(now), topic = hotTopic(slot, this.gi);
    for (const k of Object.keys(this.votes)) {   // finish older slots → results
      const s = Number(k);
      if (s < slot) { const v = this.votes[k]; this.results.push({ slot: s, topic: v.topic, a: v.a, b: v.b, at: (s + 1) * HOT_EVERY_MS }); delete this.votes[k]; }
    }
    if (this.results.length > 12) this.results = this.results.slice(-12);
    if (!this.votes[slot]) this.votes[slot] = { topic: topic.id, a: 0, b: 0, voters: {} };
    return { slot, topic, v: this.votes[slot] };
  }
  /** Yesterday's winner: the latest finished topic that ended before today began. */
  yesterday(now) {
    const today = dayNumber(now) * 86400000;
    const r = [...this.results].reverse().find((x) => x.at <= today && x.a + x.b > 0);
    return r ? { topic: r.topic, a: r.a, b: r.b, winner: r.a === r.b ? 'tie' : r.a > r.b ? 'a' : 'b' } : null;
  }
  /** What the clients show: the topic, the tallies (live %), the ending time and yesterday's winner. */
  hot(now, pub) {
    const { slot, topic, v } = this.current(now);
    return { id: topic.id, slot, endsAt: (slot + 1) * HOT_EVERY_MS, a: v.a, b: v.b, mine: pub ? v.voters[pub] || null : null, yesterday: this.yesterday(now) };
  }
  vote(pub, topicId, side, now) {
    if (side !== 'a' && side !== 'b') return { ok: false, error: 'bad_vote' };
    const { topic, v } = this.current(now);
    if (topicId !== topic.id) return { ok: false, error: 'topic_closed' };
    if (v.voters[pub]) return { ok: false, error: 'already_voted' };
    v.voters[pub] = side; v[side]++;
    return { ok: true };
  }
  team(pub, now) { const { v } = this.current(now); return v.voters[pub] || undefined; }

  // ── threads ──
  /** A reply in a thread → the reply count, or null when the parent message isn't kept any more. */
  addThread(parentId, line, keptIds) {
    if (!keptIds.has(parentId)) return null;
    const t = this.threads.get(parentId) || [];
    t.push(line);
    if (t.length > ENGAGE.threadMax) t.shift();
    this.threads.set(parentId, t);
    this.roll(line.at);
    this.stats.replies.set(line.from, (this.stats.replies.get(line.from) || 0) + 1);
    return t.length;
  }
  /** Drop threads whose parent message fell out of the last 50. */
  prune(keptIds) { for (const k of this.threads.keys()) if (!keptIds.has(k)) this.threads.delete(k); }
  threadsOut() { return Object.fromEntries([...this.threads].map(([k, v]) => [k, v])); }

  // ── reactions → Top today + badges ──
  react(line, emoji, now) {
    if (!line || !line.id) return;
    this.roll(now);
    const r = this.reacts.get(line.id) || { line, n: 0 };
    r.n++; this.reacts.set(line.id, r);
    if (emoji === '😂') this.stats.funny.set(line.from, (this.stats.funny.get(line.from) || 0) + 1);
    if (line.team) this.stats.champ.set(line.from, (this.stats.champ.get(line.from) || 0) + 1);
  }
  top(now) {
    this.roll(now);
    return [...this.reacts.values()].sort((x, y) => y.n - x.n || y.line.at - x.line.at).slice(0, ENGAGE.topMax)
      .map((r) => ({ id: r.line.id, n: r.n, nick: r.line.nick, emoji: r.line.emoji, hue: r.line.hue, from: r.line.from, text: r.line.text, sticker: r.line.sticker }));
  }
  badges(now) {
    this.roll(now);
    const best = (m) => { let k = null, n = 0; for (const [p, c] of m) if (c > n) { k = p; n = c; } return k; };
    return { champ: best(this.stats.champ), funny: best(this.stats.funny), replier: best(this.stats.replies) };
  }

  // ── polls ──
  /** A member's poll (2–4 options, filtered by the caller, one per hour per device, closes after 1 h). */
  poll(by, device, q, options, now, id) {
    if (now - (this.pollLast[device] || 0) < ENGAGE.pollEveryMs) return { ok: false, error: 'poll_limit' };
    this.pollLast[device] = now;
    const p = { id, q, options: options.map((o) => ({ text: o, n: 0 })), by, at: now, closesAt: now + ENGAGE.pollOpenMs, voters: {} };
    this.polls.set(id, p);
    if (this.polls.size > 10) this.polls.delete(this.polls.keys().next().value);
    return { ok: true, poll: this.pollOut(p, null) };
  }
  pollVote(id, pub, option, now) {
    const p = this.polls.get(id);
    if (!p) return { ok: false, error: 'no_poll' };
    if (now >= p.closesAt) return { ok: false, error: 'poll_closed' };
    if (!Number.isInteger(option) || option < 0 || option >= p.options.length) return { ok: false, error: 'bad_vote' };
    if (p.voters[pub] !== undefined) return { ok: false, error: 'already_voted' };
    p.voters[pub] = option; p.options[option].n++;
    return { ok: true, poll: this.pollOut(p, null) };
  }
  pollOut(p, pub, now = Date.now()) {
    return { id: p.id, q: p.q, options: p.options.map((o) => ({ text: o.text, n: o.n })), by: p.by, at: p.at, closesAt: p.closesAt, closed: now >= p.closesAt, mine: pub && p.voters[pub] !== undefined ? p.voters[pub] : null };
  }
  pollsOut(pub, now) { return [...this.polls.values()].map((p) => this.pollOut(p, pub, now)); }
  pollById(id) { return this.polls.get(id) || null; }

  // ── safety ──
  /** A blocked message by this device. → true when it is now muted (3 in 10 min → 10 min). */
  flag(device, now) {
    const l = (this.flags.get(device) || []).filter((t) => now - t < ENGAGE.flagWindowMs);
    l.push(now); this.flags.set(device, l);
    if (l.length >= ENGAGE.flagMax) { this.muted.set(device, now + ENGAGE.flagMuteMs); this.flags.set(device, []); return true; }
    return false;
  }
  mutedUntil(device, now) { const u = this.muted.get(device) || 0; return u > now ? u : 0; }
  /** A report in this group. → true when the group just became "heated" (slow mode 10 s for 30 min). */
  heat(now) {
    this.reports = this.reports.filter((t) => now - t < ENGAGE.heatWindowMs);
    this.reports.push(now);
    if (this.reports.length >= ENGAGE.heatReports && this.slowUntil <= now) { this.slowUntil = now + ENGAGE.heatForMs; return true; }
    return false;
  }
  slowMs(now) { return this.slowUntil > now ? ENGAGE.heatSlowMs : 0; }

  // ── what survives a restart (votes, results, poll limits) ──
  toJSON() { return { votes: this.votes, results: this.results, pollLast: this.pollLast }; }
  restore(o) { if (!o) return this; this.votes = o.votes || {}; this.results = o.results || []; this.pollLast = o.pollLast || {}; return this; }
}

/** Clean a poll from the client: question + 2–4 options (text only, trimmed). → { q, options } | null */
export function cleanPoll(q, options) {
  const t = (s, max) => (typeof s === 'string' ? s.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const qq = t(q, ENGAGE.pollQMax);
  const opts = Array.isArray(options) ? options.map((o) => t(o, ENGAGE.pollOptionMax)).filter(Boolean) : [];
  if (!qq || opts.length < ENGAGE.pollMinOptions || opts.length > ENGAGE.pollMaxOptions) return null;
  return { q: qq, options: opts };
}
export { LIMITS };
