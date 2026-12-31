// Stranger overflow server — SQLite (node:sqlite, built into Node 22+; no native build step).
// Stores: reports (with that transcript, 30 days), bans, device first-seen, friend lists / requests / invites / push
// subscription / online setting. Never chat messages.
import { DatabaseSync } from 'node:sqlite';
import { LC, NAME_RELEASE_DAYS, NAME_RELEASE_ON } from '../../stranger-core/linkchat.js';
import { randomMask, randomMaskNumber, maskKey, maskId, cleanMaskName, cleanBio, renamesLeft, validAvatar, validColor, newLinkCode, cleanHandle, handleShape, handleNextAt, handleIdeas } from '../../stranger-core/masks.js';
import { AMSG, okMsgId, okSealed, okPub, addInboxKey } from '../../stranger-core/amsg.js';
import { applyAwards, rankOf, nextRank, bdWeek, isGameNight, gameNightLeft, GP } from '../../stranger-core/gamepoints.js';
import { shouldSuspend, banActive, shouldFlagRatings, REPORT_KEEP_MS, AUTO_SUSPEND_MS, AUTO_SUSPEND_WINDOW_MS, BAN_DURATIONS, RATING_WINDOW_MS } from '../../stranger-core/moderation.js';

export function openStore(file = ':memory:') {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, reporter TEXT NOT NULL, target TEXT NOT NULL,
      target_pub TEXT, target_iph TEXT, context TEXT, reason TEXT, transcript TEXT, status TEXT NOT NULL DEFAULT 'open');
    CREATE INDEX IF NOT EXISTS reports_target ON reports (target, at);
    CREATE TABLE IF NOT EXISTS bans (id INTEGER PRIMARY KEY AUTOINCREMENT, device TEXT, iph TEXT, until INTEGER, reason TEXT, at INTEGER NOT NULL, kind TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS devices (device TEXT PRIMARY KEY, first_seen INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS friends (owner TEXT NOT NULL, friend TEXT NOT NULL, nick TEXT, emoji TEXT, hue INTEGER, since INTEGER NOT NULL, PRIMARY KEY (owner, friend));
    CREATE TABLE IF NOT EXISTS requests (owner TEXT NOT NULL, sender TEXT NOT NULL, nick TEXT, emoji TEXT, hue INTEGER, at INTEGER NOT NULL, PRIMARY KEY (owner, sender));
    CREATE TABLE IF NOT EXISTS invites (owner TEXT NOT NULL, code TEXT PRIMARY KEY, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS kv (owner TEXT NOT NULL, k TEXT NOT NULL, v TEXT, PRIMARY KEY (owner, k));
    CREATE TABLE IF NOT EXISTS gmsg (room TEXT NOT NULL, id TEXT NOT NULL, at INTEGER NOT NULL, from_pub TEXT NOT NULL, nick TEXT, emoji TEXT, hue INTEGER,
      text TEXT, sticker TEXT, re TEXT, reacts TEXT NOT NULL DEFAULT '{}', PRIMARY KEY (room, id));
    CREATE INDEX IF NOT EXISTS gmsg_room_at ON gmsg (room, at);
    CREATE TABLE IF NOT EXISTS ratings (rater TEXT NOT NULL, chat TEXT NOT NULL, target TEXT NOT NULL, up INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (rater, chat));
    CREATE TABLE IF NOT EXISTS masks (device TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL, num INTEGER NOT NULL,
      avatar TEXT NOT NULL, color INTEGER NOT NULL, renames TEXT NOT NULL DEFAULT '[]', created INTEGER NOT NULL, seen INTEGER NOT NULL);
    CREATE UNIQUE INDEX IF NOT EXISTS masks_id ON masks (name_key, num);`);
  try { db.exec('ALTER TABLE reports ADD COLUMN target_mask TEXT'); } catch (_) { /* already there */ }
  try { db.exec("ALTER TABLE masks ADD COLUMN bio TEXT NOT NULL DEFAULT ''"); } catch (_) { /* already there */ }
  try { db.exec('ALTER TABLE masks ADD COLUMN code TEXT'); } catch (_) { /* already there */ }
  db.exec(`CREATE TABLE IF NOT EXISTS amsg (owner TEXT NOT NULL, id TEXT NOT NULL, at INTEGER NOT NULL, text TEXT NOT NULL, theme INTEGER NOT NULL, sender TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0,
      selfharm INTEGER NOT NULL DEFAULT 0, sender_dev TEXT NOT NULL DEFAULT '', sender_iph TEXT NOT NULL DEFAULT '', PRIMARY KEY (owner, id));
    CREATE TABLE IF NOT EXISTS amsg_block (owner TEXT NOT NULL, sender TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (owner, sender));
    CREATE TABLE IF NOT EXISTS amsg_log (sender TEXT NOT NULL, to_link TEXT NOT NULL, at INTEGER NOT NULL);`);
  try { db.exec("ALTER TABLE amsg ADD COLUMN e TEXT NOT NULL DEFAULT ''"); } catch (_) {}   // 💌 end-to-end encrypted (Jan 2027): the sealed message
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS masks_code ON masks (code)');
  try { db.exec('ALTER TABLE masks ADD COLUMN handle TEXT'); } catch (_) { /* already there */ }
  try { db.exec('ALTER TABLE masks ADD COLUMN handle_at INTEGER'); } catch (_) { /* already there */ }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS masks_handle ON masks (handle)');
  db.exec('CREATE TABLE IF NOT EXISTS counters (k TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (k, day))');
  // saved anonymous-link chats (the worker's LinkChatDO + each side's FriendDO list): encrypted messages only
  db.exec(`CREATE TABLE IF NOT EXISTS lchat (id TEXT PRIMARY KEY, meta TEXT NOT NULL, last INTEGER NOT NULL, read_o INTEGER NOT NULL DEFAULT 0, read_v INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS lmsg (seq INTEGER PRIMARY KEY AUTOINCREMENT, chat TEXT NOT NULL, id TEXT NOT NULL, side TEXT NOT NULL, e TEXT NOT NULL, n INTEGER NOT NULL, s TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (chat, id));
    CREATE TABLE IF NOT EXISTS lconv (owner TEXT NOT NULL, id TEXT NOT NULL, role TEXT NOT NULL, peer TEXT NOT NULL, src TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, last INTEGER NOT NULL, unread INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (owner, id));
    CREATE TABLE IF NOT EXISTS lc_block (owner TEXT NOT NULL, pub TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (owner, pub));
    CREATE TABLE IF NOT EXISTS lrep (chat TEXT NOT NULL, rep TEXT NOT NULL, side TEXT NOT NULL, seen INTEGER NOT NULL, PRIMARY KEY (chat, rep, side));
    CREATE TABLE IF NOT EXISTS ldlv (chat TEXT NOT NULL, seq INTEGER NOT NULL, rep TEXT NOT NULL, PRIMARY KEY (chat, seq, rep));`);
  // Guess Me name release (worker: ModerationDO): no app open for NAME_RELEASE_DAYS → the name is free, its old link inactive
  const relCut = () => (NAME_RELEASE_ON ? Date.now() - NAME_RELEASE_DAYS * 86400000 : 0);   // (paused)
  const q = (sql) => db.prepare(sql);
  const giveCode = (device) => { for (let i = 0; i < 20; i++) { const c = newLinkCode(); if (q('SELECT 1 FROM masks WHERE handle = ?').get(c)) continue; try { q('UPDATE masks SET code = ? WHERE device = ? AND code IS NULL').run(c, device); return c; } catch (_) {} } return null; };
  const maskRow = (device) => { const r = q('SELECT name, num, avatar, color, renames, bio, created, code, handle, handle_at FROM masks WHERE device = ?').get(device); if (r && !r.code) r.code = giveCode(device); return r; };
  const maskOut = (r) => ({ name: r.name, num: r.num, id: maskId(r.name, r.num), code: r.code || null, handle: r.handle || r.code || null, handleNext: handleNextAt(r.handle_at), avatar: r.avatar, color: r.color, bio: r.bio || '', since: r.created, renamesLeft: renamesLeft(JSON.parse(r.renames || '[]')) });
  const card = (r) => (r ? { id: maskId(r.name, r.num), name: r.name, num: r.num, avatar: r.avatar, color: r.color, bio: r.bio || '', code: r.code, handle: r.handle || r.code } : null);
  const S = {
    db,
    // ── group chat history (24 h; same as the worker's group objects) ──
    storeLine(room, l) { q('INSERT OR IGNORE INTO gmsg (room, id, at, from_pub, nick, emoji, hue, text, sticker, re) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(room, l.id, l.at, l.from, l.nick ?? null, l.emoji ?? null, l.hue ?? null, l.text ?? null, l.sticker ?? null, l.re ?? null); },
    lines(room, limit = 100, before = Date.now() + 1) {
      return q('SELECT * FROM gmsg WHERE room = ? AND at > ? AND at < ? ORDER BY at DESC LIMIT ?').all(room, Date.now() - 24 * 3600 * 1000, before, limit).reverse()
        .map((r) => ({ id: r.id, at: r.at, from: r.from_pub, nick: r.nick, emoji: r.emoji, hue: r.hue, ...(r.sticker ? { sticker: r.sticker } : { text: r.text }), ...(r.re ? { re: r.re } : {}), reacts: JSON.parse(r.reacts || '{}') }));
    },
    react(room, id, emoji, d = 1) { const r = q('SELECT reacts FROM gmsg WHERE room = ? AND id = ?').get(room, id); if (r) { const o = JSON.parse(r.reacts || '{}'); o[emoji] = Math.max(0, (o[emoji] || 0) + d); if (!o[emoji]) delete o[emoji]; q('UPDATE gmsg SET reacts = ? WHERE room = ? AND id = ?').run(JSON.stringify(o), room, id); } },
    purge(pub, room) { return room ? q('DELETE FROM gmsg WHERE from_pub = ? AND room = ?').run(pub, room).changes : q('DELETE FROM gmsg WHERE from_pub = ?').run(pub).changes; },
    clearRoom(room) { q('DELETE FROM gmsg WHERE room = ?').run(room); },
    // ── Mask IDs (same rules as the worker's ModerationDO) ──
    mask(device, lang = 'en') {
      let r = maskRow(device);
      for (let i = 0; i < 40 && !r; i++) {
        const m = randomMask(i > 20 ? (lang === 'bn' ? 'en' : 'bn') : lang), num = randomMaskNumber(), now = Date.now();
        try { q('INSERT INTO masks (device, name, name_key, num, avatar, color, created, seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(device, m.name, maskKey(m.name), num, m.avatar, m.color, now, now); r = maskRow(device); } catch (_) {}
      }
      return maskOut(r);
    },
    updateMask(device, ch, extraTerms = []) {
      S.mask(device);
      const r = maskRow(device), now = Date.now();
      let renames = JSON.parse(r.renames || '[]');
      if (ch.avatar !== undefined && !validAvatar(ch.avatar)) return { ok: false, error: 'bad_avatar' };
      if (ch.color !== undefined && !validColor(ch.color)) return { ok: false, error: 'bad_color' };
      if (ch.name !== undefined && ch.name !== r.name) {
        const c = cleanMaskName(ch.name, extraTerms);
        if (!c.ok) return { ok: false, error: c.code };
        if (c.name !== r.name) {
          if (maskKey(c.name) !== maskKey(r.name) && renamesLeft(renames, now) <= 0) return { ok: false, error: 'mask_renames' };
          if (q('SELECT 1 FROM masks WHERE name_key = ? AND num = ? AND device != ?').get(maskKey(c.name), r.num, device)) return { ok: false, error: 'mask_taken' };
          if (maskKey(c.name) !== maskKey(r.name)) renames = [...renames.filter((t) => now - t < 86400000), now];
          q('UPDATE masks SET name = ?, name_key = ?, renames = ? WHERE device = ?').run(c.name, maskKey(c.name), JSON.stringify(renames), device);
        }
      }
      if (ch.bio !== undefined) { const b = cleanBio(ch.bio, extraTerms); if (!b.ok) return { ok: false, error: b.code }; q('UPDATE masks SET bio = ? WHERE device = ?').run(b.bio, device); }
      if (ch.avatar !== undefined || ch.color !== undefined) q('UPDATE masks SET avatar = ?, color = ? WHERE device = ?').run(ch.avatar ?? r.avatar, ch.color ?? r.color, device);
      return { ok: true, mask: maskOut(maskRow(device)) };
    },
    maskPublic(name, num) { const r = q('SELECT name, num, avatar, color, bio, code, handle, device FROM masks WHERE name_key = ? AND num = ?').get(maskKey(name), num); if (!r) return null; const code = r.code || giveCode(r.device); return { id: maskId(r.name, r.num), avatar: r.avatar, color: r.color, bio: r.bio || '', code, handle: r.handle || code }; },
    // ── G7 game points (same rules as the worker's ModerationDO) ──
    gamePoints(res) {
      db.exec('CREATE TABLE IF NOT EXISTS gpts (dev TEXT PRIMARY KEY, nick TEXT NOT NULL, total INTEGER NOT NULL, week TEXT NOT NULL, wpts INTEGER NOT NULL, games INTEGER NOT NULL, wins INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS gday (k TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (k, day));');
      const day = String(res.day || '');
      return applyAwards(res, {
        get: (dev) => q('SELECT * FROM gpts WHERE dev = ?').get(dev),
        put: (r) => q('INSERT INTO gpts (dev, nick, total, week, wpts, games, wins) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (dev) DO UPDATE SET nick = excluded.nick, total = excluded.total, week = excluded.week, wpts = excluded.wpts, games = excluded.games, wins = excluded.wins').run(r.dev, String(r.nick).slice(0, 40), r.total, r.week, r.wpts, r.games, r.wins),
        dayGet: (k) => Number((q('SELECT n FROM gday WHERE k = ? AND day = ?').get(k, day) || {}).n || 0),
        dayAdd: (k, n) => q('INSERT INTO gday (k, day, n) VALUES (?, ?, ?) ON CONFLICT (k, day) DO UPDATE SET n = n + excluded.n').run(k, day, n),
      });
    },
    gameBoard(device, now = Date.now()) {
      db.exec('CREATE TABLE IF NOT EXISTS gpts (dev TEXT PRIMARY KEY, nick TEXT NOT NULL, total INTEGER NOT NULL, week TEXT NOT NULL, wpts INTEGER NOT NULL, games INTEGER NOT NULL, wins INTEGER NOT NULL)');
      const week = bdWeek(now);
      const row = (r, i, pts) => ({ place: i + 1, name: r.name || String(r.nick || '').replace(/#\d+$/, ''), num: r.num ?? null, avatar: r.avatar || null, color: r.color ?? null, pts, rank: rankOf(r.total).id, me: r.dev === device });
      const sel = 'SELECT g.*, m.name, m.num, m.avatar, m.color FROM gpts g LEFT JOIN masks m ON m.device = g.dev ';
      const weekly = q(sel + 'WHERE g.week = ? AND g.wpts > 0 ORDER BY g.wpts DESC, g.total DESC LIMIT ?').all(week, GP.boardSize).map((r, i) => row(r, i, r.wpts));
      const all = q(sel + 'WHERE g.total > 0 ORDER BY g.total DESC LIMIT ?').all(GP.boardSize).map((r, i) => row(r, i, r.total));
      const mine = q('SELECT * FROM gpts WHERE dev = ?').get(device);
      let me = { total: 0, wpts: 0, games: 0, wins: 0, rank: rankOf(0).id, next: nextRank(0) };
      if (mine) {
        const wpts = mine.week === week ? mine.wpts : 0;
        const wplace = wpts > 0 ? 1 + Number(q('SELECT COUNT(*) AS n FROM gpts WHERE week = ? AND wpts > ?').get(week, wpts).n) : null;
        me = { total: mine.total, wpts, games: mine.games, wins: mine.wins, rank: rankOf(mine.total).id, next: nextRank(mine.total), wplace };
      }
      return { week: weekly, all, me, night: isGameNight(now), nightLeft: gameNightLeft(now) };
    },
    maskByCode(code) { return card(q('SELECT name, num, avatar, color, bio, code, handle FROM masks WHERE code = ? AND seen >= ?').get(code, relCut())); },
    maskByHandle(h) { if (!handleShape(h)) return null; return card(q('SELECT name, num, avatar, color, bio, code, handle FROM masks WHERE handle = ? AND seen >= ?').get(h, relCut()) || q('SELECT name, num, avatar, color, bio, code, handle FROM masks WHERE code = ? AND seen >= ?').get(h, relCut())); },
    /** same as the worker's ModerationDO.setHandle */
    handleSuggest(device, raw, extraTerms = [], seed = 0) {
      const r = maskRow(device), out = [];
      for (const x of handleIdeas(raw || (r && r.name) || '', seed)) {
        if (out.length >= 4) break;
        if (!cleanHandle(x, extraTerms).ok) continue;
        if (q('SELECT 1 FROM masks WHERE (handle = ? OR code = ?) AND seen >= ?').get(x, x, relCut())) continue;
        out.push(x);
      }
      return out;
    },
    setHandle(device, raw, extraTerms = [], check = false, seed = 0) {
      S.mask(device);
      const r = maskRow(device), now = Date.now(), sug = () => S.handleSuggest(device, raw, extraTerms, seed);
      if (!String(raw || '').trim()) return { ok: false, error: 'handle_empty', suggestions: sug() };
      const c = cleanHandle(raw, extraTerms);
      if (!c.ok) return { ok: false, error: c.code, suggestions: check ? sug() : [] };
      const mine = c.handle === (r.handle || r.code);
      if (!mine && q('SELECT 1 FROM masks WHERE (handle = ? OR code = ?) AND device != ? AND seen >= ?').get(c.handle, c.handle, device, relCut())) return { ok: false, error: 'handle_taken', suggestions: sug() };
      if (check) return { ok: true, available: true, handle: c.handle, mine, next: 0 };
      if (mine) return { ok: true, mask: maskOut(r) };
      q('UPDATE masks SET handle = NULL WHERE handle = ? AND device != ? AND seen < ?').run(c.handle, device, relCut());   // a released name
      try { q('UPDATE masks SET handle = ?, handle_at = ? WHERE device = ?').run(c.handle, now, device); } catch (_) { return { ok: false, error: 'handle_taken', suggestions: sug() }; }
      return { ok: true, mask: maskOut(maskRow(device)), old: r.handle || r.code || null };
    },
    count(k) { const day = new Date().toISOString().slice(0, 10); q('INSERT INTO counters (k, day, n) VALUES (?, ?, 1) ON CONFLICT (k, day) DO UPDATE SET n = n + 1').run(String(k).slice(0, 40), day); },
    counters() { return q('SELECT k, day, n FROM counters ORDER BY day DESC, k').all(); },
    resolveMask(name, num) { const r = q('SELECT device FROM masks WHERE name_key = ? AND num = ? AND seen >= ?').get(maskKey(name), num, relCut()); return r ? r.device : null; },
    ownerActive(device) { return !!q('SELECT 1 FROM masks WHERE device = ? AND seen >= ?').get(device, relCut()); },
    /** tests only: pretend this device was last seen at `at` */
    setSeen(device, at) { q('UPDATE masks SET seen = ? WHERE device = ?').run(at, device); },
    maskIdOf(device) { const r = maskRow(device); return r ? maskId(r.name, r.num) : null; },
    /** "How was this chat?" — same rules as the worker's ModerationDO.rate */
    rate(r) {
      const now = Date.now();
      if (r.rater === r.target) return { ok: false };
      try { q('INSERT INTO ratings (rater, chat, target, up, at) VALUES (?, ?, ?, ?, ?)').run(r.rater, r.chat, r.target, r.up ? 1 : 0, now); } catch (_) { return { ok: false, error: 'already_rated' }; }
      let flagged = false;
      if (!r.up) {
        const downs = q('SELECT rater, at FROM ratings WHERE target = ? AND up = 0 AND at > ?').all(r.target, now - RATING_WINDOW_MS);
        const open = q("SELECT 1 FROM reports WHERE target = ? AND reason = 'low_ratings' AND at > ?").get(r.target, now - RATING_WINDOW_MS);
        if (shouldFlagRatings(downs, now) && !open) {
          q('INSERT INTO reports (at, reporter, target, target_pub, target_iph, context, reason, transcript) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .run(now, 'ratings', r.target, r.targetPub, r.targetIph || '', '3 thumbs-down ratings in 24 h (1-to-1 chats)', 'low_ratings', '[]');
          flagged = true;
        }
      }
      return { ok: true, flagged };
    },
    check(device, iph, lang = 'en') {
      const now = Date.now();
      const bans = q("SELECT until, kind FROM bans WHERE device = ? OR (iph = ? AND iph != '') ORDER BY at DESC").all(device, iph);
      const active = bans.find((b) => banActive({ until: b.until }, now));
      let row = q('SELECT first_seen FROM devices WHERE device = ?').get(device);
      if (!row) { q('INSERT OR IGNORE INTO devices (device, first_seen) VALUES (?, ?)').run(device, now); row = { first_seen: now }; }
      const mask = active ? null : S.mask(device, lang);
      if (mask) q('UPDATE masks SET seen = ? WHERE device = ? AND seen < ?').run(now, device, now - 86400000);
      const flag = S.kv('bot:' + device, 'flag');
      return { banned: !!active, until: active ? active.until : null, firstSeen: row.first_seen, mask, botFlag: !!flag && now - JSON.parse(flag).at < 30 * 86400000 };
    },
    report(r) {
      const now = Date.now();
      if (r.reporter === r.target) return { saved: false, suspended: false };
      const dup = q('SELECT 1 FROM reports WHERE reporter = ? AND target = ? AND at > ?').get(r.reporter, r.target, now - 600000);
      if (!dup) q('INSERT INTO reports (at, reporter, target, target_pub, target_iph, target_mask, context, reason, transcript) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(now, r.reporter, r.target, r.targetPub, r.targetIph || '', r.targetMask || S.maskIdOf(r.target) || '', r.context, r.reason, JSON.stringify(r.transcript.slice(-60)));
      if (r.reason === 'bot') {   // like ModerationDO: 3 bot reports (different devices, 24 h) → hard check; again → 24 h block
        const n = q("SELECT COUNT(DISTINCT reporter) AS n FROM reports WHERE target = ? AND at > ? AND reason = 'bot'").get(r.target, now - AUTO_SUSPEND_WINDOW_MS).n;
        const flag = JSON.parse(S.kv('bot:' + r.target, 'flag') || 'null');
        if (n >= 3 && !(flag && now - flag.at < AUTO_SUSPEND_WINDOW_MS)) {
          const times = (flag ? flag.n : 0) + 1;
          S.setKv('bot:' + r.target, 'flag', JSON.stringify({ n: times, at: now }));
          if (times >= 2) q('INSERT INTO bans (device, iph, until, reason, at, kind) VALUES (?, ?, ?, ?, ?, ?)').run(r.target, r.targetIph || '', now + 86400000, 'bot: reported as a bot again', now, 'bot');
        }
        return { saved: !dup, suspended: false };
      }
      const recent = q("SELECT reporter, at FROM reports WHERE target = ? AND at > ? AND reason NOT IN ('low_ratings', 'bot')").all(r.target, now - AUTO_SUSPEND_WINDOW_MS);
      let suspended = false;
      if (shouldSuspend(recent, now)) {
        if (!q('SELECT 1 FROM bans WHERE device = ? AND (until IS NULL OR until > ?)').get(r.target, now))
          q('INSERT INTO bans (device, iph, until, reason, at, kind) VALUES (?, ?, ?, ?, ?, ?)').run(r.target, r.targetIph || '', now + AUTO_SUSPEND_MS, 'auto: 3 reports in 24h', now, 'auto');
        suspended = true;
      }
      return { saved: !dup, suspended };
    },
    listReports(status = 'open') {
      return q('SELECT id, at, target_pub, target_mask, context, reason, transcript, status FROM reports WHERE status = ? ORDER BY at DESC LIMIT 100').all(status)
        .map((r) => ({ ...r, transcript: JSON.parse(r.transcript || '[]') }));
    },
    listBans() { return q('SELECT id, until, reason, at, kind, device FROM bans WHERE until IS NULL OR until > ? ORDER BY at DESC LIMIT 200').all(Date.now()).map((b) => ({ ...b, device: undefined, mask: b.device ? S.maskIdOf(b.device) : null })); },
    banFromReport(id, duration, reason = 'admin') {
      const r = q('SELECT target, target_iph FROM reports WHERE id = ?').get(id);
      if (!r) return { ok: false, error: 'no such report' };
      const ms = BAN_DURATIONS[duration], until = ms == null ? null : Date.now() + ms;
      q('INSERT INTO bans (device, iph, until, reason, at, kind) VALUES (?, ?, ?, ?, ?, ?)').run(r.target, r.target_iph || '', until, reason, Date.now(), duration);
      q("UPDATE reports SET status = 'actioned' WHERE target = ? AND status = 'open'").run(r.target);
      return { ok: true, until };
    },
    /** the people with an open report against the person behind report `id` (to tell them action was taken) */
    reportersOf(id) { const r = q('SELECT target FROM reports WHERE id = ?').get(id); return r ? q("SELECT DISTINCT reporter FROM reports WHERE target = ? AND status = 'open' AND reporter != 'ratings'").all(r.target).map((x) => x.reporter) : []; },
    banDirect(device, iph, duration, reason) {   // Midnight Confession admin queue ("ban device"), same as the worker
      const ms = BAN_DURATIONS[duration], until = ms === null || ms === undefined ? null : Date.now() + ms;
      q('INSERT INTO bans (device, iph, until, reason, at, kind) VALUES (?, ?, ?, ?, ?, ?)').run(device, iph || '', until, reason, Date.now(), duration);
      return { ok: true, until };
    },
    unban(id) { q('DELETE FROM bans WHERE id = ?').run(id); return { ok: true }; },
    dismiss(id) { q("UPDATE reports SET status = 'dismissed' WHERE id = ?").run(id); return { ok: true }; },
    counts() {
      const now = Date.now();
      return { openReports: q("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'").get().n,
        activeBans: q('SELECT COUNT(*) AS n FROM bans WHERE until IS NULL OR until > ?').get(now).n,
        reports24h: q('SELECT COUNT(*) AS n FROM reports WHERE at > ?').get(now - 86400000).n };
    },
    housekeeping() {
      const now = Date.now();
      q('DELETE FROM reports WHERE at < ?').run(now - REPORT_KEEP_MS);
      q('DELETE FROM bans WHERE until IS NOT NULL AND until < ?').run(now);
      q('DELETE FROM devices WHERE first_seen < ?').run(now - 60 * 86400000);
      q('DELETE FROM requests WHERE at < ?').run(now - 7 * 86400000);
      q('DELETE FROM invites WHERE at < ?').run(now - 7 * 86400000);
      q('DELETE FROM ratings WHERE at < ?').run(now - 7 * 86400000);
      q('DELETE FROM gmsg WHERE at < ?').run(now - 24 * 3600 * 1000);
      if (NAME_RELEASE_ON) q('DELETE FROM masks WHERE seen < ?').run(now - 365 * 86400000);   // (paused with name release)
    },
    // ── friends ──
    isFriend(owner, f) { return !!q('SELECT 1 FROM friends WHERE owner = ? AND friend = ?').get(owner, f); },
    friends(owner) { return q('SELECT friend, nick, emoji, hue, since FROM friends WHERE owner = ? ORDER BY since').all(owner); },
    requests(owner) { return q('SELECT sender AS friend, nick, emoji, hue, at FROM requests WHERE owner = ? AND at > ?').all(owner, Date.now() - 7 * 86400000); },
    updateCard(owner, c) { q('UPDATE friends SET nick = ?, emoji = ?, hue = ? WHERE owner = ? AND friend = ?').run(c.nick, c.emoji, c.hue, owner, c.friend); },
    friendOwners(friend) { return q('SELECT owner FROM friends WHERE friend = ?').all(friend).map((r) => r.owner); },
    addFriend(owner, c) {
      q('INSERT INTO friends (owner, friend, nick, emoji, hue, since) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(owner, friend) DO UPDATE SET nick = excluded.nick').run(owner, c.friend, c.nick, c.emoji, c.hue, Date.now());
      q('DELETE FROM requests WHERE owner = ? AND sender = ?').run(owner, c.friend);
    },
    dropFriend(owner, f) { q('DELETE FROM friends WHERE owner = ? AND friend = ?').run(owner, f); },
    addRequest(owner, c) { q('INSERT INTO requests (owner, sender, nick, emoji, hue, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(owner, sender) DO UPDATE SET at = excluded.at').run(owner, c.friend, c.nick, c.emoji, c.hue, Date.now()); },
    takeRequest(owner, sender) { const r = q('SELECT sender, nick, emoji, hue FROM requests WHERE owner = ? AND sender = ?').get(owner, sender); q('DELETE FROM requests WHERE owner = ? AND sender = ?').run(owner, sender); return r; },
    addInvite(owner, code) { q('INSERT INTO invites (owner, code, at) VALUES (?, ?, ?)').run(owner, code, Date.now()); },
    takeInvite(owner, code) { const r = q('SELECT 1 FROM invites WHERE owner = ? AND code = ? AND at > ?').get(owner, code, Date.now() - 7 * 86400000); q('DELETE FROM invites WHERE code = ?').run(code); return !!r; },
    kv(owner, k) { const r = q('SELECT v FROM kv WHERE owner = ? AND k = ?').get(owner, k); return r ? r.v : null; },
    // ── 💌 Messages left at someone's anonymous link (same rules as the worker's FriendDO; stranger-core/amsg.js) ──
    amsgTidy() { q('DELETE FROM amsg WHERE at < ?').run(Date.now() - AMSG.keepMs); },
    amsgAdd(owner, m) {
      if (q('SELECT 1 FROM amsg_block WHERE owner = ? AND sender = ?').get(owner, m.sender)) return false;
      S.amsgTidy();
      q('INSERT OR IGNORE INTO amsg (owner, id, at, text, e, theme, sender, selfharm, sender_dev, sender_iph) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(owner, m.id, Date.now(), m.e ? '' : m.text, m.e || '', Math.floor(Math.random() * AMSG.themes), m.sender, m.selfharm ? 1 : 0, m.dev || '', m.iph || '');
      return true;
    },
    amsgUnread(owner) { return Number(q('SELECT COUNT(*) AS n FROM amsg WHERE owner = ? AND read = 0').get(owner).n); },
    amsgList(owner) { S.amsgTidy(); return { ok: true, unread: S.amsgUnread(owner), keys: S.inboxKeys(owner), messages: q('SELECT id, at, text, e, theme, read, selfharm FROM amsg WHERE owner = ? ORDER BY at DESC LIMIT ?').all(owner, AMSG.inboxMax).map((r) => ({ id: r.id, at: r.at, ...(r.e ? { e: r.e } : { text: r.text, selfharm: !!r.selfharm }), theme: r.theme, read: !!r.read, reply: true })) }; },
    inboxKeys(owner) { try { return JSON.parse(S.kv(owner, 'inbox_keys') || '[]'); } catch (_) { return []; } },
    inboxAdd(owner, pub) {
      if (!okPub(pub)) return { ok: false, error: 'bad_key' };
      const l = S.inboxKeys(owner); if (!l.some((k) => k.pub === pub)) S.setKv(owner, 'inbox_keys', JSON.stringify(addInboxKey(l, pub)));
      return { ok: true, keys: S.inboxKeys(owner) };
    },
    amsgSender(owner, id) { const r = okMsgId(id) ? q('SELECT sender FROM amsg WHERE owner = ? AND id = ?').get(owner, id) : null; return r ? r.sender : null; },
    // ── saved link chats ──
    lcMeta(id) { const r = q('SELECT meta, last, read_o, read_v FROM lchat WHERE id = ?').get(id); return r ? { ...JSON.parse(r.meta), last: r.last, read_o: r.read_o, read_v: r.read_v } : null; },
    lcCreate(id, meta, at) { q('INSERT OR IGNORE INTO lchat (id, meta, last) VALUES (?, ?, ?)').run(id, JSON.stringify(meta), at); },
    lcHist(id, n) { return q('SELECT seq, id, side, e, n, s, at FROM lmsg WHERE chat = ? ORDER BY seq DESC LIMIT ?').all(id, n).reverse(); },
    lcTop(id) { return Number(q('SELECT MAX(seq) AS s FROM lmsg WHERE chat = ?').get(id)?.s || 0); },
    lcHas(id, mid) { return !!q('SELECT 1 FROM lmsg WHERE chat = ? AND id = ?').get(id, mid); },
    lcPut(id, side, c, at, keep) {
      const r = q('INSERT INTO lmsg (chat, id, side, e, n, s, at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, c.id, side, c.e, c.n, c.s, at);
      const seq = Number(r.lastInsertRowid);
      q('DELETE FROM lmsg WHERE chat = ? AND seq <= (SELECT seq FROM lmsg WHERE chat = ? ORDER BY seq DESC LIMIT 1 OFFSET ?)').run(id, id, keep);
      q('UPDATE lchat SET last = ? WHERE id = ?').run(at, id);
      return seq;
    },
    // the delivery queue (worker: LinkChatDO.register / enqueue / pending / acked / gc)
    lcReps(id, side) { const r = q('SELECT rep FROM lrep WHERE chat = ? AND side = ?').all(id, side).map((x) => side + ':' + x.rep); return r.length ? r : ['*' + side]; },
    lcRegister(id, side, rep, now) {
      const had = !!q('SELECT 1 FROM lrep WHERE chat = ? AND rep = ? AND side = ?').get(id, rep, side);
      q('INSERT INTO lrep (chat, rep, side, seen) VALUES (?, ?, ?, ?) ON CONFLICT (chat, rep, side) DO UPDATE SET seen = excluded.seen').run(id, rep, side, now);
      if (!had) { q('INSERT OR IGNORE INTO ldlv (chat, seq, rep) SELECT chat, seq, ? FROM lmsg WHERE chat = ?').run(side + ':' + rep, id); q('DELETE FROM ldlv WHERE chat = ? AND rep = ?').run(id, '*' + side); }
    },
    lcEnqueue(id, seq, from, fromRep) { for (const s2 of ['o', 'v']) for (const r of S.lcReps(id, s2)) if (r !== from + ':' + fromRep) q('INSERT OR IGNORE INTO ldlv (chat, seq, rep) VALUES (?, ?, ?)').run(id, seq, r); },
    lcPending(id, side, rep, n) { return q('SELECT m.seq, m.id, m.side, m.e, m.n, m.s, m.at FROM lmsg m JOIN ldlv d ON d.chat = m.chat AND d.seq = m.seq WHERE m.chat = ? AND d.rep = ? ORDER BY m.seq LIMIT ?').all(id, side + ':' + rep, n); },
    lcAcked(id, side, rep, upto, now) { q('DELETE FROM ldlv WHERE chat = ? AND rep = ? AND seq <= ?').run(id, side + ':' + rep, Math.floor(Number(upto) || 0)); S.lcGc(id, now); },
    lcGc(id, now, retainMs = LC.retainMs) {
      q('DELETE FROM lmsg WHERE chat = ? AND at < ?').run(id, now - retainMs);
      q('DELETE FROM lmsg WHERE chat = ? AND seq NOT IN (SELECT seq FROM ldlv WHERE chat = ?)').run(id, id);
      q('DELETE FROM ldlv WHERE chat = ? AND seq NOT IN (SELECT seq FROM lmsg WHERE chat = ?)').run(id, id);
    },
    lcStored(id) { return Number(q('SELECT COUNT(*) AS n FROM lmsg WHERE chat = ?').get(id).n || 0); },
    lcSetPk(id, side, pk) { const r = q('SELECT meta FROM lchat WHERE id = ?').get(id); if (!r) return; const m = JSON.parse(r.meta); m[side].pk = pk; q('UPDATE lchat SET meta = ? WHERE id = ?').run(JSON.stringify(m), id); },
    lcSetRead(id, side, seq) { q(`UPDATE lchat SET read_${side === 'o' ? 'o' : 'v'} = ? WHERE id = ?`).run(seq, id); },
    lcDrop(id) { q('DELETE FROM lmsg WHERE chat = ?').run(id); q('DELETE FROM ldlv WHERE chat = ?').run(id); q('DELETE FROM lrep WHERE chat = ?').run(id); q('DELETE FROM lchat WHERE id = ?').run(id); },
    lcOld(before) { return q('SELECT id FROM lchat WHERE last < ?').all(before).map((r) => r.id); },
    lconvRow(owner, id) { const r = q('SELECT id, role, peer, src, created, last, unread FROM lconv WHERE owner = ? AND id = ?').get(owner, id); return r ? { ...r, peer: JSON.parse(r.peer) } : null; },
    lconvList(owner, n) { return q('SELECT id, role, peer, src, created, last, unread FROM lconv WHERE owner = ? ORDER BY last DESC LIMIT ?').all(owner, n).map((r) => ({ ...r, peer: JSON.parse(r.peer) })); },
    // one identity per device (worker: FriendBox.accountInfo / amsgImport, ModerationDO.knownDevice / named)
    accountInfo(owner) { const n = (sql) => Number(q(sql).get(owner)?.n) || 0; return { amsg: n('SELECT COUNT(*) AS n FROM amsg WHERE owner = ?'), lco: n("SELECT COUNT(*) AS n FROM lconv WHERE owner = ? AND role = 'o'"), friends: n('SELECT COUNT(*) AS n FROM friends WHERE owner = ?') }; },
    amsgCopy(from, to) { q('INSERT OR IGNORE INTO amsg (owner, id, at, text, e, theme, sender, read, selfharm) SELECT ?, id, at, text, e, theme, sender, read, selfharm FROM amsg WHERE owner = ?').run(to, from); },
    knownDevice(device) { return !!(q('SELECT 1 FROM devices WHERE device = ?').get(device) || q('SELECT 1 FROM masks WHERE device = ?').get(device)); },
    named(device) { const r = q('SELECT handle, code FROM masks WHERE device = ?').get(device); return !!(r && r.handle && r.handle !== r.code); },
    linkHistory(owner) { return !!(q("SELECT 1 FROM lconv WHERE owner = ? AND role = 'o' LIMIT 1").get(owner) || q('SELECT 1 FROM amsg WHERE owner = ? LIMIT 1').get(owner)); },
    lconvAdd(owner, c) { q('INSERT OR IGNORE INTO lconv (owner, id, role, peer, src, created, last) VALUES (?, ?, ?, ?, ?, ?, ?)').run(owner, c.id, c.role, JSON.stringify(c.peer), c.src || '', c.at, c.at); },
    lconvSet(owner, id, last, unread) { if (unread === null) q('UPDATE lconv SET last = ? WHERE owner = ? AND id = ?').run(last, owner, id); else q('UPDATE lconv SET last = ?, unread = ? WHERE owner = ? AND id = ?').run(last, unread, owner, id); },
    lconvBump(owner, id, last, by) { q('UPDATE lconv SET last = ?, unread = unread + ? WHERE owner = ? AND id = ?').run(last, by, owner, id); },
    lconvRead(owner, id) { q('UPDATE lconv SET unread = 0 WHERE owner = ? AND id = ?').run(owner, id); },
    lconvDrop(owner, id) { q('DELETE FROM lconv WHERE owner = ? AND id = ?').run(owner, id); },
    lcBlock(owner, pub) { q('INSERT OR IGNORE INTO lc_block (owner, pub, at) VALUES (?, ?, ?)').run(owner, pub, Date.now()); },
    lcBlocked(owner, pub) { return !!q('SELECT 1 FROM lc_block WHERE owner = ? AND pub = ?').get(owner, pub); },
    amsgBlocked(owner, sender) { return !!q('SELECT 1 FROM amsg_block WHERE owner = ? AND sender = ?').get(owner, sender); },
    amsgAct(owner, id, action, e = '') {
      if (action === 'read_all') { q('UPDATE amsg SET read = 1 WHERE owner = ?').run(owner); return { ok: true, unread: 0 }; }
      if (!okMsgId(id)) return { ok: false, error: 'bad_id' };
      const r = q('SELECT * FROM amsg WHERE owner = ? AND id = ?').get(owner, id);
      if (!r) return { ok: false, error: 'gone' };
      if (action === 'seal') {   // an old plain-text message, encrypted by the owner's app
        if (r.e) return { ok: true, unread: S.amsgUnread(owner) };
        if (!okSealed(e)) return { ok: false, error: 'bad' };
        q("UPDATE amsg SET e = ?, text = '', selfharm = 0 WHERE owner = ? AND id = ?").run(e, owner, id); return { ok: true, unread: S.amsgUnread(owner) };
      }
      if (action === 'read') q('UPDATE amsg SET read = 1 WHERE owner = ? AND id = ?').run(owner, id);
      else if (action === 'delete') q('DELETE FROM amsg WHERE owner = ? AND id = ?').run(owner, id);
      else if (action === 'block') { q('INSERT OR REPLACE INTO amsg_block (owner, sender, at) VALUES (?, ?, ?)').run(owner, r.sender, Date.now()); q('DELETE FROM amsg WHERE owner = ? AND sender = ?').run(owner, r.sender); }
      else if (action === 'report') { q('DELETE FROM amsg WHERE owner = ? AND id = ?').run(owner, id); return { ok: true, unread: S.amsgUnread(owner), report: { text: r.text, sealed: !!r.e, dev: r.sender_dev, iph: r.sender_iph, at: r.at } }; }
      else return { ok: false, error: 'bad_action' };
      return { ok: true, unread: S.amsgUnread(owner) };
    },
    amsgGateMine(sender, to) {
      const now = Date.now();
      q('DELETE FROM amsg_log WHERE at < ?').run(now - 86400000);
      const day = q('SELECT to_link, at FROM amsg_log WHERE sender = ?').all(sender);
      if (day.filter((x) => x.to_link === to).length >= AMSG.perLinkDay) return 'limit_link';
      if (day.filter((x) => now - x.at < 3600000).length >= AMSG.perHour) return 'limit_hour';
      q('INSERT INTO amsg_log (sender, to_link, at) VALUES (?, ?, ?)').run(sender, to, now);
      return null;
    },
    gmNudgeDue(now) { return q("SELECT owner, v FROM kv WHERE k = 'gm_nudge' AND v != 'done'").all().filter((r) => Number(r.v) <= now).map((r) => r.owner); },
    setKv(owner, k, v) { if (v === null) q('DELETE FROM kv WHERE owner = ? AND k = ?').run(owner, k); else q('INSERT INTO kv (owner, k, v) VALUES (?, ?, ?) ON CONFLICT(owner, k) DO UPDATE SET v = excluded.v').run(owner, k, v); },
  };
  return S;
}
