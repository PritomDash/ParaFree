// ChatRoomDO — one class, three kinds (by name):
//   "p:<id>"          a private 1-to-1 chat made by a matchmaker (exactly two devices, checked by token)
// Group chats (public and private) keep their messages in this object's SQLite for 24 hours, so people who join
// see the last 100 (with reactions and reply quotes); an hourly alarm deletes older ones. 1-to-1 chats are never stored.
//   "r:<room>#<n>"    a topic room shard ("Everyone", "Study" …; a new shard opens above 1,500 members)
//   "g:<id>"          a private group from an invite link (max 20, creator can kick and close, 3 s slow mode)
// Every message is relayed here (no peer-to-peer). Messages live in memory only (last 50 for rooms / groups, the
// recent ones of a 1-to-1 chat for a report) and disappear when the room empties. Heartbeats are answered by the
// platform (setWebSocketAutoResponse); typing events and member counts are batched by an alarm.
import { machineRhythm, noteSend } from '../../stranger-core/human.js';
import { DurableObject } from 'cloudflare:workers';
import { frame, LIMITS, PING, PONG, parseClient, roomLabel } from '../../stranger-core/protocol.js';
import { checkMessage, remember } from '../../stranger-core/filters.js';
import { contactMatch, CONTACT_REASONS } from '../../stranger-core/contact-filter.js';
import { allowMessage, messageBucket, NEW_DEVICE_MS } from '../../stranger-core/limits.js';
import { RATE_AFTER_MS } from '../../stranger-core/moderation.js';
import { parseMaskId } from '../../stranger-core/masks.js';
import { friendKey, randomId, refKey, isRefKey } from '../../stranger-core/identity.js';
import { GROUP, bdDayStart, mentionsIn, cleanTitle, cleanEmoji, checkGroupText, inferTags } from '../../stranger-core/groups.js';
import { whoFrom, extraTerms, type Env, type Who } from './env';
import { GameHost } from '../../stranger-core/games.js';
import { awardsFor } from '../../stranger-core/gamepoints.js';

type Kind = 'p' | 'r' | 'g' | 'f';   // f = a game between two friends (games only: their chat stays end-to-end encrypted on the friend relay)
interface Line { from: string; nick?: string; emoji?: string; hue?: number; text?: string; sticker?: string; at: number; id?: string; re?: string }
interface SockState { bucket: any; recent: any[]; mutedUntil?: number; firstSeen?: number; strikes?: number; lastSent: number; lastTyping: number }

export class ChatRoomDO extends DurableObject<Env> {
  name = '';
  kind: Kind = 'r';
  history: Line[] = [];                       // memory only
  state = new Map<WebSocket, SockState>();    // rate limits per socket (memory only; reset after hibernation)
  typing = new Map<string, { nick: string; until: number }>();
  msgCount = 0;
  lastReport = 0;
  lastTouch = 0;
  lastHeard = new WeakMap<WebSocket, number>();
  dirty = false;
  statsDirty = false;
  lastStats = 0;
  lastMsgAt = 0;
  games: GameHost | null = null;              // games inside this chat (groups + 1-to-1); state kept in storage 'game'
  gameTimer: any = null;
  noGame = false;                             // (unused flag kept false: the host loads once per object life, then lives in memory)

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS gmsg (id TEXT PRIMARY KEY, at INTEGER NOT NULL, from_pub TEXT NOT NULL, nick TEXT, emoji TEXT, hue INTEGER,
      text TEXT, sticker TEXT, re TEXT, reacts TEXT NOT NULL DEFAULT '{}'); CREATE INDEX IF NOT EXISTS gmsg_at ON gmsg (at);
      CREATE TABLE IF NOT EXISTS gmem (device TEXT PRIMARY KEY, pub TEXT NOT NULL, friend TEXT, iph TEXT, nick TEXT, emoji TEXT, hue INTEGER, joined INTEGER NOT NULL, ref TEXT);`);
    // Groups 2.0 Part 3 (invites): my own invite code, who invited me (their pub, only if a real member), my message count
    for (const col of ['myref TEXT', 'refby TEXT', 'msgs INTEGER NOT NULL DEFAULT 0', 'notified INTEGER NOT NULL DEFAULT 0', 'seen INTEGER NOT NULL DEFAULT 0', 'lastmsg INTEGER NOT NULL DEFAULT 0']) { try { ctx.storage.sql.exec('ALTER TABLE gmem ADD COLUMN ' + col); } catch (_) { /* already there */ } }
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS gmem_myref ON gmem (myref); CREATE INDEX IF NOT EXISTS gmem_refby ON gmem (refby);');
    ctx.blockConcurrencyWhile(async () => {
      this.name = (await ctx.storage.get<string>('name')) || '';
      this.kind = (this.name.charAt(0) as Kind) || 'r';
      if (this.kind === 'g') {   // members used to live in one storage value: moved to the table once (public groups can be big)
        const old = await ctx.storage.get<any[]>('members');
        if (Array.isArray(old)) { for (const m of old) await this.addMember(m, m.joined); await ctx.storage.delete('members'); }
      }
    });
  }
  async setName(name: string) {
    if (this.name) return;
    this.name = name; this.kind = name.charAt(0) as Kind;
    await this.ctx.storage.put('name', name);
  }

  // ── set-up calls (RPC) ──
  async initPrivate(chat: string, members: Who[], common: string[]) {
    await this.setName('p:' + chat);
    await this.ctx.storage.put('members', members.map((m) => ({ device: m.device, pub: m.pub, friend: m.friend, nick: m.nick, emoji: m.emoji, hue: m.hue, iph: m.iph })));
    await this.ctx.storage.put('common', common);
    await this.ctx.storage.setAlarm(Date.now() + 20000);   // a stranger who never arrives → "Stranger left"
  }
  /** a new group. Groups 2.0 (v3): public (anyone with the /g/ link or from the list) or private (/j/ link code or an invite) */
  async initGroup(id: string, ownerHash: string, title: string, owner?: Who & { device: string }, icon = '💬', opts: { pub?: boolean; vibe?: string; tags?: string[]; slug?: string; code?: string; launch?: boolean } = {}) {
    await this.setName('g:' + id);
    if (await this.ctx.storage.get('owner')) return { ok: false };
    const now = Date.now(), code = opts.code || randomId(8);
    await this.ctx.storage.put({ owner: ownerHash, title: title || 'Group', created: now, closed: false, kicked: [], v2: true, v3: true, pub: !!opts.pub, vibe: opts.vibe || '', tags: opts.tags || [], slug: opts.slug || '',
      icon: cleanEmoji(icon, '💬'), ownerDevice: owner ? owner.device : '', code, canInvite: !!opts.pub, lastActivity: now, warned: false, invites: {}, muted: [], pinned: null, launch: !!opts.launch });
    if (owner) await this.addMember(owner, now);
    return { ok: true, code };
  }
  member(w: any, joined = Date.now()) { return { device: w.device, pub: w.pub, friend: w.friend, iph: w.iph, nick: w.nick, emoji: w.emoji, hue: w.hue, joined }; }
  /** a new member (or the same device again). ref = the ?ref= they came with: it credits the member with that invite code —
   *  never themselves, never someone on the same network (one person with two phones), never a non-member */
  async addMember(w: any, joined = Date.now(), ref = '') {
    const myref = await refKey(this.env.HMAC_SECRET, w.device);
    let refby: string | null = null;
    if (isRefKey(ref) && ref !== myref) {
      const inv = this.sql.exec('SELECT pub, device, iph FROM gmem WHERE myref = ?', ref).toArray()[0] as any;
      if (inv && inv.device !== w.device && (!inv.iph || inv.iph !== w.iph)) refby = inv.pub;
    }
    this.sql.exec(`INSERT INTO gmem (device, pub, friend, iph, nick, emoji, hue, joined, ref, myref, refby, msgs) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      ON CONFLICT(device) DO UPDATE SET nick = excluded.nick, emoji = excluded.emoji, hue = excluded.hue, myref = excluded.myref`,
      w.device, w.pub, w.friend ?? null, w.iph ?? null, w.nick ?? null, w.emoji ?? null, w.hue ?? null, joined || Date.now(), ref || null, myref, refby);
  }
  /** real invited joins per inviter (the invited person sent 3+ messages here) */
  brought() { const o: Record<string, number> = {}; for (const r of this.sql.exec('SELECT refby, COUNT(*) AS n FROM gmem WHERE refby IS NOT NULL AND msgs >= ? GROUP BY refby', GROUP.realJoinMsgs).toArray() as any[]) o[r.refby] = r.n; return o; }
  invitedTotal() { return (this.sql.exec('SELECT COUNT(*) AS n FROM gmem WHERE refby IS NOT NULL AND msgs >= ?', GROUP.realJoinMsgs).toArray()[0] as any).n as number; }
  delMember(device: string) { this.sql.exec('DELETE FROM gmem WHERE device = ?', device); }
  /** people here now: unique Masks among the open sockets (a phone that reconnected while its old socket is still half-open,
   *  or two tabs, is ONE person) */
  onlineCount() { const s = new Set<string>(); for (const o of this.sockets()) { const a = this.att(o); if (a && a.pub) s.add(a.pub); } return s.size; }
  /** unique members who sent a message today (Bangladesh day) */
  activeToday(now = Date.now()) { return (this.sql.exec('SELECT COUNT(*) AS n FROM gmem WHERE lastmsg >= ?', bdDayStart(now)).toArray()[0] as any).n as number; }
  memberCount() { return (this.sql.exec('SELECT COUNT(*) AS n FROM gmem').toArray()[0] as any).n as number; }
  memberBy(device: string) { const r = this.sql.exec('SELECT * FROM gmem WHERE device = ?', device).toArray()[0] as any; return r ? { ...r } : null; }
  async gmembers() { return (this.sql.exec('SELECT * FROM gmem ORDER BY joined').toArray() as any[]).map((r) => ({ ...r })); }
  async maxMembers() { const m = await this.ctx.storage.get(['v3', 'pub']); return m.get('v3') ? (m.get('pub') ? GROUP.publicMax : GROUP.privateMax) : LIMITS.groupMax; }
  dir() { return this.env.DIRECTORY.get(this.env.DIRECTORY.idFromName('global')) as any; }
  /** hidden by reports or the admin: everyone here is told, and no one can join until it is restored */
  async setHidden(on: boolean) {
    await this.ctx.storage.put('hidden', !!on);
    if (on) for (const o of this.sockets()) { try { o.send(frame('group_closed', { reason: 'hidden' })); o.close(1000, 'hidden'); } catch (_) {} }
    return true;
  }
  async isOwner(device: string) { return !!device && (await this.ctx.storage.get<string>('ownerDevice')) === device; }

  /** Invite someone to this private group (they must accept). `to.friend` = their friend key, or `to.mask` = a Mask ID. */
  async invite(by: Who & { device: string }, to: { friend?: string; mask?: string }) {
    if (this.kind !== 'g' || !(await this.ctx.storage.get('owner')) || (await this.ctx.storage.get('closed'))) return { ok: false, error: 'no_group' };
    const members = await this.gmembers();
    const me = members.find((m) => m.device === by.device);
    const owner = await this.isOwner(by.device);
    if (!me || !(owner || (await this.ctx.storage.get('canInvite')))) return { ok: false, error: 'not_allowed' };
    if (members.length >= (await this.maxMembers())) return { ok: false, error: 'group_full' };
    // every attempt counts (also against guessing Mask IDs): 10 an hour
    if (!(await (this.env.MODERATION.get(this.env.MODERATION.idFromName('global')) as any).inviteHit(by.device))) return { ok: false, error: 'invite_limit' };
    let friend = to.friend || '';
    if (to.mask) {
      const id = parseMaskId(to.mask);
      const device = id ? await (this.env.MODERATION.get(this.env.MODERATION.idFromName('global')) as any).resolveMask(id.name, id.num) : null;
      if (!device) return { ok: false, error: 'mask_not_found' };
      friend = await friendKey(this.env.HMAC_SECRET, device);
    }
    if (!/^[0-9a-f]{24}$/.test(friend)) return { ok: false, error: 'bad_target' };
    if (friend === me.friend) return { ok: false, error: 'mask_is_you' };
    if (members.some((m) => m.friend === friend)) return { ok: false, error: 'already_member' };
    const now = Date.now(), id = randomId(8);
    const invites = (await this.ctx.storage.get<Record<string, any>>('invites')) || {};
    for (const [k, v] of Object.entries(invites)) if (v.exp < now) delete invites[k];
    invites[id] = { friend, by: by.device, byPub: by.pub, byIph: by.iph, byNick: by.nick, exp: now + LIMITS.groupInviteMs };
    await this.ctx.storage.put('invites', invites);
    const title = (await this.ctx.storage.get<string>('title')) || 'Private group';
    const inv = { id, group: this.name.slice(2), title, icon: (await this.ctx.storage.get<string>('icon')) || '🔒', count: members.length, code: await this.ctx.storage.get('code'), from: { nick: me.nick, emoji: me.emoji, hue: me.hue }, exp: now + LIMITS.groupInviteMs };
    const res = await (this.env.FRIEND.get(this.env.FRIEND.idFromName(friend)) as any).groupInvite(inv);
    if (res === 'refused') { delete invites[id]; await this.ctx.storage.put('invites', invites); }
    return { ok: true };   // the inviter isn't told whether invites were switched off
  }
  /** The invited person answers: Join (becomes a member) or No thanks. */
  async respond(who: Who & { device: string }, inviteId: string, join: boolean) {
    if (this.kind !== 'g' || (await this.ctx.storage.get('closed')) || !(await this.ctx.storage.get('owner'))) return { ok: false, error: 'no_group' };
    const invites = (await this.ctx.storage.get<Record<string, any>>('invites')) || {};
    const p = invites[inviteId];
    if (!p || p.friend !== who.friend || p.exp < Date.now()) return { ok: false, error: 'invite_expired' };
    delete invites[inviteId];
    await this.ctx.storage.put('invites', invites);
    if (!join) return { ok: true, joined: false };
    if (!this.memberBy(who.device)) {
      if (this.memberCount() >= (await this.maxMembers())) return { ok: false, error: 'group_full' };
      const kicked = (await this.ctx.storage.get<string[]>('kicked')) || [];
      if (kicked.includes(who.pub)) return { ok: false, error: 'kicked' };
      await this.addMember(who);
      this.broadcast(frame('notice', { code: 'member_joined', nick: who.nick }));
    }
    return { ok: true, joined: true, group: this.name.slice(2), title: (await this.ctx.storage.get<string>('title')) || 'Private group', code: await this.ctx.storage.get('code') };
  }
  /** Delete the private group now (owner, last member left, or 30 days without messages). Nothing is kept. */
  async deleteGroup(reason: string) {
    for (const o of this.sockets()) { try { o.send(frame('group_closed', { reason })); o.close(1000, 'closed'); } catch (_) {} }
    this.history = [];
    this.sql.exec('DELETE FROM gmsg');
    this.sql.exec('DELETE FROM gmem');
    await this.ctx.storage.put({ closed: true, invites: {}, pinned: null });
    if (await this.ctx.storage.get('v3')) this.ctx.waitUntil(this.dir().gone(this.name.slice(2), 'deleted').catch(() => {}));
    this.reportCount(true);
  }
  async removeMember(device: string, why: 'left' | 'kicked') {
    this.delMember(device);
    const members = await this.gmembers();
    if (!members.length && (await this.ctx.storage.get('v2')) && !(await this.ctx.storage.get('launch'))) return this.deleteGroup('empty');   // the last member left (a launch group stays)
    if (await this.isOwner(device) && members.length) {   // the owner left: the longest-standing member owns it now
      const next = [...members].sort((a, b) => a.joined - b.joined)[0];
      await this.ctx.storage.put('ownerDevice', next.device);
      for (const o of this.sockets()) { const a = this.att(o); if (a.device === next.device) { o.serializeAttachment({ ...a, owner: true }); o.send(frame('you_own')); } }
    }
    this.statsDirty = true;
    this.broadcast(frame('notice', { code: why === 'kicked' ? 'member_kicked' : 'member_left' }));
  }
  /** For "Invite to my group" from a random chat: the other person's friend key (only for a member of this chat). */
  async peerFriend(device: string) {
    if (this.kind !== 'p') return null;
    const members = (await this.ctx.storage.get<any[]>('members')) || [];
    if (!members.some((m) => m.device === device)) return null;
    return members.find((m) => m.device !== device)?.friend || null;
  }
  /** For a rating: the other member of this 1-to-1 chat, if `device` was in it and it ended less than `windowMs` ago. */
  async peerOf(device: string, windowMs = RATE_AFTER_MS) {
    if (this.kind !== 'p') return null;
    const members = (await this.ctx.storage.get<any[]>('members')) || [];
    const endedAt = (await this.ctx.storage.get<number>('endedAt')) || 0;
    if (!members.some((m) => m.device === device) || !endedAt || Date.now() - endedAt > windowMs) return null;
    return members.find((m) => m.device !== device) || null;
  }
  /** A 1-to-1 chat ends once: remember when (ratings for 15 min), then forget everything (alarm). */
  async markEnded() {
    if (await this.ctx.storage.get('ended')) return;
    const now = Date.now();
    await this.ctx.storage.put({ ended: true, endedAt: now });
    await this.ctx.storage.setAlarm(now + RATE_AFTER_MS + 60000);
  }

  // ── group chat history (SQLite, 24 h) ──
  get sql() { return this.ctx.storage.sql; }
  storeLine(l: Line) {
    if (this.kind === 'p' || !l.id) return;
    this.sql.exec('INSERT OR IGNORE INTO gmsg (id, at, from_pub, nick, emoji, hue, text, sticker, re) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', l.id, l.at, l.from, l.nick ?? null, l.emoji ?? null, l.hue ?? null, l.text ?? null, l.sticker ?? null, l.re ?? null);
  }
  /** the last `limit` messages of the past 24 h (older than `before` when scrolling up), oldest first */
  lines(limit = LIMITS.groupHistoryMax, before = Date.now() + 1) {
    const rows = this.sql.exec('SELECT * FROM gmsg WHERE at > ? AND at < ? ORDER BY at DESC LIMIT ?', Date.now() - LIMITS.groupKeepMs, before, limit).toArray() as any[];
    return rows.reverse().map((r) => ({ id: r.id, at: r.at, from: r.from_pub, nick: r.nick, emoji: r.emoji, hue: r.hue, ...(r.sticker ? { sticker: r.sticker } : { text: r.text }), ...(r.re ? { re: r.re } : {}), reacts: JSON.parse(r.reacts || '{}') }));
  }
  /** a banned person's messages disappear from this group at once (called by ModerationDO) */
  purge(pub: string) {
    if (this.kind === 'p') return 0;
    const n = (this.sql.exec('SELECT COUNT(*) AS n FROM gmsg WHERE from_pub = ?', pub).toArray()[0] as any).n;
    this.sql.exec('DELETE FROM gmsg WHERE from_pub = ?', pub);
    this.history = this.history.filter((l) => l.from !== pub);
    if (n) this.broadcast(frame('purged', { from: pub }));
    return n;
  }
  async scheduleCleanup() {
    if (this.kind === 'p') return;
    const a = await this.ctx.storage.getAlarm();
    if (!a) await this.ctx.storage.setAlarm(Date.now() + 3600 * 1000);
  }

  /** the game host for this chat (G2): only what each person may see goes to their sockets */
  async gameHost() {
    if (this.games) return this.games;
    const send = (pub: string, f: any) => { const { t, ...rest } = f; const out = frame(t, rest); for (const o of this.sockets()) if (this.att(o).pub === pub) try { o.send(out); } catch (_) {} };
    const host = new GameHost({
      kind: this.kind === 'p' || this.kind === 'f' ? 'p' : 'g', now: () => Date.now(),
      send,
      sendAll: (f: any, except?: string) => { const { t, ...rest } = f; const out = frame(t, rest); for (const o of this.sockets()) if (this.att(o).pub !== except) try { o.send(out); } catch (_) {} },
      online: () => new Set(this.sockets().map((o) => this.att(o).pub)),
      save: (st: any) => { this.ctx.waitUntil(st ? this.ctx.storage.put('game', st) : this.ctx.storage.delete('game')); },
      timer: (ms: number | null, fn: () => void) => { clearTimeout(this.gameTimer); this.gameTimer = ms ? setTimeout(fn, ms) : null; },
      onResult: (g: any) => {   // G7: points for a real, finished game (anti-farming rules in gamepoints.js)
        const res: any = awardsFor(g, Date.now()); if (!res.awards.length) return;
        const mod: any = this.env.MODERATION.get(this.env.MODERATION.idFromName('global'));
        this.ctx.waitUntil(mod.gamePoints(res).then((out: any[]) => { for (const a of out) send(a.pub, { t: 'gsys', k: 'pts', game: g.kind, pts: a.pts, total: a.total, night: res.night ? 1 : 0, capped: a.capped || '' }); }).catch(() => {}));
      },
    });
    host.load((await this.ctx.storage.get('game')) || null);
    this.games = host;
    return host;
  }
  async onGame(ws: WebSocket, me: any, m: any) {
    if (this.kind === 'p' && (await this.ctx.storage.get('ended'))) return;
    const s: any = this.st(ws), now = Date.now();
    const w = s.gwin && now - s.gwin.at < 1000 ? s.gwin : (s.gwin = { at: now, n: 0 });   // strokes ~20/s; anything above 40 frames a second is dropped
    if (++w.n > 40) return;
    if (this.kind === 'g' && m.a !== 'state' && ((await this.ctx.storage.get<string[]>('muted')) || []).includes(me.pub)) return;
    const host = await this.gameHost();
    if (m.a === 'report') {   // "Report drawing": the turn's strokes go with the report as the snapshot
      const snap = host.snapshot(); if (!snap || snap.drawer === me.pub || s.greported === host.g.id + ':' + host.g.turn) return;
      s.greported = host.g.id + ':' + host.g.turn;
      const t = this.sockets().map((o) => this.att(o)).find((a) => a.pub === snap.drawer); if (!t) return;
      const mod = this.env.MODERATION.get(this.env.MODERATION.idFromName('global'));
      const res = await mod.report({ reporter: me.device, reporterIph: me.iph, target: t.device, targetPub: t.pub, targetIph: t.iph || '', room: this.kind === 'p' ? '' : this.name, targetMask: t.nick,
        context: 'game drawing (কী আঁকলাম)', reason: 'drawing', transcript: [{ from: 'reported', text: '[drawing snapshot] word: ' + (snap.word || '') + ' · strokes: ' + JSON.stringify(snap.strokes).slice(0, 30000), at: now }] });
      ws.send(frame('reported', { saved: res.saved, game: true }));
      return;
    }
    const r = host.handle(me, m);
    // a wrong guess in a group is an ordinary chat line (same filters; no slow mode for guesses). 1-to-1 chats are
    // end-to-end encrypted: the app sends that line itself.
    if (r === 'no' && this.kind !== 'p' && typeof m.text === 'string' && m.text.trim()) return this.onMsg(ws, me, { t: 'msg', text: m.text.trim().slice(0, LIMITS.textMax), id: typeof m.id === 'string' ? m.id.slice(0, 40) : undefined }, true);
  }
  sockets() { return this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN); }
  att(ws: WebSocket) { return ws.deserializeAttachment() as Who & { owner?: boolean; joined: number } }
  st(ws: WebSocket) {
    let s = this.state.get(ws);
    if (!s) {
      const a = this.att(ws);
      const isNew = Date.now() - a.firstSeen < NEW_DEVICE_MS;
      s = { bucket: messageBucket(isNew), recent: [], firstSeen: isNew ? a.firstSeen : undefined, lastSent: 0, lastTyping: 0 };
      this.state.set(ws, s);
    }
    return s;
  }

  async fetch(req: Request) {
    const who = whoFrom(req);
    if (!who || req.headers.get('upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const u = new URL(req.url);
    await this.setName(u.searchParams.get('name') || '');
    const pair = new WebSocketPair(), ws = pair[1];
    const refuse = (code: string, extra = {}) => { console.log(JSON.stringify({ ev: 'refuse', kind: this.kind, code })); this.ctx.acceptWebSocket(ws); ws.send(frame('error', { code, ...extra })); ws.close(4000, code); return new Response(null, { status: 101, webSocket: pair[0] }); };
    const others = this.sockets();

    if (this.kind === 'f') {   // (the token proved this device is one of the two friends)
      for (const o of others) if (this.att(o).device === who.device) o.close(4001, 'replaced');
      if (others.filter((o) => this.att(o).device !== who.device).length >= 2) return refuse('not_member');
    } else if (this.kind === 'p') {
      const members = ((await this.ctx.storage.get<any[]>('members')) || []);
      if (!members.some((m) => m.device === who.device)) return refuse('not_member');
      if (await this.ctx.storage.get('ended')) return refuse('chat_ended');
      for (const o of others) if (this.att(o).device === who.device) o.close(4001, 'replaced');   // same device reconnecting
    } else if (this.kind === 'g') {
      const meta = await this.ctx.storage.get(['owner', 'closed', 'kicked', 'title', 'v2', 'code', 'pub', 'hidden']);
      if (!meta.get('owner')) return refuse('no_group');
      if (meta.get('closed')) return refuse('group_closed');
      if (meta.get('hidden')) return refuse('group_unavailable');
      if (((meta.get('kicked') as string[]) || []).includes(who.pub)) return refuse('kicked');
      const mem = this.memberBy(who.device);
      if (!mem) {   // not a member yet: a public group is open to all; a private one needs its current link code (or an accepted invite, which made them a member)
        if (!meta.get('pub') && meta.get('v2') && (u.searchParams.get('code') || '') !== meta.get('code')) return refuse('not_member');
        if (this.memberCount() >= (await this.maxMembers())) return refuse('group_full');
        await this.addMember(who, Date.now(), (u.searchParams.get('ref') || '').slice(0, 40));
        this.statsDirty = true;
      } else if (mem.nick !== who.nick || mem.emoji !== who.emoji || mem.hue !== who.hue || mem.iph !== who.iph) {   // a renamed Mask / another network now
        this.sql.exec('UPDATE gmem SET nick = ?, emoji = ?, hue = ?, iph = ? WHERE device = ?', who.nick, who.emoji, who.hue, who.iph ?? null, who.device);
      }
    } else if (others.length >= LIMITS.roomShardMax + 50) return refuse('room_full');

    const owner = this.kind === 'g' && ((await this.isOwner(who.device)) || (!!u.searchParams.get('ownerHash') && u.searchParams.get('ownerHash') === (await this.ctx.storage.get('owner'))));
    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment({ ...who, owner, joined: Date.now() });

    if (this.kind === 'f') {
      ws.send(frame('fgame_ready', { you: { pub: who.pub, nick: who.nick } }));
      if (this.games) try { this.games.tick(); } catch (_) {}
    } else if (this.kind === 'p') {
      const members = (await this.ctx.storage.get<any[]>('members')) || [];
      const peer = members.find((m) => m.device !== who.device);
      const peerHere = others.some((o) => this.att(o).device === peer?.device);
      ws.send(frame('chat_ready', { peerHere, common: (await this.ctx.storage.get('common')) || [] }));
      // what the other side sent while this one was away: held messages + the last 90 s of the chat (a dropped socket is
      // not always noticed at once, so something may have gone to the dead one). The app ignores ids it already has.
      const pending = (await this.ctx.storage.get<any[]>('pending')) || [];
      const seen = new Set(pending.map((p) => p.id));
      const lines: Line[] = (await this.ctx.storage.get<Line[]>('recent')) || this.history;
      const recent = lines.filter((l) => l.from !== who.pub && l.id && !seen.has(l.id) && Date.now() - l.at < 90000)
        .map((l: any) => ({ id: l.id, ...(l.e !== undefined ? { e: l.e, n: l.n } : l.sticker ? { sticker: l.sticker } : { text: l.text }), ...(l.re ? { re: l.re } : {}), at: l.at }));
      for (const p of [...recent, ...pending].sort((a, b) => a.at - b.at)) ws.send(frame('msg', p));
      if (pending.length) await this.ctx.storage.delete('pending');
      for (const o of others) if (this.att(o).device !== who.device) try { o.send(frame('peer_here')); } catch (_) {}   // never the replaced socket
      if (peerHere) await this.ctx.storage.setAlarm(Date.now() + 20000);   // both here: check for silently dead sockets every 20 s
    } else {
      const shard = Number(this.name.split('#')[1]) || 1;
      const room = this.name.slice(2).split('#')[0];
      ws.send(frame('joined', {
        kind: this.kind === 'g' ? 'group' : 'room', room: this.kind === 'g' ? (await this.ctx.storage.get('title')) : room,
        label: this.kind === 'g' ? (await this.ctx.storage.get('title')) : roomLabel(room, shard), shard, owner,
        you: { pub: who.pub, nick: who.nick, emoji: who.emoji, hue: who.hue }, history: this.lines(), keepHours: 24,
        count: this.onlineCount(), slowModeMs: this.kind === 'g' ? LIMITS.groupSlowModeMs : 0,
        ...(this.kind === 'g' ? { ...(await this.groupInfo(owner, who.pub)), myref: await refKey(this.env.HMAC_SECRET, who.device) } : {}),
      }));
      this.markDirty();
      if (this.kind === 'g') this.statsDirty = true;
    }
    this.reportCount(true);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  /** what a member sees about the group when joining (and after an edit) */
  async groupInfo(owner: boolean, pub: string) {
    const m = await this.ctx.storage.get(['icon', 'canInvite', 'pub', 'vibe', 'tags', 'slug', 'pinned', 'muted', 'v3', 'code', 'title', 'confessOff']);
    const v3 = !!m.get('v3'), isPub = !!m.get('pub');
    return { icon: (m.get('icon') as string) || '🔒', members: this.memberCount(), today: this.activeToday(), canInvite: owner || isPub || !!m.get('canInvite'), membersCanInvite: isPub || !!m.get('canInvite'), max: await this.maxMembers(),
      v3, pub: isPub, vibe: (m.get('vibe') as string) || '', tags: (m.get('tags') as string[]) || [], slug: (m.get('slug') as string) || '', title: m.get('title'), pinned: m.get('pinned') || null,
      mutedMe: ((m.get('muted') as string[]) || []).includes(pub), confessOff: !!m.get('confessOff'), ...(owner && !isPub && v3 ? { code: m.get('code') } : {}),
      brought: this.brought(), invited: this.invitedTotal(), wallGoal: GROUP.wallGoal };
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (ws.readyState !== WebSocket.OPEN) return;   // closed by us a moment ago (honeypot / challenge): frames still in flight are ignored
    const p = parseClient(raw);
    if (!p.ok) return ws.send(frame('error', { code: p.code }));
    const m = p.msg, me = this.att(ws);
    this.lastHeard.set(ws, Date.now());
    this.countMsg();
    if (this.kind === 'f' && m.t !== 'game' && m.t !== 'ping') return;   // a friends' game room carries game frames only
    switch (m.t) {
      case 'msg': return this.onMsg(ws, me, m);
      case 'game': return this.onGame(ws, me, m);
      case 'typing': return this.onTyping(ws, me, m.on);
      case 'react': return this.onReact(ws, me, m);
      case 'read': if (this.kind === 'p' && this.st(ws).bucket.take(0.2)) this.toOthers(ws, frame('read', { id: m.id })); return;   // "Seen" (rate-limited)
      case 'skip': case 'leave': return this.onLeave(ws, me, m.t);
      case 'report': return this.onReport(ws, me, m);
      case 'block': if (this.kind === 'p') { this.ctx.waitUntil((this.env.GUARD.get(this.env.GUARD.idFromName('global')) as any).count('block').catch(() => {})); return this.onLeave(ws, me, 'block'); } return;
      case 'friend_add': return this.onFriendAdd(ws, me);
      case 'kick': return this.onKick(ws, me, m.target);
      case 'group_invite': {
        if (this.kind !== 'g') return;
        const r: any = await this.invite(me as any, { friend: typeof m.to === 'string' ? m.to : undefined, mask: typeof m.mask === 'string' ? m.mask : undefined });
        return ws.send(r.ok ? frame('invite_sent', {}) : frame('error', { code: r.error }));
      }
      case 'invite_link': case 'reset_link': {
        if (this.kind !== 'g') return;
        const owner = await this.isOwner(me.device) || (me as any).owner;
        if (!(owner || (await this.ctx.storage.get('canInvite')))) return ws.send(frame('error', { code: 'not_allowed' }));
        if (m.t === 'reset_link') {
          if (!owner) return ws.send(frame('error', { code: 'not_allowed' }));
          const code = randomId(8); await this.ctx.storage.put('code', code);
          if (await this.ctx.storage.get('v3')) await this.dir().setCode(this.name.slice(2), code);   // the old /j/ link stops working at once
        }
        return ws.send(frame('invite_link', { group: this.name.slice(2), code: (await this.ctx.storage.get('code')) || '' }));
      }
      case 'set_confess': {   // the owner turns the Midnight Confession card + pop-up off (or on) for this group
        if (this.kind !== 'g' || !((await this.isOwner(me.device)) || (me as any).owner)) return ws.send(frame('error', { code: 'not_allowed' }));
        await this.ctx.storage.put('confessOff', m.on !== true);
        return this.broadcast(frame('group_settings', { confessOff: m.on !== true }));
      }
      case 'set_invites': {
        if (this.kind !== 'g' || !((await this.isOwner(me.device)) || (me as any).owner)) return ws.send(frame('error', { code: 'not_allowed' }));
        await this.ctx.storage.put('canInvite', m.on === true);
        return this.broadcast(frame('group_settings', { membersCanInvite: m.on === true }));
      }
      case 'transfer': {
        if (this.kind !== 'g' || !((await this.isOwner(me.device)) || (me as any).owner)) return ws.send(frame('error', { code: 'not_allowed' }));
        const to = (await this.gmembers()).find((x) => x.pub === m.target);
        if (!to || to.device === me.device) return ws.send(frame('error', { code: 'not_allowed' }));
        await this.ctx.storage.put('ownerDevice', to.device);
        for (const o of this.sockets()) { const a = this.att(o); if (a.device === to.device) { o.serializeAttachment({ ...a, owner: true }); o.send(frame('you_own')); } else if (a.device === me.device) o.serializeAttachment({ ...a, owner: false }); }
        return this.broadcast(frame('notice', { code: 'owner_changed', nick: to.nick }));
      }
      case 'leave_group': {
        if (this.kind !== 'g') return;
        await this.removeMember(me.device, 'left');
        try { ws.close(1000, 'left'); } catch (_) {}
        return;
      }
      case 'close_group': return this.onCloseGroup(ws, me);
      case 'edit_group': return this.onEdit(ws, me, m);
      case 'pin': return this.onPin(ws, me, m);
      case 'mute': return this.onMute(ws, me, m);
      case 'members': if (this.kind !== 'p') ws.send(frame('members', { list: await this.memberList(), ...(this.kind === 'g' ? { members: this.memberCount(), today: this.activeToday() } : {}) })); return;
      case 'history': if (this.kind !== 'p') ws.send(frame('history', { lines: this.lines(LIMITS.groupHistoryMax, Number(m.before) || Date.now()) })); return;
    }
  }

  async onMsg(ws: WebSocket, me: Who & { owner?: boolean }, m: any, guess = false) {
    if (ws.readyState !== WebSocket.OPEN) return;
    const s: any = this.st(ws), now = Date.now();
    if (m.hp) { try { ws.close(1000, 'bye'); } catch (_) {} return; }   // Part E: the hidden honeypot was filled → silently dropped
    if (machineRhythm(noteSend(s.times || (s.times = []), now))) { ws.send(frame('challenge', { why: 'rhythm' })); try { ws.close(4401, 'challenge'); } catch (_) {} return; }
    const peerAway = this.kind === 'p' && !this.sockets().some((o) => o !== ws);
    if (peerAway && (await this.ctx.storage.get('ended'))) return ws.send(frame('blocked', { id: m.id, reason: 'peer_gone' }));
    if (this.kind === 'g') this.ctx.waitUntil(this.touch(now));
    if (this.kind === 'g' && ((await this.ctx.storage.get<string[]>('muted')) || []).includes(me.pub)) return ws.send(frame('blocked', { id: m.id, reason: 'muted_by_owner' }));
    if (this.kind === 'g' && !guess && now - s.lastSent < LIMITS.groupSlowModeMs) return ws.send(frame('blocked', { id: m.id, reason: 'slow_mode', waitMs: LIMITS.groupSlowModeMs - (now - s.lastSent) }));
    const limited = allowMessage(s, now);
    if (limited) return ws.send(frame('blocked', { id: m.id, reason: limited }));
    if (this.kind === 'p' && m.e === undefined && this.env.E2E_REQUIRED === '1') return ws.send(frame('blocked', { id: m.id, reason: 'encryption_required' }));   // 1-to-1 chats are end-to-end encrypted: never plaintext
    if (m.text !== undefined) {   // group chats only (not end-to-end encrypted): filtered here
      const bad = checkMessage(m.text, { recent: s.recent, now, extraTerms: extraTerms(this.env), contact: this.kind !== 'g' || !!(await this.ctx.storage.get('pub')), strikes: s });   // private groups may share contacts; public ones may not
      if (bad) return ws.send(frame('blocked', { id: m.id, reason: bad, ...(CONTACT_REASONS.includes(bad) ? { match: (contactMatch(m.text) || {}).match, rule: (contactMatch(m.text) || {}).rule } : {}) }));   // the sender sees why
      remember(s.recent, m.text, now);
      if (this.kind !== 'p' && (this.games || !this.noGame) && (await this.gameHost()).blocksChat(me.pub, m.text)) return ws.send(frame('blocked', { id: m.id, reason: 'game_word' }));   // the drawer can't type the word
    }
    if (!guess) s.lastSent = now;
    const body: any = m.e !== undefined ? { e: m.e, n: m.n } : m.sticker ? { sticker: m.sticker } : { text: m.text };   // ciphertext is relayed as it is
    if (m.re) body.re = m.re;   // a reply: only the quoted message's id travels
    const line: Line = { from: me.pub, nick: me.nick, emoji: me.emoji, hue: me.hue, ...body, at: now, id: m.id };
    this.history.push(line);
    if (this.kind === 'p') {   // kept in storage too: this object may hibernate (memory wiped) while a phone reconnects
      const kept = ((await this.ctx.storage.get<Line[]>('recent')) || []).slice(-(LIMITS.reportTranscriptMax - 1));
      kept.push(line);
      await this.ctx.storage.put('recent', kept);
    }
    if (this.history.length > (this.kind === 'p' ? LIMITS.reportTranscriptMax : LIMITS.historyMax)) this.history.shift();
    if (this.kind !== 'p') { this.storeLine(line); await this.scheduleCleanup(); }
    if (this.kind === 'g') {
      this.lastMsgAt = now; this.statsDirty = true; this.markDirty();
      // an invited member's 3rd message makes their invite real: the inviter's count (badge) and the group goal go up
      const r = this.sql.exec('UPDATE gmem SET msgs = MIN(msgs + 1, 1000000), lastmsg = ? WHERE device = ? RETURNING msgs, refby', now, me.device).toArray()[0] as any;
      this.ctx.waitUntil(this.notifyAway(now, me, line).catch(() => {}));
      if (r && r.refby && r.msgs === GROUP.realJoinMsgs) this.broadcast(frame('invites', { pub: r.refby, brought: this.brought()[r.refby] || 0, invited: this.invitedTotal(), wallGoal: GROUP.wallGoal }));
    }
    if (this.typing.delete(me.pub)) this.markDirty();
    if (peerAway) {   // the other side is reconnecting: keep it (max 30) and hand it over when they are back
      const pending = ((await this.ctx.storage.get<any[]>('pending')) || []).slice(-29);
      pending.push({ id: m.id, ...body, at: now });
      await this.ctx.storage.put('pending', pending);
      return ws.send(frame('sent', { id: m.id, at: now, queued: true }));
    }
    ws.send(frame('sent', { id: m.id, at: now }));
    const out = this.kind === 'p' ? frame('msg', { id: m.id, ...body, at: now }) : frame('msg', { id: m.id, ...body, at: now, from: me.pub, nick: me.nick, emoji: me.emoji, hue: me.hue });
    this.toOthers(ws, out);
  }

  /** An emoji reaction on a message (fixed set; rate-limited like messages, never stored) */
  onReact(ws: WebSocket, me: Who, m: any) {
    const s = this.st(ws);
    if (!s.bucket.take(0.5)) return ws.send(frame('blocked', { id: m.id, reason: 'slow_down' }));
    const off = m.off === true ? { off: true } : {};
    const out = this.kind === 'p' ? frame('react', { id: m.id, emoji: m.emoji, ...off }) : frame('react', { id: m.id, emoji: m.emoji, from: me.pub, nick: me.nick, ...off });
    this.toOthers(ws, out);
    if (this.kind !== 'p') {   // reactions are part of the stored message (counts per emoji)
      const r = this.sql.exec('SELECT reacts FROM gmsg WHERE id = ?', m.id).toArray()[0] as any;
      if (r) { const o = JSON.parse(r.reacts || '{}'); o[m.emoji] = Math.max(0, (o[m.emoji] || 0) + (m.off ? -1 : 1)); if (!o[m.emoji]) delete o[m.emoji]; this.sql.exec('UPDATE gmsg SET reacts = ? WHERE id = ?', JSON.stringify(o), m.id); }
    }
  }

  onTyping(ws: WebSocket, me: Who, on: boolean) {
    const s = this.st(ws), now = Date.now();
    if (this.kind === 'p') {   // 1-to-1: forward at most every 1.5 s ("stopped" always goes through)
      if (on && now - s.lastTyping < LIMITS.typingEveryMs) return;
      s.lastTyping = on ? now : 0;
      return this.toOthers(ws, frame('typing', { on }));
    }
    if (on) this.typing.set(me.pub, { nick: me.nick, until: now + 4000 }); else this.typing.delete(me.pub);
    this.markDirty();
  }

  /** how: 'leave' (ended the chat) | 'skip' (Next) | 'block' | 'report' — the other side offers "Talk again" only after 'leave' */
  async onLeave(ws: WebSocket, me: Who, how = 'leave') {
    if (this.kind === 'p') {
      await this.markEnded();
      this.toOthers(ws, frame('peer_left', { how }));
    }
    ws.close(1000, 'left');
    this.markDirty();
    this.reportCount(true);
  }

  /** A group's members: everyone here now (online) and, for a private group, the members who are away. Never device ids. */
  async memberList() {
    const out = new Map<string, any>();
    for (const o of this.sockets()) { const a = this.att(o); if (a && a.pub && !out.has(a.pub)) out.set(a.pub, { pub: a.pub, nick: a.nick, emoji: a.emoji, hue: a.hue, online: true }); }
    if (this.kind === 'g') for (const m of (await this.gmembers())) if (m.pub && !out.has(m.pub)) out.set(m.pub, { pub: m.pub, nick: m.nick, emoji: m.emoji, hue: m.hue, online: false });
    if (this.kind === 'g') { const b = this.brought(); for (const [k, v] of out) if (b[k]) v.brought = b[k]; }
    return [...out.values()].slice(0, 100);
  }
  /** "Report group": the whole group goes to the review queue with its last 50 messages (no one is suspended by it). */
  async reportGroup(ws: WebSocket, me: Who, m: any) {
    const transcript = this.lines(50).map((l: any) => ({ from: l.from === me.pub ? 'reporter' : (l.nick || 'member'), text: l.text ?? `[sticker: ${l.sticker}]`, at: l.at }));
    const mod = this.env.MODERATION.get(this.env.MODERATION.idFromName('global'));
    const res: any = await (mod as any).report({ reporter: me.device, reporterIph: me.iph, target: 'group:' + this.name, targetPub: '', targetIph: '', room: this.name, targetMask: 'group',
      context: (this.name.startsWith('g:') ? 'private group chat' : 'group chat: ' + this.name.slice(2)) + ' (the whole group)', reason: m.reason, transcript });
    ws.send(frame('reported', { saved: res.saved, group: true }));
    if (this.kind === 'g' && (await this.ctx.storage.get('v3'))) await this.dir().report(this.name.slice(2), me.pub).catch(() => {});   // 3 different people in 24 h → hidden
  }

  async onReport(ws: WebSocket, me: Who, m: any) {
    if (this.kind !== 'p' && m.target === 'group') return this.reportGroup(ws, me, m);
    let target: (Who & { device: string }) | undefined;
    if (this.kind === 'p') {
      const members = (await this.ctx.storage.get<any[]>('members')) || [];
      target = members.find((x) => x.device !== me.device);
    } else {
      const sock = this.sockets().find((o) => this.att(o).pub === m.target);
      target = sock ? this.att(sock) : undefined;
    }
    if (!target) return ws.send(frame('error', { code: 'report_target_gone' }));
    // only this chat's lines: for a 1-to-1 chat both sides, for a room the last 50 messages
    // 1-to-1 chats are end-to-end encrypted: the server can't read them, so a report carries only what the reporter's device
    // chose to send after asking them ("Send recent messages with this report?"); group chats: the last 50 lines
    const transcript = this.kind === 'p' ? (m.transcript || []).map((x: any) => ({ from: x.mine ? 'reporter' : 'reported', text: x.text, at: x.at, sentBy: 'reporter device' }))
      : this.lines(50).map((l: any) => ({ from: l.from === target!.pub ? 'reported' : l.from === me.pub ? 'reporter' : (l.nick || 'member'), text: l.text ?? `[sticker: ${l.sticker}]`, at: l.at }));
    const mod = this.env.MODERATION.get(this.env.MODERATION.idFromName('global'));
    const res = await mod.report({ reporter: me.device, reporterIph: me.iph, target: target.device, targetPub: target.pub, targetIph: target.iph || '', room: this.kind === 'p' ? '' : this.name,
      targetMask: target.nick, context: this.kind === 'p' ? '1-to-1 chat' : this.name.startsWith('g:') ? 'private group chat' : 'group chat: ' + this.name.slice(2), reason: m.reason, transcript });
    ws.send(frame('reported', { saved: res.saved }));
    this.ctx.waitUntil(this.env.GUARD.get(this.env.GUARD.idFromName('global')).count('report'));
    if (res.suspended) { for (const o of this.sockets()) if (this.att(o).device === target.device) { o.send(frame('suspended')); o.close(4003, 'suspended'); } this.purge(target.pub); }
    if (this.kind === 'p') await this.onLeave(ws, me, 'report');
  }

  async onFriendAdd(ws: WebSocket, me: Who) {
    if (this.kind !== 'p') return;
    const members = (await this.ctx.storage.get<any[]>('members')) || [];
    const peer = members.find((x) => x.device !== me.device);
    if (!peer) return;
    await this.ctx.storage.put('friend:' + me.pub, true);
    if (await this.ctx.storage.get('friend:' + peer.pub)) {   // both said yes → friends (still anonymous: nickname + avatar)
      const F = this.env.FRIEND;
      await F.get(F.idFromName(me.friend)).addFriend({ friend: peer.friend, nick: peer.nick, emoji: peer.emoji, hue: peer.hue });
      await F.get(F.idFromName(peer.friend)).addFriend({ friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue });
      for (const o of this.sockets()) {
        const a = this.att(o), other = a.device === me.device ? peer : me;
        o.send(frame('friend_added', { friend: other.friend, nick: other.nick, emoji: other.emoji, hue: other.hue }));
      }
      this.ctx.waitUntil(this.env.GUARD.get(this.env.GUARD.idFromName('global')).count('friend'));
    } else {
      ws.send(frame('friend_pending'));
      this.toOthers(ws, frame('friend_asked'));
    }
  }

  async touch(now = Date.now()) {
    if (now - this.lastTouch < 3600 * 1000) return;
    this.lastTouch = now;
    await this.ctx.storage.put({ lastActivity: now, warned: false });
  }
  async onKick(ws: WebSocket, me: Who & { owner?: boolean }, target: string) {
    if (this.kind !== 'g' || !me.owner || !target || target === me.pub) return ws.send(frame('error', { code: 'not_allowed' }));
    const kicked = ((await this.ctx.storage.get<string[]>('kicked')) || []);
    if (!kicked.includes(target)) { kicked.push(target); await this.ctx.storage.put('kicked', kicked.slice(-200)); }
    for (const o of this.sockets()) if (this.att(o).pub === target) { o.send(frame('kicked')); o.close(4004, 'kicked'); }
    const gone = (await this.gmembers()).find((x) => x.pub === target);
    if (gone) await this.removeMember(gone.device, 'kicked'); else this.broadcast(frame('notice', { code: 'member_kicked' }));
    this.markDirty();
  }

  async onCloseGroup(ws: WebSocket, me: Who & { owner?: boolean }) {
    if (this.kind !== 'g' || !me.owner) return ws.send(frame('error', { code: 'not_allowed' }));
    await this.deleteGroup('owner');
  }

  // ── Groups 2.0 owner tools ──
  async ownerOf(me: any) { return this.kind === 'g' && ((await this.isOwner(me.device)) || !!me.owner); }
  /** edit name / emoji / description (same name rules as creating; the /g/ link stays the same) */
  async onEdit(ws: WebSocket, me: any, m: any) {
    if (!(await this.ownerOf(me))) return ws.send(frame('error', { code: 'not_allowed' }));
    const cur = await this.ctx.storage.get(['title', 'icon', 'vibe', 'v3']);
    const title = typeof m.title === 'string' ? cleanTitle(m.title) : (cur.get('title') as string);
    const vibe = typeof m.vibe === 'string' ? cleanTitle(m.vibe, GROUP.vibeMax) : ((cur.get('vibe') as string) || '');
    const bad = checkGroupText(title, extraTerms(this.env)) || checkGroupText(vibe, extraTerms(this.env), { allowEmpty: true });
    if (bad) return ws.send(frame('error', { code: 'bad_name', reason: bad }));
    const icon = typeof m.emoji === 'string' ? cleanEmoji(m.emoji, (cur.get('icon') as string) || '💬') : (cur.get('icon') as string);
    const tags = inferTags(title, vibe);
    await this.ctx.storage.put({ title, icon, vibe, tags });
    if (cur.get('v3')) await this.dir().edit(this.name.slice(2), { title, emoji: icon, vibe, tags });
    this.broadcast(frame('group_edited', { title, icon, vibe, tags }));
  }
  /** pin one message at the top (or unpin with id: null) */
  async onPin(ws: WebSocket, me: any, m: any) {
    if (!(await this.ownerOf(me))) return ws.send(frame('error', { code: 'not_allowed' }));
    if (!m.id) { await this.ctx.storage.put('pinned', null); return this.broadcast(frame('pinned', { pinned: null })); }
    const r = this.sql.exec('SELECT * FROM gmsg WHERE id = ?', String(m.id).slice(0, 40)).toArray()[0] as any;
    if (!r) return ws.send(frame('error', { code: 'no_message' }));
    const pinned = { id: r.id, text: r.text ?? null, sticker: r.sticker ?? null, nick: r.nick, at: r.at };
    await this.ctx.storage.put('pinned', pinned);
    this.broadcast(frame('pinned', { pinned }));
  }
  /** mute / unmute a member (they can read but not send here) */
  async onMute(ws: WebSocket, me: any, m: any) {
    if (!(await this.ownerOf(me)) || typeof m.target !== 'string' || m.target === me.pub) return ws.send(frame('error', { code: 'not_allowed' }));
    const muted = ((await this.ctx.storage.get<string[]>('muted')) || []).filter((x) => x !== m.target);
    if (m.on !== false) muted.push(m.target);
    await this.ctx.storage.put('muted', muted.slice(-500));
    for (const o of this.sockets()) if (this.att(o).pub === m.target) o.send(frame('muted', { on: m.on !== false }));
    ws.send(frame('mute_done', { target: m.target, on: m.on !== false }));
  }
  /** group notifications: every member who isn't in this group right now hears "N new messages in <group>" through their
   *  friend address (live in the app, or a push when it's closed) — at most every 2 minutes per member, counted from when
   *  they last were here / were told */
  /** members who are not in the group right now: an @mention of their Mask or a reply to their message reaches them at once
   *  (push too, silent in quiet hours); everything else as "N new messages" (+ the last message, for their open app's Chat
   *  list) at most every 20 s — and as a push at most once per 2 hours (FriendDO decides). */
  async notifyAway(now: number, me: any, line?: any) {
    const here = new Set(this.sockets().map((o) => this.att(o).device));
    const named = mentionsIn(line && line.text);
    let repliedTo = '';
    if (line && line.re) repliedTo = ((this.sql.exec('SELECT from_pub FROM gmsg WHERE id = ?', line.re).toArray()[0] as any) || {}).from_pub || '';
    const direct = (named.size || repliedTo) ? (this.sql.exec('SELECT device, friend, pub, nick, seen, notified FROM gmem WHERE friend IS NOT NULL AND device != ? LIMIT 2000', me.device).toArray() as any[])
      .filter((r) => r.pub === repliedTo || (r.nick && named.has(String(r.nick).toLowerCase()))) : [];
    const directDev = new Set(direct.map((r) => r.device));
    const rows = this.sql.exec('SELECT device, friend, notified, seen FROM gmem WHERE friend IS NOT NULL AND device != ? AND notified < ? LIMIT 500', me.device, now - GROUP.notifyEveryMs).toArray() as any[];
    if (!rows.length && !direct.length) return;
    const meta = await this.ctx.storage.get(['title', 'icon']);
    const title = (meta.get('title') as string) || 'Group', icon = (meta.get('icon') as string) || '💬', group = this.name.slice(2);
    const last = line ? { nick: me.nick, text: line.text ? String(line.text).slice(0, 80) : '', sticker: !!line.sticker, at: now } : undefined;
    const count = (r: any) => (this.sql.exec('SELECT COUNT(*) AS n FROM gmsg WHERE at > ?', Math.max(r.notified || 0, r.seen || 0, now - LIMITS.groupKeepMs)).toArray()[0] as any).n || 1;
    const tell = (r: any, mention: '' | 'mention' | 'reply') => {
      const n = count(r);
      this.sql.exec('UPDATE gmem SET notified = ? WHERE device = ?', now, r.device);
      this.ctx.waitUntil((this.env.FRIEND.get(this.env.FRIEND.idFromName(r.friend)) as any).groupActivity({ group, title, icon, n, from: me.nick, last, ...(mention ? { mention } : {}) }).catch(() => {}));
    };
    for (const r of direct) if (!here.has(r.device)) tell(r, r.pub === repliedTo ? 'reply' : 'mention');
    for (const r of rows) if (!here.has(r.device) && !directDev.has(r.device)) tell(r, '');
  }
  /** real numbers for the directory: people here now (+ up to 5 avatars), messages in the last hour, members, joins this week */
  async pushStats(now = Date.now()) {
    if (now - this.lastStats < 15000) return;   // at most every 15 s (the alarm keeps trying while something changed)
    this.statsDirty = false; this.lastStats = now;
    if (!(await this.ctx.storage.get('v3')) || (await this.ctx.storage.get('closed'))) return;
    const socks = this.sockets(), seen = new Set<string>(), av: { e: string; h: number }[] = [];
    for (const o of socks) { const a = this.att(o); if (a && !seen.has(a.pub)) { seen.add(a.pub); if (av.length < 5) av.push({ e: a.emoji, h: a.hue }); } }
    const msgs1h = (this.sql.exec('SELECT COUNT(*) AS n FROM gmsg WHERE at > ?', now - 3600000).toArray()[0] as any).n;
    const joinsWeek = (this.sql.exec('SELECT COUNT(*) AS n FROM gmem WHERE joined > ?', now - 7 * 86400000).toArray()[0] as any).n;
    const last = this.lastMsgAt || ((this.sql.exec('SELECT MAX(at) AS m FROM gmsg').toArray()[0] as any).m || 0);
    await this.dir().stats(this.name.slice(2), { online: seen.size, msgs1h, members: this.memberCount(), joinsWeek, last, av }).catch(() => {});
  }

  toOthers(ws: WebSocket, data: string) { for (const o of this.sockets()) if (o !== ws) try { o.send(data); } catch (_) {} }
  broadcast(data: string) { for (const o of this.sockets()) try { o.send(data); } catch (_) {} }

  // typing names + member count go out together at most every 1.5 s
  markDirty() {
    if (this.kind === 'p' || this.dirty) return;
    this.dirty = true;
    this.ctx.storage.setAlarm(Date.now() + LIMITS.typingEveryMs);
  }
  async alarm() {
    if (this.kind === 'p') {
      const endedAt = await this.ctx.storage.get<number>('endedAt');
      if (endedAt && Date.now() >= endedAt + RATE_AFTER_MS) { for (const o of this.sockets()) o.close(1000, 'ended'); await this.ctx.storage.deleteAll(); return; }   // nothing kept
      // a socket that died without a goodbye (app killed, phone off): the client pings every 15 s — nothing heard for 45 s
      // means it's gone → "Stranger is reconnecting…" for 30 s, then "Stranger left"
      if (!(await this.ctx.storage.get('ended'))) {
        const now = Date.now();
        for (const o of this.sockets()) {
          const a = this.att(o);
          const ts = Math.max(this.ctx.getWebSocketAutoResponseTimestamp(o)?.getTime() || 0, (this.lastHeard.get(o) || 0), a.joined || 0);
          if (now - ts > LIMITS.staleSocketMs) { console.log(JSON.stringify({ ev: 'ws_stale', secs: Math.round((now - ts) / 1000) })); try { o.close(4005, 'stale'); } catch (_) {} await this.closed(o, 1006); return; }
        }
      }
      // the second stranger never arrived
      const socks = this.sockets();
      if (socks.length < 2 && !(await this.ctx.storage.get('ended'))) {
        console.log(JSON.stringify({ ev: 'chat_end_alarm', present: socks.length }));
        await this.markEnded();
        for (const o of socks) o.send(frame('peer_left'));
      }
      if (socks.length === 2 && !(await this.ctx.storage.get('ended'))) await this.ctx.storage.setAlarm(Date.now() + 20000);   // keep checking
      return;
    }
    this.dirty = false;
    const now = Date.now();
    this.sql.exec('DELETE FROM gmsg WHERE at < ?', now - LIMITS.groupKeepMs);   // the 24 h window
    if (this.kind === 'g' && (await this.ctx.storage.get('v2')) && !(await this.ctx.storage.get('closed'))) await this.lifetime(now);
    if (this.kind === 'g' && this.statsDirty) await this.pushStats(now);
    for (const [k, v] of this.typing) if (v.until < now) this.typing.delete(k);
    const names = [...this.typing.values()].map((v) => v.nick).slice(0, 3);
    this.broadcast(frame('room_state', { count: this.onlineCount(), ...(this.kind === 'g' ? { members: this.memberCount(), today: this.activeToday(now) } : {}), typing: names, typingMore: Math.max(0, this.typing.size - 3) }));
    if (this.typing.size || this.statsDirty) return this.markDirty();
    if (!this.sockets().length) this.history = [];
    let next = (this.sql.exec('SELECT COUNT(*) AS n FROM gmsg').toArray()[0] as any).n ? now + 3600 * 1000 : 0;   // hourly clean-up while messages exist
    if (this.kind === 'g' && (await this.ctx.storage.get('v2')) && !(await this.ctx.storage.get('v3')) && !(await this.ctx.storage.get('closed'))) {
      const last = (await this.ctx.storage.get<number>('lastActivity')) || now;
      const due = (await this.ctx.storage.get('warned')) ? last + LIMITS.groupIdleMs : last + LIMITS.groupWarnMs;
      next = next ? Math.min(next, due) : due;
    }
    if (next) await this.ctx.storage.setAlarm(Math.max(now + 1000, next));
  }
  /** A private group lives while people talk: a warning after 25 days without messages, deleted at 30. */
  async lifetime(now = Date.now()) {
    const last = (await this.ctx.storage.get<number>('lastActivity')) || now;
    const v3 = !!(await this.ctx.storage.get('v3'));
    // Groups 2.0 groups are never removed for being quiet: a public one "rests" (off the public lists after 7 days, the
    // directory decides from its last message) and stays fully usable for its members; private ones just stay.
    if (v3 || (await this.ctx.storage.get('launch'))) return;
    if (now - last >= LIMITS.groupIdleMs) return this.deleteGroup('idle');
    if (now - last >= LIMITS.groupWarnMs && !(await this.ctx.storage.get('warned'))) {
      await this.ctx.storage.put('warned', true);
      const deleteAt = last + LIMITS.groupIdleMs, title = (await this.ctx.storage.get<string>('title')) || 'Private group';
      this.broadcast(frame('notice', { code: 'group_idle_warning', deleteAt }));
      for (const m of await this.gmembers()) if (m.friend) this.ctx.waitUntil((this.env.FRIEND.get(this.env.FRIEND.idFromName(m.friend)) as any).notice({ kind: 'group_warning', group: this.name.slice(2), title, deleteAt }).catch(() => {}));
    }
  }

  async webSocketClose(ws: WebSocket, code: number) { this.closed(ws, code); }
  async webSocketError(ws: WebSocket) { this.closed(ws, 1006); }
  async closed(ws: WebSocket, code = 1000) {
    this.state.delete(ws);
    const a = this.att(ws);
    // diagnostics for `wrangler tail` (no device ids, keys or text): which kind of socket closed, how, and after how long
    console.log(JSON.stringify({ ev: 'ws_close', kind: this.kind, code, secs: a && a.joined ? Math.round((Date.now() - a.joined) / 100) / 10 : null, left: this.sockets().filter((o) => o !== ws).length }));
    if (a && this.typing.delete(a.pub)) this.markDirty();
    if (this.kind === 'p' && code !== 4001 && !(await this.ctx.storage.get('ended'))) {
      // A dropped socket without "leave" (phone locked, app switched, network blip) does NOT end the chat: the other
      // side sees "reconnecting…", and the same device may come back with its chat token within 60 s. Only then (the
      // alarm) is it "Stranger left". (A 4001 close is the same device's newer socket replacing this one.)
      const others = this.sockets().filter((o) => o !== ws);
      const sameDeviceBack = others.some((o) => this.att(o).device === (a && a.device));
      if (!sameDeviceBack) {
        for (const o of others) o.send(frame('peer_away', { graceMs: LIMITS.resumeGraceMs }));
        await this.ctx.storage.setAlarm(Date.now() + LIMITS.resumeGraceMs);
      }
    }
    if (this.kind === 'g') { this.statsDirty = true; if (a && a.device && !this.sockets().some((o) => o !== ws && this.att(o).device === a.device)) try { this.sql.exec('UPDATE gmem SET seen = ? WHERE device = ?', Date.now(), a.device); } catch (_) {} }   // "new messages" count from when I left
    if (this.kind !== 'p' && this.kind !== 'f') this.markDirty();
    if (this.games) try { this.games.tick(); } catch (_) {}   // a player gone: their 30 s grace starts
    if (!this.sockets().filter((o) => o !== ws).length) { this.history = []; this.flushUsage(); }
    this.reportCount(true);
  }

  // incoming WebSocket messages count as 1/20 request each — reported to GuardDO every 100
  countMsg() { if (++this.msgCount >= 100) this.flushUsage(); }
  flushUsage() {
    const n = this.msgCount; this.msgCount = 0;
    if (n > 0) this.ctx.waitUntil(this.env.GUARD.get(this.env.GUARD.idFromName('global')).addUsage(n / 20, n).catch(() => {}));
  }
  reportCount(force = false) {
    const now = Date.now();
    if (!force && now - this.lastReport < 10000) return;
    this.lastReport = now;
    if (this.kind === 'f') return;   // (both are already counted in the app)
    const n = this.onlineCount();   // people, not sockets (the "online" numbers on the home + topic lists)
    if (this.name) this.ctx.waitUntil(this.env.GUARD.get(this.env.GUARD.idFromName('global')).report(this.name, n).catch(() => {}));
  }
}
