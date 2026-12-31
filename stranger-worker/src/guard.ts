// GuardDO (one instance, "global"): the daily request budget, live online counts and the topic-room shard directory.
// Workers Free allows 100,000 requests a day; this counts worker requests (batched by each isolate) plus incoming
// WebSocket messages (20 messages = 1 request, reported in batches by each room). It is an estimate on purpose:
// the stage it returns only has to switch early enough (90 % → no new room joins, 95 % → no new sessions here).
import { DurableObject } from 'cloudflare:workers';
import { usageStage } from '../../stranger-core/moderation.js';
import { LIMITS } from '../../stranger-core/protocol.js';
import type { Env } from './env';

const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
const COUNT_FRESH_MS = 10 * 60 * 1000;   // a shard that hasn't reported for 10 minutes counts as empty

export class GuardDO extends DurableObject<Env> {
  sql: SqlStorage;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, n INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS counts (shard TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS events (day TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind));
      CREATE TABLE IF NOT EXISTS gmlinks (k TEXT PRIMARY KEY, push INTEGER NOT NULL, at INTEGER NOT NULL);`);
  }
  limit() { return Number(this.env.DAILY_REQUEST_LIMIT) || 100000; }

  /** Add requests to today's total → { used, limit, stage } */
  addUsage(n: number, msgs = 0) {
    const d = day();
    if (msgs > 0) this.sql.exec('INSERT INTO events (day, kind, n) VALUES (?, ?, ?) ON CONFLICT(day, kind) DO UPDATE SET n = n + excluded.n', d, 'msgs', Math.round(msgs));   // messages (counts only)
    if (n > 0) this.sql.exec('INSERT INTO usage (day, n) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET n = n + excluded.n', d, Math.round(n));
    const used = (this.sql.exec('SELECT n FROM usage WHERE day = ?', d).toArray()[0]?.n as number) || 0;
    this.sql.exec('DELETE FROM usage WHERE day < ?', day(Date.now() - 40 * 86400000));
    return { used, limit: this.limit(), stage: usageStage(used, this.limit()) };
  }

  /** A room / matchmaker reports how many sockets it holds. */
  report(shard: string, n: number) {
    if (n <= 0) this.sql.exec('DELETE FROM counts WHERE shard = ?', shard);
    else this.sql.exec('INSERT INTO counts (shard, n, at) VALUES (?, ?, ?) ON CONFLICT(shard) DO UPDATE SET n = excluded.n, at = excluded.at', shard, n, Date.now());
    const tot = Number((this.sql.exec('SELECT COALESCE(SUM(n), 0) AS t FROM counts WHERE at > ?', Date.now() - COUNT_FRESH_MS).toArray()[0] as any)?.t || 0);
    if (tot > 0) this.sql.exec('INSERT INTO events (day, kind, n) VALUES (?, ?, ?) ON CONFLICT(day, kind) DO UPDATE SET n = MAX(n, excluded.n)', day(), 'peak', tot);   // today's peak online
  }
  count(kind: string) {
    this.sql.exec('INSERT INTO events (day, kind, n) VALUES (?, ?, 1) ON CONFLICT(day, kind) DO UPDATE SET n = n + 1', day(), kind);
  }

  /** 🔔 admin stats: a Guess Me link and whether its owner gets notifications (k = a hash of the person — never who).
   *  link false = switched off / merged away: no longer counted. Today's share is kept as a daily snapshot. */
  linkState(k: string, link: boolean, push: boolean) {
    if (!/^[0-9a-f]{16,64}$/.test(k)) return;
    if (!link) this.sql.exec('DELETE FROM gmlinks WHERE k = ?', k);
    else this.sql.exec('INSERT INTO gmlinks (k, push, at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET push = excluded.push, at = excluded.at', k, push ? 1 : 0, Date.now());
    const s = this.linkShare();
    this.sql.exec('INSERT INTO events (day, kind, n) VALUES (?, ?, ?) ON CONFLICT(day, kind) DO UPDATE SET n = excluded.n', day(), 'gm_links_seen', s.links);
    this.sql.exec('INSERT INTO events (day, kind, n) VALUES (?, ?, ?) ON CONFLICT(day, kind) DO UPDATE SET n = excluded.n', day(), 'gm_links_push', s.push);
  }
  /** links whose owner opened the app in the last 30 days, and how many of them get notifications */
  linkShare() {
    const r = this.sql.exec('SELECT COUNT(*) AS n, COALESCE(SUM(push), 0) AS p FROM gmlinks WHERE at > ?', Date.now() - 30 * 86400000).toArray()[0] as any;
    return { links: Number(r?.n) || 0, push: Number(r?.p) || 0 };
  }

  /** People online now: in chats, rooms, groups and waiting to be matched (friend sockets not counted twice). */
  online() {
    const fresh = Date.now() - COUNT_FRESH_MS;
    const rows = this.sql.exec('SELECT shard, n FROM counts WHERE at > ?', fresh).toArray() as { shard: string; n: number }[];
    const by: Record<string, number> = { match: 0, chat: 0, room: 0, group: 0 };
    const rooms: Record<string, number> = {};
    for (const r of rows) {
      const kind = r.shard.startsWith('m:') ? 'match' : r.shard.startsWith('p:') ? 'chat' : r.shard.startsWith('r:') ? 'room' : r.shard.startsWith('g:') ? 'group' : '';
      if (!kind) continue;
      by[kind] += r.n;
      if (kind === 'room') { const name = r.shard.slice(2).split('#')[0]; rooms[name] = (rooms[name] || 0) + r.n; }
    }
    return { total: by.match + by.chat + by.room + by.group, ...by, rooms };
  }

  /** The topic-room shard a new member should join: the first with room below roomShardMax ("Everyone #2" …). */
  pickShard(room: string) {
    const fresh = Date.now() - COUNT_FRESH_MS;
    const rows = this.sql.exec("SELECT shard, n FROM counts WHERE shard LIKE ? AND at > ?", `r:${room}#%`, fresh).toArray() as { shard: string; n: number }[];
    const n: Record<number, number> = {};
    for (const r of rows) n[Number(r.shard.split('#')[1])] = r.n;
    for (let s = 1; s < 1000; s++) if ((n[s] || 0) < LIMITS.roomShardMax) return s;
    return 1;
  }

  /** admin stats: daily event counts for the last `days` days (oldest first) + all-time totals — counts only */
  daily(days = 14) {
    const from = day(Date.now() - (days - 1) * 86400000);
    const rows = this.sql.exec('SELECT day, kind, n FROM events WHERE day >= ?', from).toArray() as { day: string; kind: string; n: number }[];
    const tot = this.sql.exec("SELECT kind, SUM(n) AS n FROM events WHERE kind != 'peak' GROUP BY kind").toArray() as { kind: string; n: number }[];
    const by: Record<string, Record<string, number>> = {};
    for (const r of rows) (by[r.day] = by[r.day] || {})[r.kind] = r.n;
    const out = [];
    for (let i = days - 1; i >= 0; i--) { const d = day(Date.now() - i * 86400000); out.push({ day: d, ev: by[d] || {} }); }
    return { days: out, totals: Object.fromEntries(tot.map((r) => [r.kind, r.n])), online: this.online(), gmShare: this.linkShare() };
  }

  status() {
    const u = this.addUsage(0);
    const ev = this.sql.exec('SELECT kind, n FROM events WHERE day = ?', day()).toArray();
    return { ...u, pct: Math.round(u.stage.pct * 1000) / 10, online: this.online(), today: Object.fromEntries(ev.map((e) => [e.kind, e.n])) };
  }
}
