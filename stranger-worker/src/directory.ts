// DirectoryDO ("global") — the list of groups (Groups 2.0): public groups for "🔥 Trending now", "✨ New" and search,
// private groups only for their /j/ link code and the guardrails. Real numbers only: each group's ChatRoomDO reports
// who is here now, messages in the last hour and when the last message was sent.
//   guardrails: 5 new groups per device per day (15 per IP), hidden after 3 reports from different devices in 24 h
//   (an admin can restore it). A public group with no messages for 7 days "rests": off Trending, New, search and the
//   sitemap, still fully open to its members; its next message brings it back ("🔄 Back online" for 24 h).
import { DurableObject } from 'cloudflare:workers';
import { GROUP, uniqueSlug, nameKey, pickMerges } from '../../stranger-core/groups.js';
import type { Env } from './env';

export interface GroupRow { id: string; slug: string; title: string; emoji: string; vibe: string; tags: string[]; pub: boolean; created: number; last: number;
  online: number; msgs1h: number; members: number; joinsWeek: number; av: { e: string; h: number }[]; hidden: boolean; archived: boolean; deleted: boolean; resting: boolean; back: boolean }

export class DirectoryDO extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS grp (id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, emoji TEXT NOT NULL, vibe TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]', pub INTEGER NOT NULL, jcode TEXT, created INTEGER NOT NULL, last INTEGER NOT NULL, online INTEGER NOT NULL DEFAULT 0,
        msgs1h INTEGER NOT NULL DEFAULT 0, members INTEGER NOT NULL DEFAULT 0, joins_week INTEGER NOT NULL DEFAULT 0, av TEXT NOT NULL DEFAULT '[]',
        hidden INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0, creator TEXT NOT NULL DEFAULT '', updated INTEGER NOT NULL DEFAULT 0, back_at INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS grp_jcode ON grp (jcode);
      CREATE TABLE IF NOT EXISTS greport (gid TEXT NOT NULL, dev TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (gid, dev));
      CREATE TABLE IF NOT EXISTS gcreate (dev TEXT NOT NULL, iph TEXT NOT NULL, at INTEGER NOT NULL);`);
    try { ctx.storage.sql.exec('ALTER TABLE grp ADD COLUMN merged_into TEXT'); } catch (_) { /* already there */ }
  }
  get sql() { return this.ctx.storage.sql; }
  /** Phase 3: duplicate public names merge into the biggest group (kept: merged_into, never flips back) */
  mergeDups() {
    const rows = this.sql.exec('SELECT id, title, members, created FROM grp WHERE pub = 1 AND hidden = 0 AND deleted = 0 AND merged_into IS NULL').toArray() as any[];
    for (const [dup, main] of pickMerges(rows)) this.sql.exec('UPDATE grp SET merged_into = ?, updated = ? WHERE id = ?', main, Date.now(), dup);
  }
  /** dupId → the main group's { id, slug, title, emoji } */
  merged() {
    this.mergeDups();
    const out: Record<string, any> = {};
    for (const r of this.sql.exec('SELECT d.id AS dup, m.id, m.slug, m.title, m.emoji FROM grp d JOIN grp m ON m.id = d.merged_into WHERE d.merged_into IS NOT NULL').toArray() as any[]) out[r.dup] = { id: r.id, slug: r.slug, title: r.title, emoji: r.emoji };
    return out;
  }
  /** an open public group with this name already? */
  nameTaken(title: string, not = '') {
    const k = nameKey(title);
    const r = (this.sql.exec('SELECT id, slug, title, emoji FROM grp WHERE pub = 1 AND hidden = 0 AND deleted = 0 AND merged_into IS NULL AND id != ?', not).toArray() as any[]).find((x) => nameKey(x.title) === k);
    return r ? { id: r.id, slug: r.slug, title: r.title, emoji: r.emoji } : null;
  }
  row(r: any): GroupRow {
    return { id: r.id, slug: r.slug, title: r.title, emoji: r.emoji, vibe: r.vibe, tags: JSON.parse(r.tags || '[]'), pub: !!r.pub, created: r.created, last: r.last, online: r.online,
      msgs1h: r.msgs1h, members: r.members, joinsWeek: r.joins_week, av: JSON.parse(r.av || '[]'), hidden: !!r.hidden, archived: !!r.archived, deleted: !!r.deleted,
      resting: !!r.pub && Date.now() - r.last > GROUP.archiveMs, back: Date.now() - (r.back_at || 0) < 86400000 };
  }

  /** May this device make another group today? (5 per device, 15 per IP, in 24 h) */
  canCreate(dev: string, iph: string, now = Date.now()) {
    this.sql.exec('DELETE FROM gcreate WHERE at < ?', now - 86400000);
    const d = (this.sql.exec('SELECT COUNT(*) AS n FROM gcreate WHERE dev = ?', dev).toArray()[0] as any).n;
    const i = (this.sql.exec('SELECT COUNT(*) AS n FROM gcreate WHERE iph = ?', iph).toArray()[0] as any).n;
    return d >= GROUP.createsPerDay ? 'too_many_groups' : i >= GROUP.createsPerIpDay ? 'too_many_groups_network' : null;
  }
  /** Register a new group (after the name check): a unique slug, the join code of a private group. */
  create(g: { id: string; title: string; emoji: string; vibe: string; tags: string[]; pub: boolean; jcode: string; dev: string; iph: string }, now = Date.now()) {
    const no = this.canCreate(g.dev, g.iph, now);
    if (no) return { ok: false, error: no };
    if (g.pub) { const same = this.nameTaken(g.title); if (same) return { ok: false, error: 'name_taken', group: same }; }   // one public group per name
    const taken = (s: string) => !!this.sql.exec('SELECT 1 FROM grp WHERE slug = ?', s).toArray().length;
    const slug = g.pub ? uniqueSlug(g.title, taken) : 'p-' + g.id;
    this.sql.exec('INSERT INTO grp (id, slug, title, emoji, vibe, tags, pub, jcode, created, last, creator, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      g.id, slug, g.title, g.emoji, g.vibe, JSON.stringify(g.tags), g.pub ? 1 : 0, g.jcode, now, now, g.dev, now);
    this.sql.exec('INSERT INTO gcreate (dev, iph, at) VALUES (?, ?, ?)', g.dev, g.iph, now);
    return { ok: true, slug };
  }
  /** a group for launch (admin): no per-device limit */
  createLaunch(g: { id: string; title: string; emoji: string; vibe: string; tags: string[] }, now = Date.now()) {
    const taken = (s: string) => !!this.sql.exec('SELECT 1 FROM grp WHERE slug = ?', s).toArray().length;
    const slug = uniqueSlug(g.title, taken);
    this.sql.exec('INSERT INTO grp (id, slug, title, emoji, vibe, tags, pub, jcode, created, last, creator, updated) VALUES (?, ?, ?, ?, ?, ?, 1, NULL, ?, ?, ?, ?)', g.id, slug, g.title, g.emoji, g.vibe, JSON.stringify(g.tags), now, now, 'launch', now);
    return { ok: true, slug };
  }
  /** live numbers from the group (who is here now, messages in the last hour, the last message, avatars of people here) */
  stats(id: string, s: { online: number; msgs1h: number; members: number; joinsWeek: number; last?: number; av: { e: string; h: number }[] }) {
    const was = this.sql.exec('SELECT last, created FROM grp WHERE id = ?', id).toArray()[0] as any;
    const now = Date.now();
    if (was && s.last && s.last > was.last && now - was.last > GROUP.archiveMs) this.sql.exec('UPDATE grp SET back_at = ? WHERE id = ?', now, id);   // it was resting: back online
    this.sql.exec('UPDATE grp SET online = ?, msgs1h = ?, members = ?, joins_week = ?, last = MAX(last, ?), av = ?, updated = ? WHERE id = ?',
      Math.max(0, s.online | 0), Math.max(0, s.msgs1h | 0), Math.max(0, s.members | 0), Math.max(0, s.joinsWeek | 0), s.last || 0, JSON.stringify((s.av || []).slice(0, 5)), Date.now(), id);
  }
  /** the owner edited the name / emoji / description (the slug stays: links keep working) */
  edit(id: string, e: { title: string; emoji: string; vibe: string; tags: string[] }) {
    this.sql.exec('UPDATE grp SET title = ?, emoji = ?, vibe = ?, tags = ?, updated = ? WHERE id = ?', e.title, e.emoji, e.vibe, JSON.stringify(e.tags), Date.now(), id);
  }
  setCode(id: string, jcode: string) { this.sql.exec('UPDATE grp SET jcode = ? WHERE id = ?', jcode, id); }
  /** archived (7 days quiet) or deleted (by the owner / last member): the link says "no longer available" */
  gone(id: string, how: 'deleted') { this.sql.exec(`UPDATE grp SET ${how} = 1, online = 0, jcode = NULL, updated = ? WHERE id = ?`, Date.now(), id); }

  get(by: { id?: string; slug?: string; code?: string }) {
    const r = by.id ? this.sql.exec('SELECT * FROM grp WHERE id = ?', by.id).toArray()[0]
      : by.slug ? this.sql.exec('SELECT * FROM grp WHERE slug = ?', by.slug).toArray()[0]
      : by.code ? this.sql.exec('SELECT * FROM grp WHERE jcode = ?', by.code).toArray()[0] : undefined;
    return r ? this.row(r) : null;
  }
  /** every public group that is open (not hidden / archived / deleted): for the Group tab and search */
  list(max = 1000) {
    const now = Date.now();
    // a group whose object hasn't reported for 10 minutes has no one in it (its last sockets closed without a report)
    this.mergeDups();
    return (this.sql.exec(`SELECT * FROM grp WHERE pub = 1 AND hidden = 0 AND archived = 0 AND deleted = 0 AND merged_into IS NULL AND last > ? ORDER BY (online * 3 + msgs1h / 4.0) DESC, last DESC LIMIT ?`, now - GROUP.archiveMs, max).toArray() as any[])
      .map((r) => { const g = this.row(r); if (now - r.updated > 600000) { g.online = 0; g.av = []; } if (now - g.last > 3600000) g.msgs1h = 0; return g; });
  }
  /** similar open public groups (for a link to a group that is gone): same tags first, then the busiest */
  similar(tags: string[], not = '', max = 4) {
    const all = this.list(200).filter((g) => g.id !== not);
    return [...all.filter((g) => g.tags.some((t) => tags.includes(t))), ...all].filter((g, i, a) => a.indexOf(g) === i).slice(0, max);
  }
  /** "Report group": 3 reports from different devices within 24 h hide it until an admin looks. → hidden now? */
  async report(id: string, dev: string, now = Date.now()) {
    this.sql.exec('DELETE FROM greport WHERE at < ?', now - GROUP.reportWindowMs);
    this.sql.exec('INSERT OR REPLACE INTO greport (gid, dev, at) VALUES (?, ?, ?)', id, dev, now);
    const n = (this.sql.exec('SELECT COUNT(*) AS n FROM greport WHERE gid = ?', id).toArray()[0] as any).n;
    const g = this.get({ id });
    if (g && !g.hidden && n >= GROUP.reportsToHide) { await this.setHidden(id, true); return true; }
    return !!(g && g.hidden);
  }
  /** hide / restore (reports or the admin): the group object closes its sockets and refuses joins while hidden */
  async setHidden(id: string, on: boolean) {
    this.sql.exec('UPDATE grp SET hidden = ?, updated = ? WHERE id = ?', on ? 1 : 0, Date.now(), id);
    if (!on) this.sql.exec('DELETE FROM greport WHERE gid = ?', id);
    await (this.env.CHATROOM.get(this.env.CHATROOM.idFromName('g:' + id)) as any).setHidden(on).catch(() => {});
    return { ok: true };
  }
  /** admin: every group with its report count (newest first) */
  adminList(max = 300) {
    const reps = new Map((this.sql.exec('SELECT gid, COUNT(*) AS n FROM greport GROUP BY gid').toArray() as any[]).map((r) => [r.gid, r.n]));
    return (this.sql.exec('SELECT * FROM grp WHERE deleted = 0 ORDER BY hidden DESC, created DESC LIMIT ?', max).toArray() as any[]).map((r) => ({ ...this.row(r), reports: reps.get(r.id) || 0 }));
  }
  /** public groups for the sitemap (open and not resting: a message in the last 7 days) */
  sitemap() {
    return (this.sql.exec('SELECT slug, last FROM grp WHERE pub = 1 AND hidden = 0 AND archived = 0 AND deleted = 0 AND merged_into IS NULL AND last > ? ORDER BY last DESC LIMIT 5000', Date.now() - GROUP.archiveMs).toArray() as any[]).map((r) => ({ slug: r.slug, last: r.last }));
  }
}
