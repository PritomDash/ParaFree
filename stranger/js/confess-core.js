// মাঝরাতের কনফেশন (Midnight Confession) — one shared wall, posting only 12:00:00–12:30:00 AM Bangladesh time.
// A storage-agnostic engine: the Cloudflare ConfessionDO and the Oracle hub both run it on SQLite through a tiny adapter
// { all(sql, ...args) → rows, run(sql, ...args) }. Text only. The author link (device) is kept only for moderation and
// rate limits, is never in any answer, and is deleted with the content (7 days at most).
import { contactMatch } from './contact-filter.js';
import { abuseReason } from './filters.js';

export const CONFESS = {
  windowMs: 30 * 60 * 1000,       // 12:00:00 → 12:30:00 AM
  graceMs: 1000,                  // a post sent at 12:30:00.xxx still counts; 12:30:01 is refused
  perNight: 2,                    // confessions per device per night
  maxLen: 400, commentMax: 300,
  commentsPerHour: 30, reactsPer10s: 10,
  keepMs: 7 * 86400000,           // hard privacy cap
  newMs: 10 * 60 * 1000,          // "নতুন" badge
  reportsToHide: 3,
  msgThreadsMax: 5,
  msgPerHour: 5,                  // "💬 মেসেজ" requests per person per hour (one waiting at a time: the knock door)
  clikesPer10s: 15,
  realForNoExamples: 6,           // example posters show only while fewer real posters exist
};
export const TEMPLATES = ['rain', 'love', 'regret', 'dream', 'funny', 'friend'];
export const SIZES = [18, 22, 28];
export const REACTS = ['hug', 'love', 'sad', 'haha', 'fire'];
export const KINDS = [...REACTS, 'amio'];
export const REPORT_REASONS = ['identity', 'harass', 'sexual', 'spam', 'other'];
export const ALIASES = ['নীল প্রজাপতি', 'রাতজাগা পেঁচা', 'একলা চাঁদ', 'চুপচাপ মেঘ', 'ভাঙা গিটার', 'হারানো তারা', 'শিউলি ফুল', 'বৃষ্টিভেজা কাক', 'জোনাকি আলো', 'নিশি পাখি',
  'কুয়াশা নদী', 'মাঝরাতের চা', 'ঘুমহীন তারা', 'দূরের বাঁশি', 'নীরব ঢেউ', 'কাগজের নৌকা', 'শেষ ট্রেন', 'ভোরের শিশির', 'আধখানা চাঁদ', 'হলুদ খাম', 'ঝরা পাতা', 'মেঘলা আকাশ',
  'লাজুক জোছনা', 'একা ল্যাম্পপোস্ট', 'অচেনা সুর', 'নিঃশব্দ বৃষ্টি', 'জানালার আলো', 'রাতের ট্রেন', 'বাদামি বিড়াল', 'কাশফুল', 'সাদা পায়রা', 'দূরের জাহাজ'];

const BD = 6 * 3600 * 1000, DAY = 86400000;
/** ms since midnight in Bangladesh (UTC+6, no DST) */
export const bdMsOfDay = (now) => (((now + BD) % DAY) + DAY) % DAY;
export const bdMidnight = (now) => now - bdMsOfDay(now);
/** the night a post belongs to: the Bangladesh date that starts at its midnight */
export const nightOf = (now) => new Date(bdMidnight(now) + BD).toISOString().slice(0, 10);
export function windowState(now = Date.now()) {
  const m = bdMsOfDay(now), mid = bdMidnight(now);
  const open = m < CONFESS.windowMs + CONFESS.graceMs;
  return { open, now, night: nightOf(now), opensAt: open ? mid : mid + DAY, closesAt: mid + CONFESS.windowMs, nextNight: nightOf(mid + DAY + 1) };
}

// Bangla + Banglish + English: a private, gentle help card for the writer (posting is still allowed)
const SELF_HARM = /আত্মহত্যা|আত্মহত্যা|সুইসাইড|মরে যেতে চাই|মরে যাইতে|মরতে চাই|মরে যাবো|বাঁচতে চাই না|বাচতে চাই না|বাঁচার ইচ্ছা নেই|নিজেকে শেষ|জীবন শেষ করে|ঘুমের ওষুধ খেয়ে|\b(suicid\w*|kill myself|want to die|end my life|atmohott?a|more jete chai|morte chai|bachte chai na|nijeke shesh)\b/iu;
export const selfHarm = (t) => SELF_HARM.test(String(t || ''));
const MOCK = /😂|🤣|😆|\bh(a|e)h(a|e)\b|\blol\b|হাহা|হা হা/iu;

/** null = fine, else why it can't be posted ('contact' + rule | 'language' | 'empty' | 'long') */
export function checkConfessText(text, max = CONFESS.maxLen, extraTerms) {
  const t = String(text || '').trim();
  if (!t) return { error: 'empty' };
  if ([...t].length > max) return { error: 'long' };
  const c = contactMatch(t);
  if (c) return { error: 'contact', reason: c.reason };
  if (abuseReason(t, extraTerms)) return { error: 'language' };
  return null;
}
/** a soft warning (not a block): a full name next to a school/college/university/office ("…স্কুলের রাহুল") */
const PLACE = /(স্কুল|কলেজ|ভার্সিটি|বিশ্ববিদ্যালয়|ইউনিভার্সিটি|মাদ্রাসা|অফিস|school|college|university|varsity)/iu;
export const nameWarning = (t) => PLACE.test(String(t || '')) && /(স্কুলের|কলেজের|ভার্সিটির|অফিসের|school'?s?|college'?s?)\s+[\p{L}\p{M}]{2,}/iu.test(String(t || ''));

const rid = () => (globalThis.crypto && globalThis.crypto.randomUUID ? globalThis.crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, '').slice(0, 12);

export const CONFESS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS cpost (id TEXT PRIMARY KEY, night TEXT NOT NULL, tpl TEXT NOT NULL, size INTEGER NOT NULL, text TEXT NOT NULL, alias TEXT NOT NULL,
    allow_msg INTEGER NOT NULL DEFAULT 0, selfharm INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, dev TEXT NOT NULL, iph TEXT NOT NULL DEFAULT '',
    hidden INTEGER NOT NULL DEFAULT 0, review INTEGER NOT NULL DEFAULT 0, views INTEGER NOT NULL DEFAULT 0, threads INTEGER NOT NULL DEFAULT 0, owner TEXT NOT NULL DEFAULT '')`,
  'CREATE INDEX IF NOT EXISTS cpost_night ON cpost (night, hidden)',
  'CREATE TABLE IF NOT EXISTS creact (post TEXT NOT NULL, dev TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (post, dev, kind))',
  `CREATE TABLE IF NOT EXISTS ccomment (id TEXT PRIMARY KEY, post TEXT NOT NULL, parent TEXT, alias TEXT NOT NULL, author INTEGER NOT NULL DEFAULT 0, text TEXT NOT NULL,
    at INTEGER NOT NULL, dev TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0)`,
  'CREATE INDEX IF NOT EXISTS ccomment_post ON ccomment (post, at)',
  'CREATE TABLE IF NOT EXISTS calias (post TEXT NOT NULL, dev TEXT NOT NULL, alias TEXT NOT NULL, PRIMARY KEY (post, dev))',
  `CREATE TABLE IF NOT EXISTS cqueue (id TEXT PRIMARY KEY, night TEXT NOT NULL, tpl TEXT NOT NULL, size INTEGER NOT NULL, text TEXT NOT NULL, allow_msg INTEGER NOT NULL,
    selfharm INTEGER NOT NULL, at INTEGER NOT NULL, dev TEXT NOT NULL, iph TEXT NOT NULL DEFAULT '', owner TEXT NOT NULL DEFAULT '')`,
  'CREATE TABLE IF NOT EXISTS creport (target TEXT NOT NULL, dev TEXT NOT NULL, reason TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (target, dev))',
  'CREATE TABLE IF NOT EXISTS crate (dev TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS cthread (post TEXT NOT NULL, dev TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (post, dev))',
  'CREATE TABLE IF NOT EXISTS cremind (owner TEXT PRIMARY KEY, at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS cclike (comment TEXT NOT NULL, dev TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (comment, dev))',
];
// added later (old databases): "👤 আমার Stranger নাম" — the writer chose to show their Mask (name, avatar, colour)
const CONFESS_ALTER = ['ALTER TABLE cpost ADD COLUMN named INTEGER NOT NULL DEFAULT 0', "ALTER TABLE cpost ADD COLUMN av TEXT NOT NULL DEFAULT ''", 'ALTER TABLE cpost ADD COLUMN hue INTEGER NOT NULL DEFAULT 0'];

export class ConfessEngine {
  /** @param {{ all: (sql: string, ...a: any[]) => any[], run: (sql: string, ...a: any[]) => void }} db */
  constructor(db, opts = {}) {
    this.db = db; this.extraTerms = opts.extraTerms; for (const s of CONFESS_SCHEMA) db.run(s);
    for (const a of CONFESS_ALTER) { try { db.run(a); } catch (_) { /* already there */ } }
  }
  one(sql, ...a) { return this.db.all(sql, ...a)[0]; }
  n(sql, ...a) { const r = this.one(sql, ...a); return r ? Number(Object.values(r)[0]) || 0 : 0; }

  /** remove a set of posts with everything attached (comments, reactions, aliases, reports, the author link) */
  dropPosts(where, ...a) {
    const ids = this.db.all(`SELECT id FROM cpost WHERE ${where}`, ...a).map((r) => r.id);
    for (const id of ids) {
      this.db.run('DELETE FROM creact WHERE post = ?', id); this.db.run('DELETE FROM calias WHERE post = ?', id); this.db.run('DELETE FROM cthread WHERE post = ?', id);
      for (const c of this.db.all('SELECT id FROM ccomment WHERE post = ?', id)) { this.db.run('DELETE FROM creport WHERE target = ?', 'c:' + c.id); this.db.run('DELETE FROM cclike WHERE comment = ?', c.id); }
      this.db.run('DELETE FROM ccomment WHERE post = ?', id); this.db.run('DELETE FROM creport WHERE target = ?', id); this.db.run('DELETE FROM cpost WHERE id = ?', id);
    }
    return ids.length;
  }
  /** the 7-day privacy cap + housekeeping. Nothing is ever published automatically: a draft lives on the writer's device
   *  until they post it themselves inside 12:00–12:30 (the old write-ahead queue is emptied, never published) */
  tidy(now = Date.now()) {
    this.dropPosts('at < ?', now - CONFESS.keepMs);
    this.db.run('DELETE FROM crate WHERE at < ?', now - 3600000);
    this.db.run('DELETE FROM cqueue');   // no auto-posting (table kept only so old databases still open)
    return windowState(now);
  }
  pickAlias(night) {
    const used = new Set(this.db.all('SELECT alias FROM cpost WHERE night = ?', night).map((r) => r.alias));
    const free = ALIASES.filter((a) => !used.has(a));
    return (free.length ? free : ALIASES)[Math.floor(Math.random() * (free.length || ALIASES.length))];
  }
  insert(p, now) {
    const night = nightOf(now);
    // a new night's first post takes over: last night's batch is removed (a night with no posts keeps the old batch)
    this.dropPosts('night < ?', night);
    const id = rid();
    const named = p.named && p.mask && p.mask.nick ? p.mask : null;   // "👤 আমার Stranger নাম": the Mask's name, avatar and colour (else a random poetic name)
    this.db.run('INSERT INTO cpost (id, night, tpl, size, text, alias, allow_msg, selfharm, at, dev, iph, review, owner, named, av, hue) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, night, p.tpl, p.size, p.text, named ? String(named.nick).slice(0, 40) : this.pickAlias(night), p.allowMsg && !p.selfharm ? 1 : 0, p.selfharm ? 1 : 0, now, p.dev, p.iph || '', p.selfharm ? 1 : 0, p.owner || '',
      named ? 1 : 0, named ? String(named.emoji || '').slice(0, 24) : '', named ? Number(named.hue) || 0 : 0);
    return id;
  }
  countsOf(id) {
    const c = Object.fromEntries(KINDS.map((k) => [k, 0]));
    for (const r of this.db.all('SELECT kind, COUNT(*) AS n FROM creact WHERE post = ? GROUP BY kind', id)) c[r.kind] = Number(r.n);
    return c;
  }
  view(r, dev, now) {
    const mine = Object.fromEntries(this.db.all('SELECT kind FROM creact WHERE post = ? AND dev = ?', r.id, dev).map((x) => [x.kind, true]));
    return { id: r.id, tpl: r.tpl, size: r.size, text: r.text, alias: r.alias, at: r.at, isNew: now - r.at < CONFESS.newMs, counts: this.countsOf(r.id), mine,
      ...(r.named ? { named: true, av: r.av, hue: r.hue } : {}),
      comments: this.n('SELECT COUNT(*) FROM ccomment WHERE post = ? AND hidden = 0', r.id), canMsg: !!r.allow_msg && r.threads < CONFESS.msgThreadsMax, yours: r.dev === dev };
  }

  /** the wall: the latest night's posters, shuffled for this visitor (fewer views rise higher), then counted as seen */
  wall(dev, now = Date.now(), rand = Math.random, peek = false) {
    const w = this.tidy(now);
    const latest = this.one('SELECT MAX(night) AS night FROM cpost');
    const night = latest && latest.night;
    const rows = night ? this.db.all('SELECT * FROM cpost WHERE night = ? AND (hidden = 0 OR dev = ?)', night, dev) : [];
    // weighted random order (Efraimidis–Spirakis): weight 1 / (1 + views/20)
    const keyed = rows.map((r) => ({ r, k: Math.pow(rand() || 1e-9, 1 + r.views / 20) })).sort((a, b) => b.k - a.k).map((x) => x.r);
    if (!peek) for (const r of keyed) this.db.run('UPDATE cpost SET views = views + 1 WHERE id = ?', r.id);   // a live-count refresh (peek) is not a view
    return { ok: true, window: w, night: night || null, real: rows.filter((r) => !r.hidden).length, posts: keyed.map((r) => this.view(r, dev, now)),
      left: Math.max(0, CONFESS.perNight - this.usedTonight(dev, w.open ? w.night : w.nextNight)) };
  }
  /** /c/<id> (a shared poster's link + its preview picture): the poster only — no counts, no device, nothing hidden */
  publicPost(id) {
    if (!/^[0-9a-z]{6,20}$/.test(String(id))) return null;
    const r = this.one('SELECT id, tpl, size, text, alias, at, named, av, hue FROM cpost WHERE id = ? AND hidden = 0 AND review = 0', id);
    return r ? { id: r.id, tpl: r.tpl, size: r.size, text: r.text, alias: r.alias, at: r.at, ...(r.named ? { named: true, av: r.av, hue: r.hue } : {}) } : null;
  }
  usedTonight(dev, night) { return this.n('SELECT COUNT(*) FROM cpost WHERE dev = ? AND night = ?', dev, night); }

  /** post now — only inside 12:00:00–12:30:00 (+1 s grace); outside it the server says "closed" (drafts stay on the device) — 2 per device per night */
  post(dev, iph, body, now = Date.now(), owner = '', mask = null) {
    const w = this.tidy(now);
    const tpl = TEMPLATES.includes(body.tpl) ? body.tpl : null, size = SIZES.includes(Number(body.size)) ? Number(body.size) : 22;
    if (!tpl) return { ok: false, error: 'bad_template' };
    const text = String(body.text || '').replace(/[\u202a-\u202e\u2066-\u2069]/g, '').trim();
    const bad = checkConfessText(text, CONFESS.maxLen, this.extraTerms);
    if (bad) return { ok: false, ...bad };
    const sh = selfHarm(text);
    if (!w.open) return { ok: false, error: 'closed', window: w };   // never queued, never auto-posted
    if (this.usedTonight(dev, w.night) >= CONFESS.perNight) return { ok: false, error: 'limit' };
    const id = this.insert({ tpl, size, text, allowMsg: !!body.allowMsg, selfharm: sh, dev, iph, owner, named: body.named === true, mask }, now);
    return { ok: true, scheduled: false, post: this.view(this.one('SELECT * FROM cpost WHERE id = ?', id), dev, now), selfharm: sh };
  }

  rate(dev, kind, max, ms, now) {
    if (this.n('SELECT COUNT(*) FROM crate WHERE dev = ? AND kind = ? AND at > ?', dev, kind, now - ms) >= max) return false;
    this.db.run('INSERT INTO crate (dev, kind, at) VALUES (?, ?, ?)', dev, kind, now);
    return true;
  }
  live(id) { const r = this.one('SELECT * FROM cpost WHERE id = ?', String(id || '')); return r && !r.hidden ? r : null; }

  /** one tap toggles a reaction (or "আমিও 🙋") */
  react(dev, postId, kind, now = Date.now()) {
    if (!KINDS.includes(kind)) return { ok: false, error: 'bad_kind' };
    const r = this.live(postId); if (!r) return { ok: false, error: 'gone' };
    if (!this.rate(dev, 'r', CONFESS.reactsPer10s, 10000, now)) return { ok: false, error: 'slow_down' };
    const had = this.one('SELECT 1 AS x FROM creact WHERE post = ? AND dev = ? AND kind = ?', r.id, dev, kind);
    if (had) this.db.run('DELETE FROM creact WHERE post = ? AND dev = ? AND kind = ?', r.id, dev, kind);
    else this.db.run('INSERT INTO creact (post, dev, kind, at) VALUES (?, ?, ?, ?)', r.id, dev, kind, now);
    return { ok: true, on: !had, counts: this.countsOf(r.id) };
  }

  aliasFor(post, dev) {
    if (post.dev === dev) return post.alias;   // the writer answers under the poster's own name ("✍️ লেখক")
    const a = this.one('SELECT alias FROM calias WHERE post = ? AND dev = ?', post.id, dev);
    if (a) return a.alias;
    const used = new Set([post.alias, ...this.db.all('SELECT alias FROM calias WHERE post = ?', post.id).map((x) => x.alias)]);
    const free = ALIASES.filter((x) => !used.has(x));
    const pick = free.length ? free[Math.floor(Math.random() * free.length)] : ALIASES[Math.floor(Math.random() * ALIASES.length)] + ' ' + (used.size + 1);
    this.db.run('INSERT INTO calias (post, dev, alias) VALUES (?, ?, ?)', post.id, dev, pick);
    return pick;
  }
  comments(dev, postId) {
    const r = this.live(postId); if (!r) return { ok: false, error: 'gone' };
    const list = this.db.all('SELECT * FROM ccomment WHERE post = ? AND (hidden = 0 OR dev = ?) ORDER BY at DESC', r.id, dev)   // newest first
      .map((c) => ({ id: c.id, parent: c.parent || null, alias: c.alias, author: !!c.author, text: c.text, at: c.at, mine: c.dev === dev,
        likes: this.n('SELECT COUNT(*) FROM cclike WHERE comment = ?', c.id), liked: !!this.one('SELECT 1 AS x FROM cclike WHERE comment = ? AND dev = ?', c.id, dev) }));
    return { ok: true, comments: list };
  }
  comment(dev, postId, body, now = Date.now()) {
    const r = this.live(postId); if (!r) return { ok: false, error: 'gone' };
    const text = String(body.text || '').replace(/[\u202a-\u202e\u2066-\u2069]/g, '').trim();
    const bad = checkConfessText(text, CONFESS.commentMax, this.extraTerms);
    if (bad) return { ok: false, ...bad };
    if (r.selfharm && MOCK.test(text)) return { ok: false, error: 'gentle' };   // stricter on posters from someone who is hurting
    let parent = null;
    if (body.parent) {   // one level deep: a reply always hangs on a top-level comment
      const p = this.one('SELECT id, parent FROM ccomment WHERE id = ? AND post = ?', String(body.parent), r.id);
      if (!p) return { ok: false, error: 'gone' };
      parent = p.parent || p.id;
    }
    if (!this.rate(dev, 'c', CONFESS.commentsPerHour, 3600000, now)) return { ok: false, error: 'slow_down' };
    const id = rid(), alias = this.aliasFor(r, dev);
    this.db.run('INSERT INTO ccomment (id, post, parent, alias, author, text, at, dev) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, r.id, parent, alias, r.dev === dev ? 1 : 0, text, now, dev);
    return { ok: true, comment: { id, parent, alias, author: r.dev === dev, text, at: now, mine: true, likes: 0, liked: false } };
  }
  /** ♡ on a comment (one tap toggles) */
  likeComment(dev, commentId, now = Date.now()) {
    const c = this.one('SELECT id, post FROM ccomment WHERE id = ? AND hidden = 0', String(commentId || ''));
    if (!c || !this.live(c.post)) return { ok: false, error: 'gone' };
    if (!this.rate(dev, 'l', CONFESS.clikesPer10s, 10000, now)) return { ok: false, error: 'slow_down' };
    const had = this.one('SELECT 1 AS x FROM cclike WHERE comment = ? AND dev = ?', c.id, dev);
    if (had) this.db.run('DELETE FROM cclike WHERE comment = ? AND dev = ?', c.id, dev); else this.db.run('INSERT INTO cclike (comment, dev, at) VALUES (?, ?, ?)', c.id, dev, now);
    return { ok: true, on: !had, likes: this.n('SELECT COUNT(*) FROM cclike WHERE comment = ?', c.id) };
  }
  /** 3 reports from different devices → hidden until an admin looks */
  report(dev, target, reason, now = Date.now()) {
    if (!REPORT_REASONS.includes(reason)) return { ok: false, error: 'bad_reason' };
    const isC = String(target || '').startsWith('c:');
    const row = isC ? this.one('SELECT id, dev FROM ccomment WHERE id = ?', String(target).slice(2)) : this.one('SELECT id, dev FROM cpost WHERE id = ?', String(target || ''));
    if (!row) return { ok: false, error: 'gone' };
    if (row.dev === dev) return { ok: true };
    this.db.run('INSERT OR REPLACE INTO creport (target, dev, reason, at) VALUES (?, ?, ?, ?)', String(target), dev, reason, now);
    const n = this.n('SELECT COUNT(DISTINCT dev) FROM creport WHERE target = ?', String(target));
    if (n >= CONFESS.reportsToHide) {
      if (isC) this.db.run('UPDATE ccomment SET hidden = 1 WHERE id = ?', row.id);
      else this.db.run('UPDATE cpost SET hidden = 1, review = 1 WHERE id = ?', row.id);
    }
    return { ok: true, hidden: n >= CONFESS.reportsToHide };
  }
  /** "✉️ মেসেজ": allowed by the writer, never on a self-harm poster, at most 5 new threads per confession */
  messageThread(dev, postId, now = Date.now()) {
    const r = this.live(postId); if (!r) return { ok: false, error: 'gone' };
    if (!r.allow_msg || r.selfharm) return { ok: false, error: 'not_allowed' };
    if (r.dev === dev) return { ok: false, error: 'yours' };
    if (!r.owner) return { ok: false, error: 'not_allowed' };
    if (!this.rate(dev, 'm', CONFESS.msgPerHour, 3600000, now)) return { ok: false, error: 'slow_down' };   // 5 requests an hour
    const had = this.one('SELECT 1 AS x FROM cthread WHERE post = ? AND dev = ?', r.id, dev);
    if (!had) {
      if (r.threads >= CONFESS.msgThreadsMax) return { ok: false, error: 'threads_full' };
      this.db.run('INSERT INTO cthread (post, dev, at) VALUES (?, ?, ?)', r.id, dev, now);
      this.db.run('UPDATE cpost SET threads = threads + 1 WHERE id = ?', r.id);
    }
    return { ok: true, owner: r.owner, alias: r.alias };   // the writer's friend key: server-side only, never sent to the browser
  }
  /** activity on my own posters (badge on the 🌙 tab): reactions + আমিও + comments by others */
  activity(dev) {
    const ids = this.db.all('SELECT id FROM cpost WHERE dev = ?', dev).map((r) => r.id);
    let n = 0;
    for (const id of ids) n += this.n('SELECT COUNT(*) FROM creact WHERE post = ? AND dev != ?', id, dev) + this.n('SELECT COUNT(*) FROM ccomment WHERE post = ? AND dev != ?', id, dev);
    return { ok: true, total: n, posts: ids.length };
  }
  /** "🔔 মনে করিয়ে দিও": one push at 12:00 AM ("🌙 কনফেশন এখন খোলা — ১২:৩০ পর্যন্ত") to everyone who asked (the list is emptied once sent) */
  remind(owner, on = true, now = Date.now()) {
    if (!owner) return { ok: false, error: 'no_push' };
    if (on) this.db.run('INSERT OR REPLACE INTO cremind (owner, at) VALUES (?, ?)', owner, now); else this.db.run('DELETE FROM cremind WHERE owner = ?', owner);
    return { ok: true, on };
  }
  takeReminders() { const list = this.db.all('SELECT owner FROM cremind').map((r) => r.owner); this.db.run('DELETE FROM cremind'); return list; }
  /** the home banner / nav dot: the window and the real number of posters on the wall (never examples) */
  summary(now = Date.now()) {
    const w = this.tidy(now), latest = this.one('SELECT MAX(night) AS night FROM cpost');
    return { ok: true, window: w, count: latest && latest.night ? this.n('SELECT COUNT(*) FROM cpost WHERE night = ? AND hidden = 0', latest.night) : 0 };
  }
  // ── admin ──
  reviewQueue() {
    return this.db.all('SELECT id, night, tpl, text, alias, at, hidden, selfharm FROM cpost WHERE review = 1 ORDER BY at DESC LIMIT 100')
      .map((r) => ({ ...r, reports: this.db.all('SELECT reason, COUNT(*) AS n FROM creport WHERE target = ? GROUP BY reason', r.id) }));
  }
  adminAct(id, action) {
    const r = this.one('SELECT id, dev FROM cpost WHERE id = ?', String(id || '')); if (!r) return { ok: false, error: 'gone' };
    if (action === 'approve') { this.db.run('UPDATE cpost SET hidden = 0, review = 0 WHERE id = ?', r.id); this.db.run('DELETE FROM creport WHERE target = ?', r.id); return { ok: true }; }
    if (action === 'delete' || action === 'ban') { const full = this.one('SELECT dev, iph FROM cpost WHERE id = ?', r.id); this.dropPosts('id = ?', r.id); return action === 'ban' ? { ok: true, ban: { dev: full.dev, iph: full.iph } } : { ok: true }; }
    return { ok: false, error: 'bad_action' };
  }
}
