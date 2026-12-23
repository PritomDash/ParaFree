// ChatRoomDO — one class, three kinds (by name):
//   "p:<id>"          a private 1-to-1 chat made by a matchmaker (exactly two devices, checked by token)
//   "r:<room>#<n>"    a public topic group chat shard ("Everyone", "Study" …; permanent; a new shard opens above 1,500)
//   "g:<id>"          a private group chat owned by a Mask: name, avatar, owner, members (max 20), invite link,
//                     settings ("Members can invite", off by default), pending invites (7 days) and last activity.
//                     Deleted after 30 days without messages (members are warned at 25), when the last member leaves,
//                     or when the owner deletes it. If the owner leaves, the longest-standing member owns it.
// Every message is relayed here (no peer-to-peer). Messages live in memory only (last 50 for group chats, the recent
// ones of a 1-to-1 chat for a report) and disappear when the room empties. Heartbeats are answered by the platform
// (setWebSocketAutoResponse); typing events and member counts are batched by an alarm.
import { DurableObject } from 'cloudflare:workers';
import { frame, LIMITS, PING, PONG, parseClient, roomLabel, cleanNick } from '../../stranger-core/protocol.js';
import { checkMessage, remember, abuseReason } from '../../stranger-core/filters.js';
import { allowMessage, messageBucket, NEW_DEVICE_MS } from '../../stranger-core/limits.js';
import { RATE_AFTER_MS, validAvatar, validColor, parseMaskId } from '../../stranger-core/masks.js';
import { randomId, friendKey } from '../../stranger-core/identity.js';
import { Engage, cleanPoll } from '../../stranger-core/engage.js';
import { TOPIC_ROOMS } from '../../stranger-core/protocol.js';
import { whoFrom, extraTerms, type Env, type Who } from './env';

type Kind = 'p' | 'r' | 'g';
interface Line { from: string; nick?: string; emoji?: string; hue?: number; text?: string; sticker?: string; at: number; id?: string; re?: string; th?: string; team?: string }
interface SockState { bucket: any; recent: any[]; mutedUntil?: number; firstSeen?: number; strikes?: number; lastSent: number; lastTyping: number }
interface Member { device: string; pub: string; friend: string; iph: string; nick: string; emoji: string; hue: number; joined: number }
interface Group { id: string; title: string; avatar: string; color: number; owner: string; created: number; code: string; lastActivity: number; warned: boolean; membersCanInvite: boolean }
interface Pending { friend: string; by: string; byPub: string; byIph: string; byNick: string; exp: number }

const card = (m: Member | Who) => ({ pub: m.pub, nick: m.nick, emoji: m.emoji, hue: m.hue });

export class ChatRoomDO extends DurableObject<Env> {
  name = '';
  kind: Kind = 'r';
  history: Line[] = [];                       // memory only
  state = new Map<WebSocket, SockState>();    // rate limits per socket (memory only; reset after hibernation)
  typing = new Map<string, { nick: string; until: number }>();
  msgCount = 0;
  lastReport = 0;
  dirty = false;
  eng: Engage | null = null;                  // public group chats: Hot Topic, threads, Top today, polls, badges
  engDirty = false;                           // Top today / badges changed → sent with the next room_state

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    ctx.blockConcurrencyWhile(async () => {
      this.name = (await ctx.storage.get<string>('name')) || '';
      this.kind = (this.name.charAt(0) as Kind) || 'r';
    });
  }
  async setName(name: string) {
    if (this.name || !name) return;
    this.name = name; this.kind = name.charAt(0) as Kind;
    await this.ctx.storage.put('name', name);
  }
  /** The engagement state of a public group chat (votes / results / poll limits survive a restart). */
  async engage() {
    if (this.kind !== 'r') return null;
    if (!this.eng) {
      const room = this.name.slice(2).split('#')[0];
      this.eng = new Engage(Math.max(0, TOPIC_ROOMS.indexOf(room))).restore(await this.ctx.storage.get('engage'));
    }
    return this.eng;
  }
  saveEngage() { if (this.eng) this.ctx.waitUntil(this.ctx.storage.put('engage', this.eng.toJSON())); }
  keptIds() { return new Set(this.history.map((l) => l.id).filter(Boolean) as string[]); }
  findLine(id: string) {
    const top = this.history.find((l) => l.id === id);
    if (top || !this.eng) return top;
    for (const t of this.eng.threads.values()) { const l = t.find((x: Line) => x.id === id); if (l) return l; }
    return undefined;
  }
  mod() { return this.env.MODERATION.get(this.env.MODERATION.idFromName('global')); }
  guard() { return this.env.GUARD.get(this.env.GUARD.idFromName('global')); }

  // ── set-up calls (RPC) ──
  async initPrivate(chat: string, members: Who[], common: string[]) {
    await this.setName('p:' + chat);
    await this.ctx.storage.put('members', members.map((m) => ({ device: m.device, pub: m.pub, friend: m.friend, nick: m.nick, emoji: m.emoji, hue: m.hue, iph: m.iph })));
    await this.ctx.storage.put('common', common);
    await this.ctx.storage.setAlarm(Date.now() + 20000);   // a stranger who never arrives → "Stranger left"
  }
  /** A new private group owned by `owner` (who is its first member). */
  async initGroup(id: string, owner: Who, title: string, avatar: string, color: number) {
    await this.setName('g:' + id);
    if (await this.ctx.storage.get('group')) return { ok: false };
    const now = Date.now();
    const g: Group = { id, title: title || 'Group chat', avatar: validAvatar(avatar) ? avatar : 'smile', color: validColor(color) ? color : 0, owner: owner.device, created: now, code: randomId(8), lastActivity: now, warned: false, membersCanInvite: false };
    await this.ctx.storage.put({ group: g, members: [this.member(owner, now)], kicked: [], invites: {} });
    await this.ctx.storage.setAlarm(now + LIMITS.groupWarnMs);
    return { ok: true, code: g.code };
  }
  member(w: Who, joined = Date.now()): Member { return { device: w.device, pub: w.pub, friend: w.friend, iph: w.iph, nick: w.nick, emoji: w.emoji, hue: w.hue, joined }; }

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

  // ── private groups: storage helpers ──
  async g() { return (await this.ctx.storage.get<Group>('group')) || null; }
  async members() { return (await this.ctx.storage.get<Member[]>('members')) || []; }
  async groupInfo(g: Group, members: Member[], forDevice?: string) {
    const owner = members.find((m) => m.device === g.owner);
    const me = members.find((m) => m.device === forDevice);
    const canInvite = !!me && (g.owner === forDevice || g.membersCanInvite);
    return { id: g.id, title: g.title, avatar: g.avatar, color: g.color, ownerMask: owner?.nick || '', ownerPub: owner?.pub || '', membersCanInvite: g.membersCanInvite,
      members: members.map((m) => ({ ...card(m), owner: m.device === g.owner })), count: members.length, max: LIMITS.groupMax,
      code: canInvite ? g.code : undefined, deleteAt: g.warned ? g.lastActivity + LIMITS.groupIdleMs : undefined };
  }
  async broadcastInfo() {
    const g = await this.g(); if (!g) return;
    const members = await this.members();
    for (const o of this.sockets()) { const a = this.att(o); o.send(frame('group_info', await this.groupInfo(g, members, a.device))); }
  }
  /** Delete the private group now: everyone is told, nothing is kept. */
  async deleteGroup(reason: string) {
    for (const o of this.sockets()) { try { o.send(frame('group_closed', { reason })); o.close(1000, 'closed'); } catch (_) {} }
    this.history = [];
    await this.ctx.storage.deleteAll();
    this.reportCount(true);
  }
  async removeMember(device: string, why: 'left' | 'kicked') {
    const g = await this.g(); if (!g) return;
    const members = (await this.members()).filter((m) => m.device !== device);
    if (!members.length) return this.deleteGroup('empty');   // the last member left
    if (g.owner === device) {   // the owner left: the longest-standing member owns it now
      const next = [...members].sort((a, b) => a.joined - b.joined)[0];
      g.owner = next.device;
      await this.ctx.storage.put('group', g);
      for (const o of this.sockets()) { const a = this.att(o); if (a.device === next.device) o.serializeAttachment({ ...a, owner: true }); }
    }
    await this.ctx.storage.put('members', members);
    this.broadcast(frame('notice', { code: why === 'kicked' ? 'member_kicked' : 'member_left' }));
    await this.broadcastInfo();
  }

  /** Make an invite (consent-based: they must accept). → { ok, invite } | { ok: false, error } */
  async invite(by: Who, to: { friend?: string; mask?: string }) {
    if (this.kind !== 'g') return { ok: false, error: 'no_group' };
    const g = await this.g(); if (!g) return { ok: false, error: 'no_group' };
    const members = await this.members();
    const me = members.find((m) => m.device === by.device);
    if (!me || !(g.owner === by.device || g.membersCanInvite)) return { ok: false, error: 'not_allowed' };
    if (members.length >= LIMITS.groupMax) return { ok: false, error: 'group_full' };
    let friend = to.friend || '';
    if (to.mask) {
      const id = parseMaskId(to.mask);
      const device = id ? await this.mod().resolveMask(id.name, id.num) : null;
      if (!device) return { ok: false, error: 'mask_not_found' };
      friend = await friendKey(this.env.HMAC_SECRET, device);
    }
    if (!/^[0-9a-f]{24}$/.test(friend)) return { ok: false, error: 'bad_target' };
    if (friend === me.friend) return { ok: false, error: 'mask_is_you' };
    if (members.some((m) => m.friend === friend)) return { ok: false, error: 'already_member' };
    if (((await this.ctx.storage.get<string[]>('kicked')) || []).includes(friend)) return { ok: false, error: 'not_allowed' };
    if (!(await this.mod().inviteHit(by.device))) return { ok: false, error: 'invite_limit' };   // 10 invites / hour per Mask
    const now = Date.now(), id = randomId(8);
    const invites = (await this.ctx.storage.get<Record<string, Pending>>('invites')) || {};
    for (const [k, v] of Object.entries(invites)) if (v.exp < now) delete invites[k];
    invites[id] = { friend, by: by.device, byPub: by.pub, byIph: by.iph, byNick: by.nick, exp: now + LIMITS.groupInviteMs };
    await this.ctx.storage.put('invites', invites);
    const inv = { id, group: g.id, title: g.title, avatar: g.avatar, color: g.color, count: members.length, from: card(me), at: now, exp: now + LIMITS.groupInviteMs };
    const res = await this.env.FRIEND.get(this.env.FRIEND.idFromName(friend)).groupInvite(inv);   // online → shown now, else next visit
    if (res === 'refused') { delete invites[id]; await this.ctx.storage.put('invites', invites); }
    return { ok: true, invite: res === 'refused' ? null : inv };   // the inviter isn't told whether it was refused
  }
  /** The invited person answers: join (becomes a member) or "No thanks" (optionally reporting the invite). */
  async respond(who: Who, inviteId: string, join: boolean, report?: string) {
    const g = await this.g(); if (!g) return { ok: false, error: 'no_group' };
    const invites = (await this.ctx.storage.get<Record<string, Pending>>('invites')) || {};
    const p = invites[inviteId];
    if (!p || p.friend !== who.friend || p.exp < Date.now()) return { ok: false, error: 'invite_expired' };
    delete invites[inviteId];
    await this.ctx.storage.put('invites', invites);
    if (report) {
      await this.mod().report({ reporter: who.device, reporterIph: who.iph, target: p.by, targetPub: p.byPub, targetIph: p.byIph, targetMask: p.byNick,
        context: 'group invite', reason: report, transcript: [{ from: 'reported', text: `[invite to the group "${g.title}"]`, at: Date.now() }] });
    }
    if (!join) return { ok: true, joined: false };
    const members = await this.members();
    if (!members.some((m) => m.device === who.device)) {
      if (members.length >= LIMITS.groupMax) return { ok: false, error: 'group_full' };
      members.push(this.member(who));
      await this.ctx.storage.put('members', members);
      await this.broadcastInfo();
    }
    return { ok: true, joined: true, group: g.id, title: g.title, avatar: g.avatar, color: g.color };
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
    const refuse = (code: string, extra = {}) => { this.ctx.acceptWebSocket(ws); ws.send(frame('error', { code, ...extra })); ws.close(4000, code); return new Response(null, { status: 101, webSocket: pair[0] }); };
    const others = this.sockets();
    let owner = false;

    if (this.kind === 'p') {
      const members = ((await this.ctx.storage.get<any[]>('members')) || []);
      if (!members.some((m) => m.device === who.device)) return refuse('not_member');
      if (await this.ctx.storage.get('ended')) return refuse('chat_ended');
      for (const o of others) if (this.att(o).device === who.device) o.close(4001, 'replaced');   // same device reconnecting
    } else if (this.kind === 'g') {
      const g = await this.g();
      if (!g) return refuse('no_group');
      const members = await this.members();
      let me = members.find((m) => m.device === who.device);
      if (!me) {   // not a member yet: only with the group's current invite link
        const code = u.searchParams.get('code') || '';
        if (!code || code !== g.code) return refuse('not_member');
        if (((await this.ctx.storage.get<string[]>('kicked')) || []).includes(who.friend)) return refuse('kicked');
        if (members.length >= LIMITS.groupMax) return refuse('group_full');
        me = this.member(who); members.push(me);
        await this.ctx.storage.put('members', members);
        this.ctx.waitUntil(this.broadcastInfo());
      } else if (me.nick !== who.nick || me.emoji !== who.emoji || me.hue !== who.hue) {   // a renamed Mask
        Object.assign(me, { nick: who.nick, emoji: who.emoji, hue: who.hue });
        await this.ctx.storage.put('members', members);
      }
      owner = g.owner === who.device;
    } else if (others.length >= LIMITS.roomShardMax + 50) return refuse('room_full');

    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment({ ...who, owner, joined: Date.now() });

    if (this.kind === 'p') {
      const members = (await this.ctx.storage.get<any[]>('members')) || [];
      const peer = members.find((m) => m.device !== who.device);
      const peerHere = others.some((o) => this.att(o).device === peer?.device);
      ws.send(frame('chat_ready', { peerHere, common: (await this.ctx.storage.get('common')) || [] }));
      for (const o of others) o.send(frame('peer_here'));
      if (peerHere) await this.ctx.storage.deleteAlarm();
    } else if (this.kind === 'g') {
      const g = (await this.g())!, members = await this.members();
      ws.send(frame('joined', { kind: 'group', room: g.title, label: g.title, shard: 1, owner, you: card(who), history: this.history.slice(-LIMITS.historyMax),
        count: others.length + 1, slowModeMs: LIMITS.groupSlowModeMs, group: await this.groupInfo(g, members, who.device) }));
      this.markDirty();
    } else {
      const shard = Number(this.name.split('#')[1]) || 1;
      const room = this.name.slice(2).split('#')[0];
      const e = (await this.engage())!, now = Date.now();
      ws.send(frame('joined', { kind: 'room', room, label: roomLabel(room, shard), shard, owner: false, you: card(who), history: this.history.slice(-LIMITS.historyMax),
        count: others.length + 1, slowModeMs: e.slowMs(now),
        engage: { hot: e.hot(now, who.pub), top: e.top(now), badges: e.badges(now), polls: e.pollsOut(who.pub, now), threads: e.threadsOut() } }));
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
      case 'skip': case 'leave': return this.onLeave(ws, me);
      case 'report': return this.onReport(ws, me, m);
      case 'block': if (this.kind === 'p') return this.onLeave(ws, me); return;
      case 'friend_add': return this.onFriendAdd(ws, me);
      case 'kick': return this.onKick(ws, me, m.target);
      case 'close_group': return this.onCloseGroup(ws, me);
      case 'leave_group': if (this.kind === 'g') { await this.removeMember(me.device, 'left'); try { ws.close(1000, 'left'); } catch (_) {} } return;
      case 'group_settings': return this.onGroupSettings(ws, me, m);
      case 'group_invite': return this.onGroupInvite(ws, me, m);
      case 'invite_link': case 'reset_link': return this.onInviteLink(ws, me, m.t === 'reset_link');
      case 'vote': return this.onVote(ws, me, m);
      case 'poll': return this.onPoll(ws, me, m);
      case 'poll_vote': return this.onPollVote(ws, me, m);
    }
  }

  async onMsg(ws: WebSocket, me: Who & { owner?: boolean }, m: any) {
    const s = this.st(ws), now = Date.now();
    if (this.kind === 'p' && !this.sockets().some((o) => o !== ws)) return ws.send(frame('blocked', { id: m.id, reason: 'peer_gone' }));
    if (this.kind === 'g' && now - s.lastSent < LIMITS.groupSlowModeMs) return ws.send(frame('blocked', { id: m.id, reason: 'slow_mode', waitMs: LIMITS.groupSlowModeMs - (now - s.lastSent) }));
    const e = await this.engage();
    if (e) {   // public group chats: a 10-min mute after 3 blocked messages; 10 s slow mode while the group is heated
      const mu = e.mutedUntil(me.device, now);
      if (mu) return ws.send(frame('blocked', { id: m.id, reason: 'muted', waitMs: mu - now }));
      const slow = e.slowMs(now);
      if (slow && now - s.lastSent < slow) return ws.send(frame('blocked', { id: m.id, reason: 'slow_mode', waitMs: slow - (now - s.lastSent) }));
    }
    const limited = allowMessage(s, now);
    if (limited) return ws.send(frame('blocked', { id: m.id, reason: limited }));
    if (m.text !== undefined) {
      const bad = checkMessage(m.text, { recent: s.recent, now, extraTerms: extraTerms(this.env) });
      if (bad) { if (e && e.flag(me.device, now)) ws.send(frame('notice', { code: 'muted_10min' })); return ws.send(frame('blocked', { id: m.id, reason: bad })); }
      remember(s.recent, m.text, now);
    }
    const body: any = m.sticker ? { sticker: m.sticker } : { text: m.text };
    if (m.re) body.re = m.re;   // a reply: only the quoted message's id travels
    if (e) { const team = e.team(me.pub, now); if (team) body.team = team; }   // Hot Topic team badge
    const line: Line = { from: me.pub, nick: me.nick, emoji: me.emoji, hue: me.hue, ...body, at: now, id: m.id };
    if (m.th && this.kind !== 'p') {   // a reply in a thread (kept while its parent message is kept)
      const n = e ? e.addThread(m.th, { ...line, th: m.th }, this.keptIds()) : null;
      if (n === null) return ws.send(frame('blocked', { id: m.id, reason: 'thread_gone' }));
      s.lastSent = now;
      ws.send(frame('sent', { id: m.id, at: now }));
      this.toOthers(ws, frame('msg', { id: m.id, ...body, th: m.th, replies: n, at: now, from: me.pub, nick: me.nick, emoji: me.emoji, hue: me.hue }));
      ws.send(frame('thread_count', { id: m.th, replies: n }));
      this.engDirty = true; this.markDirty();
      return;
    }
    s.lastSent = now;
    this.history.push(line);
    if (this.history.length > (this.kind === 'p' ? LIMITS.reportTranscriptMax : LIMITS.historyMax)) this.history.shift();
    if (e) e.prune(this.keptIds());
    if (this.typing.delete(me.pub)) this.markDirty();
    ws.send(frame('sent', { id: m.id, at: now, team: body.team }));
    const out = this.kind === 'p' ? frame('msg', { id: m.id, ...body, at: now }) : frame('msg', { id: m.id, ...body, at: now, from: me.pub, nick: me.nick, emoji: me.emoji, hue: me.hue });
    this.toOthers(ws, out);
    if (this.kind === 'g') await this.touch(now);
  }
  /** Any message keeps a private group alive (the 25 / 30-day clock restarts). Written at most once a minute. */
  async touch(now: number) {
    const g = await this.g(); if (!g) return;
    if (!g.warned && now - g.lastActivity < 60000) return;
    g.lastActivity = now; g.warned = false;
    await this.ctx.storage.put('group', g);
  }

  /** An emoji reaction on a message (fixed set; rate-limited like messages, never stored) */
  onReact(ws: WebSocket, me: Who, m: any) {
    const s = this.st(ws);
    if (!s.bucket.take(0.5)) return ws.send(frame('blocked', { id: m.id, reason: 'slow_down' }));
    const out = this.kind === 'p' ? frame('react', { id: m.id, emoji: m.emoji }) : frame('react', { id: m.id, emoji: m.emoji, from: me.pub, nick: me.nick });
    this.toOthers(ws, out);
    if (this.kind === 'r' && this.eng) { const line = this.findLine(m.id); if (line && line.from !== me.pub) { this.eng.react(line, m.emoji, Date.now()); this.engDirty = true; this.markDirty(); } }
  }

  // ── public group chats: Hot Topic votes and polls ──
  async onVote(ws: WebSocket, me: Who, m: any) {
    const e = await this.engage(); if (!e) return;
    const now = Date.now(), r = e.vote(me.pub, m.topic, m.side, now);
    if (!r.ok) return ws.send(frame('error', { code: r.error }));
    this.saveEngage();
    ws.send(frame('hot', e.hot(now, me.pub)));
    this.toOthers(ws, frame('hot', { ...e.hot(now), mine: undefined }));
  }
  async onPoll(ws: WebSocket, me: Who, m: any) {
    const e = await this.engage(); if (!e) return ws.send(frame('error', { code: 'not_allowed' }));
    const c = cleanPoll(m.q, m.options);
    if (!c) return ws.send(frame('error', { code: 'bad_poll' }));
    for (const t of [c.q, ...c.options]) { const bad = checkMessage(t, { extraTerms: extraTerms(this.env) }); if (bad) return ws.send(frame('blocked', { id: 'poll', reason: bad })); }
    const now = Date.now(), r = e.poll(card(me), me.device, c.q, c.options, now, randomId(6));
    if (!r.ok) return ws.send(frame('error', { code: r.error }));
    this.saveEngage();
    this.broadcast(frame('poll', r.poll));
  }
  async onPollVote(ws: WebSocket, me: Who, m: any) {
    const e = await this.engage(); if (!e) return;
    const r = e.pollVote(m.poll, me.pub, m.option, Date.now());
    if (!r.ok) return ws.send(frame('error', { code: r.error }));
    this.broadcast(frame('poll', r.poll));
    ws.send(frame('poll_mine', { id: m.poll, option: m.option }));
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

  async onLeave(ws: WebSocket, me: Who) {
    if (this.kind === 'p') {
      await this.markEnded();
      this.toOthers(ws, frame('peer_left'));
    }
    ws.close(1000, 'left');
    this.markDirty();
    this.reportCount(true);
  }

  async onReport(ws: WebSocket, me: Who, m: any) {
    let target: (Who & { device: string }) | undefined;
    if (this.kind === 'p') {
      const members = (await this.ctx.storage.get<any[]>('members')) || [];
      target = members.find((x) => x.device !== me.device);
    } else {
      const sock = this.sockets().find((o) => this.att(o).pub === m.target);
      target = sock ? this.att(sock) : this.kind === 'g' ? (await this.members()).find((x) => x.pub === m.target) as any : undefined;
    }
    if (!target) return ws.send(frame('error', { code: 'report_target_gone' }));
    // only this chat's lines: for a 1-to-1 chat both sides, for a group chat the last 50 messages
    const transcript = this.history.map((l) => ({ from: l.from === target!.pub ? 'reported' : l.from === me.pub ? 'reporter' : (l.nick || 'member'), text: l.text ?? `[sticker: ${l.sticker}]`, at: l.at }));
    const res = await this.mod().report({ reporter: me.device, reporterIph: me.iph, target: target.device, targetPub: target.pub, targetIph: target.iph || '',
      targetMask: target.nick, context: this.kind === 'p' ? '1-to-1 chat' : this.kind === 'g' ? 'private group chat' : 'group chat: ' + this.name.slice(2), reason: m.reason, transcript });
    ws.send(frame('reported', { saved: res.saved }));
    this.ctx.waitUntil(this.guard().count('report'));
    const e = await this.engage();
    if (e && e.heat(Date.now())) this.broadcast(frame('notice', { code: 'heated', slowMs: e.slowMs(Date.now()) }));   // many reports → 10 s slow mode
    if (res.suspended) for (const o of this.sockets()) if (this.att(o).device === target.device) { o.send(frame('suspended')); o.close(4003, 'suspended'); }
    if (this.kind === 'p') await this.onLeave(ws, me);
  }

  async onFriendAdd(ws: WebSocket, me: Who) {
    if (this.kind !== 'p') return;
    const members = (await this.ctx.storage.get<any[]>('members')) || [];
    const peer = members.find((x) => x.device !== me.device);
    if (!peer) return;
    await this.ctx.storage.put('friend:' + me.pub, true);
    if (await this.ctx.storage.get('friend:' + peer.pub)) {   // both said yes → friends; now each sees the other's Mask ID
      const F = this.env.FRIEND;
      await F.get(F.idFromName(me.friend)).addFriend({ friend: peer.friend, nick: peer.nick, emoji: peer.emoji, hue: peer.hue });
      await F.get(F.idFromName(peer.friend)).addFriend({ friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue });
      for (const o of this.sockets()) {
        const a = this.att(o), other = a.device === me.device ? peer : me;
        o.send(frame('friend_added', { friend: other.friend, nick: other.nick, emoji: other.emoji, hue: other.hue }));
      }
      this.ctx.waitUntil(this.guard().count('friend'));
    } else {
      ws.send(frame('friend_pending'));
      this.toOthers(ws, frame('friend_asked'));
    }
  }

  async onKick(ws: WebSocket, me: Who & { owner?: boolean }, target: string) {
    if (this.kind !== 'g' || !target || target === me.pub) return ws.send(frame('error', { code: 'not_allowed' }));
    const g = await this.g();
    if (!g || g.owner !== me.device) return ws.send(frame('error', { code: 'not_allowed' }));
    const victim = (await this.members()).find((m) => m.pub === target);
    const kicked = ((await this.ctx.storage.get<string[]>('kicked')) || []);
    if (victim && !kicked.includes(victim.friend)) { kicked.push(victim.friend); await this.ctx.storage.put('kicked', kicked.slice(-200)); }
    for (const o of this.sockets()) if (this.att(o).pub === target) { o.send(frame('kicked')); o.close(4004, 'kicked'); }
    if (victim) await this.removeMember(victim.device, 'kicked');
    this.markDirty();
  }

  async onCloseGroup(ws: WebSocket, me: Who) {
    if (this.kind !== 'g') return ws.send(frame('error', { code: 'not_allowed' }));
    const g = await this.g();
    if (!g || g.owner !== me.device) return ws.send(frame('error', { code: 'not_allowed' }));
    await this.deleteGroup('deleted');
  }

  async onGroupSettings(ws: WebSocket, me: Who, m: any) {
    if (this.kind !== 'g') return;
    const g = await this.g();
    if (!g || g.owner !== me.device) return ws.send(frame('error', { code: 'not_allowed' }));
    if (m.name !== undefined) { const t = cleanNick(m.name); if (t && !abuseReason(t, extraTerms(this.env))) g.title = t; else return ws.send(frame('error', { code: 'bad_name' })); }
    if (m.avatar !== undefined && validAvatar(m.avatar)) g.avatar = m.avatar;
    if (m.color !== undefined && validColor(m.color)) g.color = m.color;
    if (m.membersCanInvite !== undefined) g.membersCanInvite = !!m.membersCanInvite;
    await this.ctx.storage.put('group', g);
    await this.broadcastInfo();
  }

  async onGroupInvite(ws: WebSocket, me: Who, m: any) {
    if (this.kind === 'p') {   // from a 1-to-1 chat: invite the stranger to one of my groups (they see a card and decide)
      if (!m.group || !/^[a-z0-9]{8,32}$/.test(m.group)) return ws.send(frame('error', { code: 'no_group' }));
      const members = (await this.ctx.storage.get<any[]>('members')) || [];
      const peer = members.find((x) => x.device !== me.device);
      if (!peer) return;
      const r: any = await this.env.CHATROOM.get(this.env.CHATROOM.idFromName('g:' + m.group)).invite(me, { friend: peer.friend });
      if (!r.ok) return ws.send(frame('error', { code: r.error }));
      if (r.invite) this.toOthers(ws, frame('group_invite', r.invite));
      return ws.send(frame('invite_sent', {}));
    }
    if (this.kind !== 'g') return;
    if (!m.mask && !m.to) return ws.send(frame('error', { code: 'bad_target' }));
    const r: any = await this.invite(me, { mask: m.mask, friend: m.to });
    ws.send(r.ok ? frame('invite_sent', {}) : frame('error', { code: r.error }));
  }

  async onInviteLink(ws: WebSocket, me: Who, reset: boolean) {
    if (this.kind !== 'g') return;
    const g = await this.g(); if (!g) return;
    const isOwner = g.owner === me.device;
    if (reset ? !isOwner : !(isOwner || g.membersCanInvite)) return ws.send(frame('error', { code: 'not_allowed' }));
    if (reset) { g.code = randomId(8); await this.ctx.storage.put('group', g); }
    ws.send(frame('invite_link', { group: g.id, code: g.code }));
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
        await this.markEnded();
        for (const o of socks) o.send(frame('peer_left'));
      }
      return;
    }
    const now = Date.now();
    if (this.dirty) {
      this.dirty = false;
      for (const [k, v] of this.typing) if (v.until < now) this.typing.delete(k);
      const names = [...this.typing.values()].map((v) => v.nick).slice(0, 3);
      const extra: any = {};
      if (this.eng) { extra.slowMs = this.eng.slowMs(now); if (this.engDirty) { this.engDirty = false; extra.top = this.eng.top(now); extra.badges = this.eng.badges(now); } }
      this.broadcast(frame('room_state', { count: this.sockets().length, typing: names, typingMore: Math.max(0, this.typing.size - 3), ...extra }));
      if (this.typing.size) return this.markDirty();
      if (!this.sockets().length) { this.history = []; this.eng?.prune(new Set()); }
    }
    if (this.kind === 'g') await this.lifetime(now);
  }
  /** The private group's lifetime: warn at 25 days without messages, delete at 30; then wait for the next deadline. */
  async lifetime(now = Date.now()) {
    const g = await this.g(); if (!g) return;
    const warnAt = g.lastActivity + LIMITS.groupWarnMs, delAt = g.lastActivity + LIMITS.groupIdleMs;
    if (now >= delAt) return this.deleteGroup('inactive');
    if (now >= warnAt && !g.warned) {
      g.warned = true; await this.ctx.storage.put('group', g);
      this.broadcast(frame('notice', { code: 'group_expiring', deleteAt: delAt }));
    }
    await this.ctx.storage.setAlarm(g.warned ? delAt : warnAt);
  }

  async webSocketClose(ws: WebSocket) { this.closed(ws); }
  async webSocketError(ws: WebSocket) { this.closed(ws); }
  async closed(ws: WebSocket) {
    this.state.delete(ws);
    const a = this.att(ws);
    if (a && this.typing.delete(a.pub)) this.markDirty();
    if (this.kind === 'p' && !(await this.ctx.storage.get('ended'))) {   // a dropped socket (no "leave"): tell the other side
      const others = this.sockets().filter((o) => o !== ws);
      if (others.length) { await this.markEnded(); for (const o of others) o.send(frame('peer_left')); }
    }
    if (this.kind !== 'p') this.markDirty();
    if (!this.sockets().filter((o) => o !== ws).length) { this.history = []; this.eng?.prune(new Set()); this.flushUsage(); }
    this.reportCount(true);
  }

  // incoming WebSocket messages count as 1/20 request each — reported to GuardDO every 100
  countMsg() { if (++this.msgCount >= 100) this.flushUsage(); }
  flushUsage() {
    const n = this.msgCount; this.msgCount = 0;
    if (n > 0) this.ctx.waitUntil(this.guard().addUsage(n / 20).catch(() => {}));
  }
  reportCount(force = false) {
    const now = Date.now();
    if (!force && now - this.lastReport < 10000) return;
    this.lastReport = now;
    const n = this.sockets().length;
    if (this.name) this.ctx.waitUntil(this.guard().report(this.name, n).catch(() => {}));
  }
}
