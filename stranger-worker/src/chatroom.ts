// ChatRoomDO — one class, three kinds (by name):
//   "p:<id>"          a private 1-to-1 chat made by a matchmaker (exactly two devices, checked by token)
// Group chats (public and private) keep their messages in this object's SQLite for 24 hours, so people who join
// see the last 100 (with reactions and reply quotes); an hourly alarm deletes older ones. 1-to-1 chats are never stored.
//   "r:<room>#<n>"    a topic room shard ("Everyone", "Study" …; a new shard opens above 1,500 members)
//   "g:<id>"          a private group from an invite link (max 20, creator can kick and close, 3 s slow mode)
// Every message is relayed here (no peer-to-peer). Messages live in memory only (last 50 for rooms / groups, the
// recent ones of a 1-to-1 chat for a report) and disappear when the room empties. Heartbeats are answered by the
// platform (setWebSocketAutoResponse); typing events and member counts are batched by an alarm.
import { DurableObject } from 'cloudflare:workers';
import { frame, LIMITS, PING, PONG, parseClient, roomLabel } from '../../stranger-core/protocol.js';
import { checkMessage, remember } from '../../stranger-core/filters.js';
import { allowMessage, messageBucket, NEW_DEVICE_MS } from '../../stranger-core/limits.js';
import { RATE_AFTER_MS } from '../../stranger-core/moderation.js';
import { whoFrom, extraTerms, type Env, type Who } from './env';

type Kind = 'p' | 'r' | 'g';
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
  dirty = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS gmsg (id TEXT PRIMARY KEY, at INTEGER NOT NULL, from_pub TEXT NOT NULL, nick TEXT, emoji TEXT, hue INTEGER,
      text TEXT, sticker TEXT, re TEXT, reacts TEXT NOT NULL DEFAULT '{}'); CREATE INDEX IF NOT EXISTS gmsg_at ON gmsg (at);`);
    ctx.blockConcurrencyWhile(async () => {
      this.name = (await ctx.storage.get<string>('name')) || '';
      this.kind = (this.name.charAt(0) as Kind) || 'r';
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
  async initGroup(id: string, ownerHash: string, title: string) {
    await this.setName('g:' + id);
    if (await this.ctx.storage.get('owner')) return { ok: false };
    await this.ctx.storage.put({ owner: ownerHash, title: title || 'Private group', created: Date.now(), closed: false, kicked: [] });
    return { ok: true };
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

    if (this.kind === 'p') {
      const members = ((await this.ctx.storage.get<any[]>('members')) || []);
      if (!members.some((m) => m.device === who.device)) return refuse('not_member');
      if (await this.ctx.storage.get('ended')) return refuse('chat_ended');
      for (const o of others) if (this.att(o).device === who.device) o.close(4001, 'replaced');   // same device reconnecting
    } else if (this.kind === 'g') {
      const meta = await this.ctx.storage.get(['owner', 'closed', 'kicked', 'title']);
      if (!meta.get('owner')) return refuse('no_group');
      if (meta.get('closed')) return refuse('group_closed');
      if (((meta.get('kicked') as string[]) || []).includes(who.pub)) return refuse('kicked');
      if (others.filter((o) => this.att(o).device !== who.device).length >= LIMITS.groupMax) return refuse('group_full');
    } else if (others.length >= LIMITS.roomShardMax + 50) return refuse('room_full');

    const owner = this.kind === 'g' && !!u.searchParams.get('ownerHash') && u.searchParams.get('ownerHash') === (await this.ctx.storage.get('owner'));
    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment({ ...who, owner, joined: Date.now() });

    if (this.kind === 'p') {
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
        .map((l) => ({ id: l.id, ...(l.sticker ? { sticker: l.sticker } : { text: l.text }), ...(l.re ? { re: l.re } : {}), at: l.at }));
      for (const p of [...recent, ...pending].sort((a, b) => a.at - b.at)) ws.send(frame('msg', p));
      if (pending.length) await this.ctx.storage.delete('pending');
      for (const o of others) if (this.att(o).device !== who.device) try { o.send(frame('peer_here')); } catch (_) {}   // never the replaced socket
      if (peerHere) await this.ctx.storage.deleteAlarm();
    } else {
      const shard = Number(this.name.split('#')[1]) || 1;
      const room = this.name.slice(2).split('#')[0];
      ws.send(frame('joined', {
        kind: this.kind === 'g' ? 'group' : 'room', room: this.kind === 'g' ? (await this.ctx.storage.get('title')) : room,
        label: this.kind === 'g' ? (await this.ctx.storage.get('title')) : roomLabel(room, shard), shard, owner,
        you: { pub: who.pub, nick: who.nick, emoji: who.emoji, hue: who.hue }, history: this.lines(), keepHours: 24,
        count: others.length + 1, slowModeMs: this.kind === 'g' ? LIMITS.groupSlowModeMs : 0,
      }));
      this.markDirty();
    }
    this.reportCount(true);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const p = parseClient(raw);
    if (!p.ok) return ws.send(frame('error', { code: p.code }));
    const m = p.msg, me = this.att(ws);
    this.countMsg();
    switch (m.t) {
      case 'msg': return this.onMsg(ws, me, m);
      case 'typing': return this.onTyping(ws, me, m.on);
      case 'react': return this.onReact(ws, me, m);
      case 'read': if (this.kind === 'p' && this.st(ws).bucket.take(0.2)) this.toOthers(ws, frame('read', { id: m.id })); return;   // "Seen" (rate-limited)
      case 'skip': case 'leave': return this.onLeave(ws, me, m.t);
      case 'report': return this.onReport(ws, me, m);
      case 'block': if (this.kind === 'p') return this.onLeave(ws, me, 'block'); return;
      case 'friend_add': return this.onFriendAdd(ws, me);
      case 'kick': return this.onKick(ws, me, m.target);
      case 'close_group': return this.onCloseGroup(ws, me);
      case 'members': if (this.kind !== 'p') ws.send(frame('members', { list: await this.memberList() })); return;
      case 'history': if (this.kind !== 'p') ws.send(frame('history', { lines: this.lines(LIMITS.groupHistoryMax, Number(m.before) || Date.now()) })); return;
    }
  }

  async onMsg(ws: WebSocket, me: Who & { owner?: boolean }, m: any) {
    const s = this.st(ws), now = Date.now();
    const peerAway = this.kind === 'p' && !this.sockets().some((o) => o !== ws);
    if (peerAway && (await this.ctx.storage.get('ended'))) return ws.send(frame('blocked', { id: m.id, reason: 'peer_gone' }));
    if (this.kind === 'g' && now - s.lastSent < LIMITS.groupSlowModeMs) return ws.send(frame('blocked', { id: m.id, reason: 'slow_mode', waitMs: LIMITS.groupSlowModeMs - (now - s.lastSent) }));
    const limited = allowMessage(s, now);
    if (limited) return ws.send(frame('blocked', { id: m.id, reason: limited }));
    if (m.text !== undefined) {
      const bad = checkMessage(m.text, { recent: s.recent, now, extraTerms: extraTerms(this.env) });
      if (bad) return ws.send(frame('blocked', { id: m.id, reason: bad }));
      remember(s.recent, m.text, now);
    }
    s.lastSent = now;
    const body: any = m.sticker ? { sticker: m.sticker } : { text: m.text };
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
    if (this.kind === 'g') for (const m of ((await this.ctx.storage.get<any[]>('members')) || [])) if (m.pub && !out.has(m.pub)) out.set(m.pub, { pub: m.pub, nick: m.nick, emoji: m.emoji, hue: m.hue, online: false });
    return [...out.values()].slice(0, 100);
  }
  /** "Report group": the whole group goes to the review queue with its last 50 messages (no one is suspended by it). */
  async reportGroup(ws: WebSocket, me: Who, m: any) {
    const transcript = this.lines(50).map((l) => ({ from: l.from === me.pub ? 'reporter' : (l.nick || 'member'), text: l.text ?? `[sticker: ${l.sticker}]`, at: l.at }));
    const mod = this.env.MODERATION.get(this.env.MODERATION.idFromName('global'));
    const res: any = await (mod as any).report({ reporter: me.device, reporterIph: me.iph, target: 'group:' + this.name, targetPub: '', targetIph: '', room: this.name, targetMask: 'group',
      context: (this.name.startsWith('g:') ? 'private group chat' : 'group chat: ' + this.name.slice(2)) + ' (the whole group)', reason: m.reason, transcript });
    ws.send(frame('reported', { saved: res.saved, group: true }));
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
    const transcript = (this.kind === 'p' ? ((await this.ctx.storage.get<Line[]>('recent')) || this.history) : this.lines(50)).map((l) => ({ from: l.from === target!.pub ? 'reported' : l.from === me.pub ? 'reporter' : (l.nick || 'member'), text: l.text ?? `[sticker: ${l.sticker}]`, at: l.at }));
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

  async onKick(ws: WebSocket, me: Who & { owner?: boolean }, target: string) {
    if (this.kind !== 'g' || !me.owner || !target || target === me.pub) return ws.send(frame('error', { code: 'not_allowed' }));
    const kicked = ((await this.ctx.storage.get<string[]>('kicked')) || []);
    if (!kicked.includes(target)) { kicked.push(target); await this.ctx.storage.put('kicked', kicked.slice(-200)); }
    for (const o of this.sockets()) if (this.att(o).pub === target) { o.send(frame('kicked')); o.close(4004, 'kicked'); }
    this.broadcast(frame('notice', { code: 'member_kicked' }));
    this.markDirty();
  }

  async onCloseGroup(ws: WebSocket, me: Who & { owner?: boolean }) {
    if (this.kind !== 'g' || !me.owner) return ws.send(frame('error', { code: 'not_allowed' }));
    await this.ctx.storage.put('closed', true);
    this.history = [];
    this.sql.exec('DELETE FROM gmsg');
    for (const o of this.sockets()) { o.send(frame('group_closed')); o.close(1000, 'closed'); }
    this.reportCount(true);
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
      // the second stranger never arrived
      const socks = this.sockets();
      if (socks.length < 2 && !(await this.ctx.storage.get('ended'))) {
        console.log(JSON.stringify({ ev: 'chat_end_alarm', present: socks.length }));
        await this.markEnded();
        for (const o of socks) o.send(frame('peer_left'));
      }
      return;
    }
    this.dirty = false;
    const now = Date.now();
    this.sql.exec('DELETE FROM gmsg WHERE at < ?', now - LIMITS.groupKeepMs);   // the 24 h window
    for (const [k, v] of this.typing) if (v.until < now) this.typing.delete(k);
    const names = [...this.typing.values()].map((v) => v.nick).slice(0, 3);
    this.broadcast(frame('room_state', { count: this.sockets().length, typing: names, typingMore: Math.max(0, this.typing.size - 3) }));
    if (this.typing.size) return this.markDirty();
    if (!this.sockets().length) this.history = [];
    if ((this.sql.exec('SELECT COUNT(*) AS n FROM gmsg').toArray()[0] as any).n) await this.ctx.storage.setAlarm(now + 3600 * 1000);   // hourly clean-up while messages exist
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
    if (this.kind !== 'p') this.markDirty();
    if (!this.sockets().filter((o) => o !== ws).length) { this.history = []; this.flushUsage(); }
    this.reportCount(true);
  }

  // incoming WebSocket messages count as 1/20 request each — reported to GuardDO every 100
  countMsg() { if (++this.msgCount >= 100) this.flushUsage(); }
  flushUsage() {
    const n = this.msgCount; this.msgCount = 0;
    if (n > 0) this.ctx.waitUntil(this.env.GUARD.get(this.env.GUARD.idFromName('global')).addUsage(n / 20).catch(() => {}));
  }
  reportCount(force = false) {
    const now = Date.now();
    if (!force && now - this.lastReport < 10000) return;
    this.lastReport = now;
    const n = this.sockets().length;
    if (this.name) this.ctx.waitUntil(this.env.GUARD.get(this.env.GUARD.idFromName('global')).report(this.name, n).catch(() => {}));
  }
}
