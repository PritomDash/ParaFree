// ModerationDO (one instance, "global"): reports (with only that chat's transcript, kept 30 days), bans (device id +
// hashed IP, 7 days or permanent), automatic 24 h suspensions (3 reports from different people within 24 h) and the
// first time each device was seen (new-device limits). Admin reads it through /admin/* (admin.html "Stranger" tab).
import { DurableObject } from 'cloudflare:workers';
import { shouldSuspend, banActive, shouldFlagRatings, REPORT_KEEP_MS, AUTO_SUSPEND_MS, AUTO_SUSPEND_WINDOW_MS, BAN_DURATIONS, RATING_WINDOW_MS } from '../../stranger-core/moderation.js';
import { friendKey } from '../../stranger-core/identity.js';
import { NAME_RELEASE_DAYS, NAME_RELEASE_ON } from '../../stranger-core/linkchat.js';
import { MOVE, newMoveCode } from '../../stranger-core/account.js';
const relCut = () => (NAME_RELEASE_ON ? Date.now() - NAME_RELEASE_DAYS * 86400000 : 0);   // (paused: 0 = every name stays with its owner)
import { randomMask, randomMaskNumber, maskKey, maskId, cleanMaskName, cleanBio, renamesLeft, validAvatar, validColor, newLinkCode, cleanHandle, handleShape, handleNextAt, handleIdeas } from '../../stranger-core/masks.js';
import { applyAwards, rankOf, nextRank, bdWeek, isGameNight, gameNightLeft, GP } from '../../stranger-core/gamepoints.js';
import type { Env } from './env';

export interface ReportIn {
  reporter: string; reporterIph: string; target: string; targetPub: string; targetIph: string; room?: string; targetMask?: string;
  context: string; reason: string; transcript: { from: string; text: string; at: number }[];
}

export class ModerationDO extends DurableObject<Env> {
  sql: SqlStorage;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, reporter TEXT NOT NULL,
        target TEXT NOT NULL, target_pub TEXT, target_iph TEXT, context TEXT, reason TEXT, transcript TEXT, status TEXT NOT NULL DEFAULT 'open');
      CREATE INDEX IF NOT EXISTS reports_target ON reports (target, at);
      CREATE TABLE IF NOT EXISTS bans (id INTEGER PRIMARY KEY AUTOINCREMENT, device TEXT, iph TEXT, until INTEGER, reason TEXT, at INTEGER NOT NULL, kind TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS bans_device ON bans (device);
      CREATE INDEX IF NOT EXISTS bans_iph ON bans (iph);
      CREATE TABLE IF NOT EXISTS devices (device TEXT PRIMARY KEY, first_seen INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS ratings (rater TEXT NOT NULL, chat TEXT NOT NULL, target TEXT NOT NULL, up INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (rater, chat));
      CREATE INDEX IF NOT EXISTS ratings_target ON ratings (target, at);
      CREATE TABLE IF NOT EXISTS masks (device TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL, num INTEGER NOT NULL,
        avatar TEXT NOT NULL, color INTEGER NOT NULL, renames TEXT NOT NULL DEFAULT '[]', created INTEGER NOT NULL, seen INTEGER NOT NULL);
      CREATE UNIQUE INDEX IF NOT EXISTS masks_id ON masks (name_key, num);`);
    try { this.sql.exec('ALTER TABLE reports ADD COLUMN target_mask TEXT'); } catch (_) { /* already there */ }
    try { this.sql.exec('ALTER TABLE reports ADD COLUMN room TEXT'); } catch (_) { /* already there */ }
    try { this.sql.exec("ALTER TABLE masks ADD COLUMN bio TEXT NOT NULL DEFAULT ''"); } catch (_) { /* already there */ }
    try { this.sql.exec('ALTER TABLE masks ADD COLUMN code TEXT'); } catch (_) { /* already there */ }
    this.sql.exec('CREATE UNIQUE INDEX IF NOT EXISTS masks_code ON masks (code)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS moves (code TEXT PRIMARY KEY, device TEXT NOT NULL, exp INTEGER NOT NULL)');
    // "Move my account" v2: only ENCRYPTED chunks (the key comes from the code, which never reaches us), under a lookup id
    this.sql.exec('CREATE TABLE IF NOT EXISTS mv_blob (lookup TEXT PRIMARY KEY, device TEXT NOT NULL, total INTEGER NOT NULL, exp INTEGER NOT NULL, claim TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS mv_chunk (lookup TEXT NOT NULL, idx INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (lookup, idx))');   // "Move my account" one-time codes
    try { this.sql.exec('ALTER TABLE masks ADD COLUMN handle TEXT'); } catch (_) { /* already there */ }
    try { this.sql.exec('ALTER TABLE masks ADD COLUMN handle_at INTEGER'); } catch (_) { /* already there */ }
    this.sql.exec('CREATE UNIQUE INDEX IF NOT EXISTS masks_handle ON masks (handle)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS counters (k TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (k, day))');
  }
  /** a simple daily count (e.g. "own link made from someone else's link") — numbers only, nothing about anyone */
  count(k: string) { const day = new Date().toISOString().slice(0, 10); this.sql.exec('INSERT INTO counters (k, day, n) VALUES (?, ?, 1) ON CONFLICT (k, day) DO UPDATE SET n = n + 1', k.slice(0, 40), day); }
  // ── G7 game points: totals per device; the board shows only the Mask (name, number, avatar, colour) ──
  gpInit() {
    this.sql.exec('CREATE TABLE IF NOT EXISTS gpts (dev TEXT PRIMARY KEY, nick TEXT NOT NULL, total INTEGER NOT NULL, week TEXT NOT NULL, wpts INTEGER NOT NULL, games INTEGER NOT NULL, wins INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS gday (k TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (k, day))');
  }
  gamePoints(res: any) {
    this.gpInit();
    const day = String(res.day || '');
    return applyAwards(res, {
      get: (dev: string) => this.sql.exec('SELECT * FROM gpts WHERE dev = ?', dev).toArray()[0] as any,
      put: (r: any) => this.sql.exec('INSERT INTO gpts (dev, nick, total, week, wpts, games, wins) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (dev) DO UPDATE SET nick = excluded.nick, total = excluded.total, week = excluded.week, wpts = excluded.wpts, games = excluded.games, wins = excluded.wins', r.dev, String(r.nick).slice(0, 40), r.total, r.week, r.wpts, r.games, r.wins),
      dayGet: (k: string) => Number((this.sql.exec('SELECT n FROM gday WHERE k = ? AND day = ?', k, day).toArray()[0] as any)?.n || 0),
      dayAdd: (k: string, n: number) => this.sql.exec('INSERT INTO gday (k, day, n) VALUES (?, ?, ?) ON CONFLICT (k, day) DO UPDATE SET n = n + excluded.n', k, day, n),
    });
  }
  gameBoard(device: string, now = Date.now()) {
    this.gpInit();
    const week = bdWeek(now);
    const row = (r: any, i: number, pts: number) => ({ place: i + 1, name: r.name || String(r.nick || '').replace(/#\d+$/, ''), num: r.num ?? null, avatar: r.avatar || null, color: r.color ?? null, pts, rank: rankOf(r.total).id, me: r.dev === device });
    const q = (where: string, order: string, ...args: any[]) => this.sql.exec(`SELECT g.*, m.name, m.num, m.avatar, m.color FROM gpts g LEFT JOIN masks m ON m.device = g.dev ${where} ORDER BY ${order} LIMIT ?`, ...args, GP.boardSize).toArray() as any[];
    const weekly = q('WHERE g.week = ? AND g.wpts > 0', 'g.wpts DESC, g.total DESC', week).map((r, i) => row(r, i, r.wpts));
    const all = q('WHERE g.total > 0', 'g.total DESC', ).map((r, i) => row(r, i, r.total));
    const mine = this.sql.exec('SELECT * FROM gpts WHERE dev = ?', device).toArray()[0] as any;
    let me: any = { total: 0, wpts: 0, games: 0, wins: 0, rank: rankOf(0).id, next: nextRank(0) };
    if (mine) {
      const wpts = mine.week === week ? mine.wpts : 0;
      const wplace = wpts > 0 ? 1 + Number((this.sql.exec('SELECT COUNT(*) AS n FROM gpts WHERE week = ? AND wpts > ?', week, wpts).toArray()[0] as any).n) : null;
      me = { total: mine.total, wpts, games: mine.games, wins: mine.wins, rank: rankOf(mine.total).id, next: nextRank(mine.total), wplace };
    }
    return { week: weekly, all, me, night: isGameNight(now), nightLeft: gameNightLeft(now) };
  }
  counters(days = 30) { return this.sql.exec('SELECT k, day, n FROM counters WHERE day >= ? ORDER BY day DESC, k', new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)).toArray(); }

  // ── Mask IDs: a name + a server-assigned 4-digit number, unique together; avatar + colour. Nothing personal. ──
  maskRow(device: string) {
    const r = this.sql.exec('SELECT name, num, avatar, color, renames, bio, created, code, handle, handle_at FROM masks WHERE device = ?', device).toArray()[0] as any;
    if (r && !r.code) r.code = this.giveCode(device);   // older Masks get their short link code the first time they're read
    return r;
  }
  /** a free short link code for this device's Mask (made once; it stays when the name changes) */
  giveCode(device: string) {
    for (let i = 0; i < 20; i++) { const c = newLinkCode(); if (this.sql.exec('SELECT 1 FROM masks WHERE handle = ?', c).toArray().length) continue; try { this.sql.exec('UPDATE masks SET code = ? WHERE device = ? AND code IS NULL', c, device); return c; } catch (_) { /* taken: another */ } }
    return null;
  }
  /** /m/<code>: the public card of the Mask behind a short link code (or null) */
  maskByCode(code: string) { const r = this.sql.exec('SELECT name, num, avatar, color, bio, code, handle FROM masks WHERE code = ? AND seen >= ?', code, relCut()).toArray()[0] as any; return r ? { id: maskId(r.name, r.num), name: r.name, num: r.num, avatar: r.avatar, color: r.color, bio: r.bio || '', code: r.code, handle: r.handle || r.code } : null; }
  /** guessme.parafree.app/<handle>: a chosen handle first, else a short code (everyone's default handle) */
  maskByHandle(h: string) {
    if (!handleShape(h)) return null;
    const cut = relCut();   // a name whose owner hasn't opened the app for NAME_RELEASE_DAYS is released: "this link isn't active"
    const r = (this.sql.exec('SELECT name, num, avatar, color, bio, code, handle FROM masks WHERE handle = ? AND seen >= ?', h, cut).toArray()[0] || this.sql.exec('SELECT name, num, avatar, color, bio, code, handle FROM masks WHERE code = ? AND seen >= ?', h, cut).toArray()[0]) as any;
    return r ? { id: maskId(r.name, r.num), name: r.name, num: r.num, avatar: r.avatar, color: r.color, bio: r.bio || '', code: r.code, handle: r.handle || r.code } : null;
  }
  /** 4 one-word names that are free right now: versions of `raw` (or the Mask name) + cute names */
  handleSuggest(device: string, raw: string, extraTerms: string[] = [], seed = 0) {
    const r = this.maskRow(device), out: string[] = [];
    for (const x of handleIdeas(raw || (r && r.name) || '', seed)) {
      if (out.length >= 4) break;
      if (!cleanHandle(x, extraTerms).ok) continue;
      if (this.sql.exec('SELECT 1 FROM masks WHERE (handle = ? OR code = ?) AND seen >= ?', x, x, relCut()).toArray().length) continue;
      out.push(x);
    }
    return out;
  }
  /** choose / check a link name: unique (against handles and codes), filtered; change it any time. check = only say if it's free.
   *  The old name stops working at once and is free for anyone. Taken / empty / refused → 4 free suggestions */
  setHandle(device: string, raw: string, extraTerms: string[] = [], check = false, seed = 0) {
    this.mask(device);
    const r = this.maskRow(device), now = Date.now();
    const sug = () => this.handleSuggest(device, raw, extraTerms, seed);
    if (!String(raw || '').trim()) return { ok: false, error: 'handle_empty', suggestions: sug() };
    const c = cleanHandle(raw, extraTerms);
    if (!c.ok) return { ok: false, error: c.code, suggestions: check ? sug() : [] };
    const mine = c.handle === (r.handle || r.code);
    if (!mine && this.sql.exec('SELECT 1 FROM masks WHERE (handle = ? OR code = ?) AND device != ? AND seen >= ?', c.handle, c.handle, device, relCut()).toArray().length) return { ok: false, error: 'handle_taken', suggestions: sug() };
    if (check) return { ok: true, available: true, handle: c.handle, mine, next: 0 };
    if (mine) return { ok: true, mask: this.maskOut(r) };
    this.sql.exec('UPDATE masks SET handle = NULL WHERE handle = ? AND device != ? AND seen < ?', c.handle, device, relCut());   // a released name: the new owner starts with an empty inbox
    try { this.sql.exec('UPDATE masks SET handle = ?, handle_at = ? WHERE device = ?', c.handle, now, device); } catch (_) { return { ok: false, error: 'handle_taken', suggestions: sug() }; }
    return { ok: true, mask: this.maskOut(this.maskRow(device)), old: r.handle || r.code || null };
  }
  maskOut(r: any) { return { name: r.name, num: r.num, id: maskId(r.name, r.num), code: r.code || null, handle: r.handle || r.code || null, handleNext: handleNextAt(r.handle_at), avatar: r.avatar, color: r.color, bio: r.bio || '', since: r.created, renamesLeft: renamesLeft(JSON.parse(r.renames || '[]')) }; }
  /** What others see when they tap a Mask: the Mask ID, avatar, colour and bio — nothing else. */
  maskPublic(name: string, num: number) { const r = this.sql.exec('SELECT name, num, avatar, color, bio, code, handle, device FROM masks WHERE name_key = ? AND num = ?', maskKey(name), num).toArray()[0] as any; if (!r) return null; const code = r.code || this.giveCode(r.device); return { id: maskId(r.name, r.num), avatar: r.avatar, color: r.color, bio: r.bio || '', code, handle: r.handle || code }; }
  maskOutOrNull(device: string) { const m = this.maskRow(device); return m ? maskId(m.name, m.num) : null; }
  /** This device's Mask — made now (random name, a free number, random avatar) if it has none yet. */
  mask(device: string, lang = 'en') {
    let r = this.maskRow(device);
    for (let i = 0; i < 40 && !r; i++) {
      const m = randomMask(i > 20 ? (lang === 'bn' ? 'en' : 'bn') : lang), num = randomMaskNumber(), now = Date.now();
      try {
        this.sql.exec('INSERT INTO masks (device, name, name_key, num, avatar, color, created, seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', device, m.name, maskKey(m.name), num, m.avatar, m.color, now, now);
        r = this.maskRow(device);
      } catch (_) { /* that name#number is taken (or a race): try another */ }
    }
    return this.maskOut(r);
  }
  /** Change name and / or avatar + colour. The number stays; max 3 name changes a day; the new Mask ID must be free. */
  updateMask(device: string, ch: { name?: string; avatar?: string; color?: number; bio?: string }, extraTerms: string[] = []) {
    this.mask(device);
    const r = this.maskRow(device), now = Date.now();
    let renames = JSON.parse(r.renames || '[]') as number[];
    if (ch.avatar !== undefined && !validAvatar(ch.avatar)) return { ok: false, error: 'bad_avatar' };
    if (ch.color !== undefined && !validColor(ch.color)) return { ok: false, error: 'bad_color' };
    if (ch.name !== undefined && ch.name !== r.name) {
      const c = cleanMaskName(ch.name, extraTerms);
      if (!c.ok) return { ok: false, error: c.code };
      if (c.name !== r.name) {
        if (maskKey(c.name) !== maskKey(r.name) && renamesLeft(renames, now) <= 0) return { ok: false, error: 'mask_renames' };
        if (this.sql.exec('SELECT 1 FROM masks WHERE name_key = ? AND num = ? AND device != ?', maskKey(c.name), r.num, device).toArray().length) return { ok: false, error: 'mask_taken' };
        if (maskKey(c.name) !== maskKey(r.name)) renames = [...renames.filter((t) => now - t < 86400000), now];
        this.sql.exec('UPDATE masks SET name = ?, name_key = ?, renames = ? WHERE device = ?', c.name, maskKey(c.name), JSON.stringify(renames), device);
      }
    }
    if (ch.avatar !== undefined || ch.color !== undefined) this.sql.exec('UPDATE masks SET avatar = ?, color = ? WHERE device = ?', ch.avatar ?? r.avatar, ch.color ?? r.color, device);
    if (ch.bio !== undefined) { const b = cleanBio(ch.bio, extraTerms); if (!b.ok) return { ok: false, error: b.code }; this.sql.exec('UPDATE masks SET bio = ? WHERE device = ?', b.bio, device); }
    return { ok: true, mask: this.maskOut(this.maskRow(device)) };
  }
  /** "SilentTiger#4821" → the device behind it (never leaves the server), or null. */
  /** Group invites: at most LIMITS.invitesPerHour per device per hour. → true if this one is allowed (and counted). */
  inviteHit(device: string) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS invite_rate (device TEXT NOT NULL, at INTEGER NOT NULL)');
    const now = Date.now();
    this.sql.exec('DELETE FROM invite_rate WHERE at < ?', now - 3600 * 1000);
    const n = (this.sql.exec('SELECT COUNT(*) AS n FROM invite_rate WHERE device = ?', device).toArray()[0] as any).n;
    if (n >= 10) return false;
    this.sql.exec('INSERT INTO invite_rate (device, at) VALUES (?, ?)', device, now);
    return true;
  }
  // ── one identity per device (stranger-core/account.js) ──
  knownDevice(device: string) { return this.sql.exec('SELECT 1 FROM devices WHERE device = ? UNION SELECT 1 FROM masks WHERE device = ?', device, device).toArray().length > 0; }
  named(device: string) { const r = this.sql.exec('SELECT handle, code FROM masks WHERE device = ?', device).toArray()[0] as any; return !!(r && r.handle && r.handle !== r.code); }
  moveStart(device: string) {
    const now = Date.now();
    this.sql.exec('DELETE FROM moves WHERE exp < ? OR device = ?', now, device);
    for (let i = 0; i < 10; i++) { const code = newMoveCode(); try { this.sql.exec('INSERT INTO moves (code, device, exp) VALUES (?, ?, ?)', code, device, now + MOVE.ttlMs); return { code, exp: now + MOVE.ttlMs }; } catch (_) { /* taken: another */ } }
    return null;
  }
  mvGc() { const now = Date.now(); this.sql.exec('DELETE FROM mv_chunk WHERE lookup IN (SELECT lookup FROM mv_blob WHERE exp < ?)', now); this.sql.exec('DELETE FROM mv_blob WHERE exp < ?', now); }
  /** the old app uploads chunk idx of total (resumable: the same chunk again just replaces it) */
  mvPut(device: string, lookup: string, idx: number, total: number, data: string) {
    this.mvGc();
    const b = this.sql.exec('SELECT device, total, claim FROM mv_blob WHERE lookup = ?', lookup).toArray()[0] as any;
    if (!b) { this.sql.exec('DELETE FROM mv_chunk WHERE lookup = ?', lookup); this.sql.exec('INSERT INTO mv_blob (lookup, device, total, exp) VALUES (?, ?, ?, ?)', lookup, device, total, Date.now() + MOVE.ttlMs); }
    else if (b.device !== device || b.total !== total || b.claim) return { ok: false, error: 'taken' };
    this.sql.exec('INSERT INTO mv_chunk (lookup, idx, data) VALUES (?, ?, ?) ON CONFLICT (lookup, idx) DO UPDATE SET data = excluded.data', lookup, idx, data);
    return { ok: true, have: this.mvHave(lookup) };
  }
  mvHave(lookup: string) { return this.sql.exec('SELECT idx FROM mv_chunk WHERE lookup = ? ORDER BY idx', lookup).toArray().map((r: any) => Number(r.idx)); }
  mvStatus(device: string, lookup: string) {
    this.mvGc(); const b = this.sql.exec('SELECT device, total, exp, claim FROM mv_blob WHERE lookup = ?', lookup).toArray()[0] as any;
    if (!b || b.device !== device) return { ok: false, error: 'gone' };
    return { ok: true, total: b.total, have: this.mvHave(lookup), exp: b.exp, claimed: !!b.claim };
  }
  /** the new app downloads: the first one to ask claims it (claim token); only that app may read the rest — single use */
  mvGet(lookup: string, idx: number, claim: string) {
    this.mvGc();
    const b = this.sql.exec('SELECT total, claim FROM mv_blob WHERE lookup = ?', lookup).toArray()[0] as any;
    if (!b) return { ok: false, error: 'bad_code' };
    if (b.claim && b.claim !== claim) return { ok: false, error: 'bad_code' };
    const have = this.mvHave(lookup);
    if (have.length < b.total) return { ok: false, error: 'not_ready', have: have.length, total: b.total };
    let tok = b.claim;
    if (!tok) { tok = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''); this.sql.exec('UPDATE mv_blob SET claim = ? WHERE lookup = ?', tok, lookup); }
    const c = this.sql.exec('SELECT data FROM mv_chunk WHERE lookup = ? AND idx = ?', lookup, idx).toArray()[0] as any;
    return c ? { ok: true, total: b.total, claim: tok, data: String(c.data) } : { ok: false, error: 'bad' };
  }
  /** done (or given up by the old app): the encrypted chunks are deleted */
  mvDone(lookup: string, claim: string, device: string) {
    const b = this.sql.exec('SELECT device, claim FROM mv_blob WHERE lookup = ?', lookup).toArray()[0] as any;
    if (!b || !((b.claim && b.claim === claim) || b.device === device)) return { ok: false };
    this.sql.exec('DELETE FROM mv_chunk WHERE lookup = ?', lookup); this.sql.exec('DELETE FROM mv_blob WHERE lookup = ?', lookup);
    return { ok: true };
  }
  /** "Continue with Google": an HMAC of Google's account number → the device id of the account it keeps (nothing else) */
  gidGet(k: string) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS gid (k TEXT PRIMARY KEY, device TEXT NOT NULL, at INTEGER NOT NULL)');
    return (this.sql.exec('SELECT device FROM gid WHERE k = ?', k).toArray()[0]?.device as string) || null;
  }
  gidSet(k: string, device: string) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS gid (k TEXT PRIMARY KEY, device TEXT NOT NULL, at INTEGER NOT NULL)');
    this.sql.exec('INSERT INTO gid (k, device, at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET device = excluded.device, at = excluded.at', k, device, Date.now());
  }
  gidOf(device: string) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS gid (k TEXT PRIMARY KEY, device TEXT NOT NULL, at INTEGER NOT NULL)');
    return this.sql.exec('SELECT 1 FROM gid WHERE device = ?', device).toArray().length > 0;
  }
  moveClaim(code: string) {   // one time: the code is gone after this, used or not
    const r = this.sql.exec('SELECT device FROM moves WHERE code = ? AND exp >= ?', code, Date.now()).toArray()[0] as any;
    this.sql.exec('DELETE FROM moves WHERE code = ?', code);
    return r ? String(r.device) : null;
  }
  resolveMask(name: string, num: number) { return (this.sql.exec('SELECT device FROM masks WHERE name_key = ? AND num = ? AND seen >= ?', maskKey(name), num, relCut()).toArray()[0]?.device as string) || null; }
  /** is this link owner still around (opened the app within NAME_RELEASE_DAYS)? — old visitor threads of a released name are closed */
  ownerActive(device: string) { return this.sql.exec('SELECT 1 FROM masks WHERE device = ? AND seen >= ?', device, relCut()).toArray().length > 0; }

  /** "How was this chat?" — one rating per person per chat. Three 👎 from different people in 24 h → a review item. */
  rate(r: { rater: string; chat: string; target: string; targetPub: string; targetIph: string; up: boolean }) {
    const now = Date.now();
    if (r.rater === r.target) return { ok: false };
    try { this.sql.exec('INSERT INTO ratings (rater, chat, target, up, at) VALUES (?, ?, ?, ?, ?)', r.rater, r.chat, r.target, r.up ? 1 : 0, now); }
    catch (_) { return { ok: false, error: 'already_rated' }; }
    let flagged = false;
    if (!r.up) {
      const downs = this.sql.exec('SELECT rater, at FROM ratings WHERE target = ? AND up = 0 AND at > ?', r.target, now - RATING_WINDOW_MS).toArray() as any[];
      const open = this.sql.exec("SELECT 1 FROM reports WHERE target = ? AND reason = 'low_ratings' AND at > ?", r.target, now - RATING_WINDOW_MS).toArray().length;
      if (shouldFlagRatings(downs, now) && !open) {
        this.sql.exec('INSERT INTO reports (at, reporter, target, target_pub, target_iph, target_mask, context, reason, transcript) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          now, 'ratings', r.target, r.targetPub, r.targetIph, this.maskOutOrNull(r.target), '3 thumbs-down ratings in 24 h (1-to-1 chats)', 'low_ratings', '[]');
        flagged = true;
      }
    }
    this.ensureAlarm();
    return { ok: true, flagged };
  }

  /** Called on every new socket / API call: ban state, first-seen (recorded now if new) and the device's Mask. */
  check(device: string, iph: string, lang = 'en') {
    const now = Date.now();
    const bans = this.sql.exec('SELECT until, reason, kind FROM bans WHERE device = ? OR (iph = ? AND iph != \'\') ORDER BY at DESC', device, iph).toArray() as any[];
    const active = bans.find((b) => banActive({ until: b.until }, now));
    let first = this.sql.exec('SELECT first_seen FROM devices WHERE device = ?', device).toArray()[0]?.first_seen as number | undefined;
    if (!first) { first = now; this.sql.exec('INSERT OR IGNORE INTO devices (device, first_seen) VALUES (?, ?)', device, now); }
    this.ensureAlarm();
    const mask = active ? null : this.mask(device, lang);
    if (mask) this.sql.exec('UPDATE masks SET seen = ? WHERE device = ? AND seen < ?', now, device, now - 86400000);
    this.sql.exec('CREATE TABLE IF NOT EXISTS bot_flags (device TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL)');
    const botFlag = this.sql.exec('SELECT 1 FROM bot_flags WHERE device = ? AND at > ?', device, now - 30 * 86400000).toArray().length > 0;
    return { banned: !!active, until: active ? active.until : null, kind: active ? active.kind : null, firstSeen: first, mask, botFlag };
  }

  /** A call report: metadata only (when, why, the two friend keys) — calls are peer-to-peer, there is no audio to keep. */
  callReport(r: { reporter: string; target: string; reason: string }) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS call_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, reporter TEXT, target TEXT, reason TEXT)');
    const dup = this.sql.exec('SELECT 1 FROM call_reports WHERE reporter = ? AND target = ? AND at > ?', r.reporter, r.target, Date.now() - 600000).toArray().length;
    if (!dup) this.sql.exec('INSERT INTO call_reports (at, reporter, target, reason) VALUES (?, ?, ?, ?)', Date.now(), r.reporter, r.target, r.reason);
    return { saved: !dup };
  }
  listCallReports(limit = 100) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS call_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, reporter TEXT, target TEXT, reason TEXT)');
    return this.sql.exec('SELECT id, at, reporter, target, reason FROM call_reports WHERE at > ? ORDER BY at DESC LIMIT ?', Date.now() - 30 * 86400000, limit).toArray();
  }
  /** A report → saved with its transcript; suspends the target when 3 different people reported it within 24 h. */
  report(r: ReportIn) {
    const now = Date.now();
    if (r.reporter === r.target) return { saved: false, suspended: false };
    // one report per reporter per target per 10 minutes (no flooding the queue)
    const dup = this.sql.exec('SELECT 1 FROM reports WHERE reporter = ? AND target = ? AND at > ?', r.reporter, r.target, now - 600000).toArray().length;
    if (!dup) {
      this.sql.exec('INSERT INTO reports (at, reporter, target, target_pub, target_iph, target_mask, context, reason, transcript, room) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        now, r.reporter, r.target, r.targetPub, r.targetIph, r.targetMask || this.maskOutOrNull(r.target), r.context, r.reason, JSON.stringify(r.transcript.slice(-60)), r.room || null);
    }
    // "This is a bot 🤖": 3 bot reports from different devices in 24 h → a hard human check (fresh Turnstile every 10 min);
    // flagged again later → a 24 h block. Bot reports don't count toward the ordinary 3-report suspension.
    if (r.reason === 'bot') {
      this.sql.exec('CREATE TABLE IF NOT EXISTS bot_flags (device TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL)');
      const bots = this.sql.exec("SELECT COUNT(DISTINCT reporter) AS n FROM reports WHERE target = ? AND at > ? AND reason = 'bot'", r.target, now - AUTO_SUSPEND_WINDOW_MS).toArray()[0] as any;
      const flag = this.sql.exec('SELECT n, at FROM bot_flags WHERE device = ?', r.target).toArray()[0] as any;
      if (Number(bots.n) >= 3 && !(flag && now - flag.at < AUTO_SUSPEND_WINDOW_MS)) {
        const n = (flag ? Number(flag.n) : 0) + 1;
        this.sql.exec('INSERT INTO bot_flags (device, n, at) VALUES (?, ?, ?) ON CONFLICT(device) DO UPDATE SET n = excluded.n, at = excluded.at', r.target, n, now);
        if (n >= 2) this.sql.exec('INSERT INTO bans (device, iph, until, reason, at, kind) VALUES (?, ?, ?, ?, ?, ?)', r.target, r.targetIph, now + 86400000, 'bot: reported as a bot again', now, 'bot');
      }
      this.ensureAlarm();
      return { saved: !dup, suspended: false };
    }
    const recent = this.sql.exec("SELECT reporter, at FROM reports WHERE target = ? AND at > ? AND reason NOT IN ('low_ratings', 'bot')", r.target, now - AUTO_SUSPEND_WINDOW_MS).toArray() as any[];
    let suspended = false;
    if (shouldSuspend(recent, now)) {
      const already = this.sql.exec("SELECT 1 FROM bans WHERE device = ? AND (until IS NULL OR until > ?)", r.target, now).toArray().length;
      if (!already) this.sql.exec('INSERT INTO bans (device, iph, until, reason, at, kind) VALUES (?, ?, ?, ?, ?, ?)', r.target, r.targetIph, now + AUTO_SUSPEND_MS, 'auto: 3 reports in 24h', now, 'auto');
      suspended = true;
    }
    this.ensureAlarm();
    return { saved: !dup, suspended };
  }

  // ── admin ──
  listReports(status = 'open', limit = 100) {
    const rows = this.sql.exec('SELECT id, at, target, target_pub, target_mask, context, reason, transcript, status, (SELECT COUNT(DISTINCT reporter) FROM reports r2 WHERE r2.target = reports.target AND r2.at > ?) AS reporters FROM reports WHERE status = ? ORDER BY at DESC LIMIT ?',
      Date.now() - AUTO_SUSPEND_WINDOW_MS, status, Math.min(500, limit)).toArray() as any[];
    // the admin sees the reported person's public key, never the raw device id
    return rows.map((r) => ({ ...r, target: undefined, target_pub: r.target_pub, target_mask: r.target_mask || this.maskOutOrNull(r.target), transcript: JSON.parse(r.transcript || '[]') }));
  }
  listBans() {
    const now = Date.now();
    return (this.sql.exec('SELECT b.id, b.until, b.reason, b.at, b.kind, b.device, (SELECT target_pub FROM reports WHERE target = b.device ORDER BY at DESC LIMIT 1) AS pub FROM bans b WHERE b.until IS NULL OR b.until > ? ORDER BY b.at DESC LIMIT 200', now).toArray() as any[])
      .map((b) => ({ ...b, device: undefined, mask: b.device ? this.maskOutOrNull(b.device) : null }));
  }
  /** Ban the person behind a report (device + hashed IP) for 7 days or permanently. */
  banFromReport(reportId: number, duration: '7d' | 'permanent', reason = 'admin') {
    const r = this.sql.exec('SELECT target, target_iph, target_pub FROM reports WHERE id = ?', reportId).toArray()[0] as any;
    if (r) this.purgeRooms(r.target, r.target_pub);   // a banned person's group chat messages disappear at once
    if (!r) return { ok: false, error: 'no such report' };
    const ms = BAN_DURATIONS[duration];
    const until = ms === null || ms === undefined ? null : Date.now() + ms;
    this.sql.exec('INSERT INTO bans (device, iph, until, reason, at, kind) VALUES (?, ?, ?, ?, ?, ?)', r.target, r.target_iph || '', until, reason, Date.now(), duration);
    // tell the people who reported them that action was taken (who / what is never said)
    const reporters = (this.sql.exec("SELECT DISTINCT reporter FROM reports WHERE target = ? AND status = 'open' AND reporter != 'ratings'", r.target).toArray() as any[]).map((x) => x.reporter as string);
    this.sql.exec("UPDATE reports SET status = 'actioned' WHERE target = ? AND status = 'open'", r.target);
    this.ctx.waitUntil((async () => {
      for (const dev of reporters) { const f = await friendKey(this.env.HMAC_SECRET, dev); await this.env.FRIEND.get(this.env.FRIEND.idFromName(f)).notice({ kind: 'report_action' }).catch(() => {}); }
    })());
    return { ok: true, until };
  }
  /** remove someone's stored messages from every group chat they were reported in */
  purgeRooms(target: string, pub: string) {
    const rooms = (this.sql.exec("SELECT DISTINCT room FROM reports WHERE target = ? AND room IS NOT NULL AND room != ''", target).toArray() as any[]).map((x) => x.room as string);
    for (const room of rooms) this.ctx.waitUntil((this.env.CHATROOM.get(this.env.CHATROOM.idFromName(room)) as any).purge(pub).catch(() => 0));
  }
  /** a ban without a chat report (Midnight Confession admin queue: "ban device") */
  banDirect(device: string, iph: string, duration: '7d' | 'permanent', reason = 'confession') {
    if (!device) return { ok: false, error: 'no device' };
    const ms = BAN_DURATIONS[duration];
    const until = ms === null || ms === undefined ? null : Date.now() + ms;
    this.sql.exec('INSERT INTO bans (device, iph, until, reason, at, kind) VALUES (?, ?, ?, ?, ?, ?)', device, iph || '', until, reason, Date.now(), duration);
    return { ok: true, until };
  }
  unban(banId: number) { this.sql.exec('DELETE FROM bans WHERE id = ?', banId); return { ok: true }; }
  dismiss(reportId: number) { this.sql.exec("UPDATE reports SET status = 'dismissed' WHERE id = ?", reportId); return { ok: true }; }
  /** "This is wrong? Tell us" on a blocked message: only the rule and the matched part (digits masked) — never the message, never who */
  filterFeedback(rule: string, match: string) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS filter_fb (rule TEXT NOT NULL, match TEXT NOT NULL, n INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY (rule, match))');
    this.sql.exec('INSERT INTO filter_fb (rule, match, n, last) VALUES (?, ?, 1, ?) ON CONFLICT(rule, match) DO UPDATE SET n = n + 1, last = excluded.last', rule, match, Date.now());
    this.sql.exec('DELETE FROM filter_fb WHERE rowid NOT IN (SELECT rowid FROM filter_fb ORDER BY last DESC LIMIT 1000)');
    return { ok: true };
  }
  listFilterFeedback() {
    this.sql.exec('CREATE TABLE IF NOT EXISTS filter_fb (rule TEXT NOT NULL, match TEXT NOT NULL, n INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY (rule, match))');
    return this.sql.exec('SELECT rule, match, n, last FROM filter_fb ORDER BY n DESC, last DESC LIMIT 300').toArray();
  }
  /** admin stats (counts only): reports + new devices per day, links with a name now / released, the growth counters */
  statsCounts(days = 14) {
    const from = Date.now() - days * 86400000, d = (col: string, table: string) => Object.fromEntries((this.sql.exec(`SELECT substr(datetime(${col} / 1000, 'unixepoch'), 1, 10) AS day, COUNT(*) AS n FROM ${table} WHERE ${col} > ? GROUP BY day`, from).toArray() as any[]).map((r) => [r.day, r.n]));
    const one = (q: string, ...a: any[]) => (this.sql.exec(q, ...a).toArray()[0] as any)?.n || 0, cut = relCut();
    const ctr = this.sql.exec('SELECT k, day, n FROM counters WHERE day >= ?', new Date(from).toISOString().slice(0, 10)).toArray() as any[];
    const counters: Record<string, Record<string, number>> = {};
    for (const r of ctr) (counters[r.day] = counters[r.day] || {})[r.k] = r.n;
    return { reports: d('at', 'reports'), newDevices: d('first_seen', 'devices'), counters,
      namedLinks: one('SELECT COUNT(*) AS n FROM masks WHERE handle IS NOT NULL AND seen >= ?', cut), released: one('SELECT COUNT(*) AS n FROM masks WHERE handle IS NOT NULL AND seen < ?', cut),
      devices: one('SELECT COUNT(*) AS n FROM devices') };
  }
  counts() {
    const now = Date.now();
    const one = (q: string, ...a: any[]) => (this.sql.exec(q, ...a).toArray()[0] as any)?.n || 0;
    return { openReports: one("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'"), activeBans: one('SELECT COUNT(*) AS n FROM bans WHERE until IS NULL OR until > ?', now),
      reports24h: one('SELECT COUNT(*) AS n FROM reports WHERE at > ?', now - 86400000) };
  }

  // ── housekeeping: reports older than 30 days, expired bans, devices not seen for 60 days ──
  ensureAlarm() {
    this.ctx.storage.getAlarm().then((a) => { if (!a) this.ctx.storage.setAlarm(Date.now() + 6 * 3600 * 1000); });
  }
  async alarm() {
    const now = Date.now();
    this.sql.exec('DELETE FROM reports WHERE at < ?', now - REPORT_KEEP_MS);
    this.sql.exec('DELETE FROM bans WHERE until IS NOT NULL AND until < ?', now);
    this.sql.exec('DELETE FROM devices WHERE first_seen < ?', now - 60 * 86400000);
    this.sql.exec('DELETE FROM ratings WHERE at < ?', now - 7 * 86400000);
    if (NAME_RELEASE_ON) this.sql.exec('DELETE FROM masks WHERE seen < ?', now - 365 * 86400000);   // (paused with name release: no name is deleted)
    try { this.sql.exec('DELETE FROM gday WHERE day < ?', new Date(now - 3 * 86400000).toISOString().slice(0, 10)); } catch (_) { /* no games yet */ }   // a Mask unused for a year frees its name
    await this.ctx.storage.setAlarm(now + 6 * 3600 * 1000);
  }
}
