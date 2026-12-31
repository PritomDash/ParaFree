// FriendDO — one per friend address (friendKey). Holds the friend list, pending friend requests, invite codes, the
// online-status setting and one push subscription. It RELAYS friend messages and never stores them: a message goes to
// the friend's open tabs, or — if none is open — becomes an empty push ("New message"). Chats live only on devices.
import { DurableObject } from 'cloudflare:workers';
import { frame, PING, PONG, parseClient } from '../../stranger-core/protocol.js';
import { checkMessage, remember } from '../../stranger-core/filters.js';
import { Bucket, NEW_DEVICE_MS } from '../../stranger-core/limits.js';
import { randomId, friendKey, chatToken, pairGameId } from '../../stranger-core/identity.js';
import { GAMES } from '../../stranger-core/games.js';
import { parseMaskId } from '../../stranger-core/masks.js';
import { pushEmpty, pushKind, pushData } from './push';
import { CALL, callPerm, setMine, setTheirs, dropPerm, bothAllow, inQuiet, attemptOk, askOk, okCallId, cleanSignal, cleanQuiet, callState, END_REASONS } from '../../stranger-core/calls.js';
import { KNOCK, okKnockId } from '../../stranger-core/knock.js';
import { AMSG, okMsgId, okSealed, okPub, addInboxKey } from '../../stranger-core/amsg.js';
import { LC, lcAlias, pushFor, GM_NUDGE, linkSetting } from '../../stranger-core/linkchat.js';
import { GROUP, inQuietHours } from '../../stranger-core/groups.js';
import { NICK, mergeNicks } from '../../stranger-core/account.js';
import { whoFrom, extraTerms, type Env, type Who } from './env';

export interface FriendCard { friend: string; nick: string; emoji: string; hue: number }

export class FriendDO extends DurableObject<Env> {
  sql: SqlStorage;
  me = '';
  buckets = new Map<WebSocket, { msg: Bucket; req: Bucket; recent: any[] }>();
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS friends (friend TEXT PRIMARY KEY, nick TEXT, emoji TEXT, hue INTEGER, since INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS requests (sender TEXT PRIMARY KEY, nick TEXT, emoji TEXT, hue INTEGER, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS invites (code TEXT PRIMARY KEY, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS notices (id TEXT PRIMARY KEY, data TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS amsg (id TEXT PRIMARY KEY, at INTEGER NOT NULL, text TEXT NOT NULL, theme INTEGER NOT NULL, sender TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, selfharm INTEGER NOT NULL DEFAULT 0, sender_dev TEXT NOT NULL DEFAULT '', sender_iph TEXT NOT NULL DEFAULT '');
      CREATE TABLE IF NOT EXISTS amsg_block (sender TEXT PRIMARY KEY, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS amsg_log (to_link TEXT NOT NULL, at INTEGER NOT NULL);`);
    try { this.sql.exec("ALTER TABLE amsg ADD COLUMN e TEXT NOT NULL DEFAULT ''"); } catch (_) {}   // 💌 end-to-end encrypted (Jan 2027): the sealed message; text is then ''
    // saved anonymous-link chats (LinkChatDO): my list entries — no message content, only who (Mask / alias), when, unread
    this.sql.exec(`CREATE TABLE IF NOT EXISTS lconv (id TEXT PRIMARY KEY, role TEXT NOT NULL, peer TEXT NOT NULL, src TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, last INTEGER NOT NULL, unread INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS lc_block (pub TEXT PRIMARY KEY, at INTEGER NOT NULL);`);
  }
  kv(k: string) { return (this.sql.exec('SELECT v FROM kv WHERE k = ?', k).toArray()[0]?.v as string) ?? null; }
  setKv(k: string, v: string | null) { if (v === null) this.sql.exec('DELETE FROM kv WHERE k = ?', k); else this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, v); }
  isFriend(f: string) { return this.sql.exec('SELECT 1 FROM friends WHERE friend = ?', f).toArray().length > 0; }
  sockets() { return this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN); }
  card(): FriendCard { const c = JSON.parse(this.kv('card') || '{}'); return { friend: this.kv('me') || '', nick: c.nick || '', emoji: c.emoji || '', hue: c.hue || 0, idk: this.kv('idk') || '' } as any; }
  other(f: string) { return this.env.FRIEND.get(this.env.FRIEND.idFromName(f)); }
  /** a friend's Mask name as I know it (for "New message from …" pushes) */
  nickOf(f: string) { return (this.sql.exec('SELECT nick FROM friends WHERE friend = ?', f).toArray()[0]?.nick as string) || ''; }
  /** a push that says what happened and from whom (no message text) — only when no tab is open */
  // one subscription per app (rep): the Stranger app and guessme.parafree.app on the same phone are two — both are told
  subs(): Record<string, any> { const m = JSON.parse(this.kv('pushes') || '{}'); const old = this.kv('push'); if (old && !m.legacy) m.legacy = JSON.parse(old); return m; }
  async pushTo(data: { k: string; n?: string; f?: string; c?: string; s?: string }, ttl = 3600, urgency = 'normal') {
    const m = this.subs(), keys = Object.keys(m).filter((k) => pushFor(k, data.k));
    if (!keys.length) return 'offline';
    const res = await Promise.all(keys.map((k) => pushData(m[k], this.env, data, ttl, urgency).catch(() => 'error')));
    let changed = false;
    res.forEach((r, i) => { if (r === 'gone') { delete m[keys[i]]; changed = true; } });
    if (changed) { this.setKv('pushes', JSON.stringify(m)); this.setKv('push', null); if (!Object.keys(m).length) this.setKv('push_gone', String(Date.now())); }   // 404/410: likely lost (site data cleared)
    return res.includes('sent') ? 'pushed' : 'offline';
  }
  get = (k: string) => this.kv(k);
  set = (k: string, v: string | null) => this.setKv(k, v);
  /** The ring waiting for this person (shown when a tab opens within the 30 s, e.g. from the "Incoming call" push). */
  activeRing() { const r = JSON.parse(this.kv('ring') || 'null'); return r && r.until > Date.now() && this.isFriend(r.from) ? { from: r.from, call: r.call } : null; }
  callFrame(friend: string) { return frame('call_perm', { friend, ...callPerm(this.get, friend) }); }
  b(ws: WebSocket) {
    let x = this.buckets.get(ws);
    if (!x) {
      const a = ws.deserializeAttachment() as Who;
      const isNew = a && Date.now() - a.firstSeen < NEW_DEVICE_MS;
      x = { msg: isNew ? new Bucket(3, 0.5) : new Bucket(8, 1), req: new Bucket(5, 5 / 3600), recent: [] };
      this.buckets.set(ws, x);
    }
    return x;
  }

  async fetch(req: Request) {
    const who = whoFrom(req);
    if (!who || req.headers.get('upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    this.setKv('me', who.friend);
    const card = JSON.stringify({ nick: who.nick, emoji: who.emoji, hue: who.hue }), before = this.kv('card');
    this.setKv('card', card);
    if (before && before !== card) {   // a new Mask name / avatar: friends' lists show it from now on
      const mine = { friend: who.friend, nick: who.nick, emoji: who.emoji, hue: who.hue };
      for (const r of this.sql.exec('SELECT friend FROM friends').toArray() as any[]) this.ctx.waitUntil(this.other(r.friend).updateCard(mine).catch(() => {}));
    }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment(who);
    this.touchSeen();
    if (Date.now() - Number(this.kv('gm_rep_at') || 0) > 86400000) this.ctx.waitUntil(this.gmReport());   // admin stats: once a day
    await this.refreshCards();
    const friends = this.sql.exec('SELECT friend, nick, emoji, hue, since FROM friends ORDER BY since').toArray();
    const requests = this.sql.exec('SELECT sender AS friend, nick, emoji, hue, at FROM requests WHERE at > ?', Date.now() - 7 * 86400000).toArray();
    // notices that waited while no tab was open (e.g. "action taken on your report") — handed over once, then deleted
    this.sql.exec('DELETE FROM notices WHERE at < ?', Date.now() - 30 * 86400000);
    const notices = this.sql.exec('SELECT data FROM notices ORDER BY at').toArray().map((r: any) => JSON.parse(r.data));
    this.sql.exec('DELETE FROM notices');
    pair[1].send(frame('friends', { you: { friend: who.friend, nick: who.nick, emoji: who.emoji, hue: who.hue }, friends, requests, notices, lconvs: this.lcList(), online: this.kv('visible') !== '0', invites: this.kv('invites') !== '0', link: this.linkOn(), linkOff: this.kv('link_off') ? 'toggle' : null, knocks: this.knocks(), amsgUnread: this.amsgUnread(),
      ...callState(this.get, friends.map((f: any) => f.friend)), ring: this.activeRing() }));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const p = parseClient(raw);
    if (!p.ok) return ws.send(frame('error', { code: p.code }));
    const m = p.msg, me = ws.deserializeAttachment() as Who, lim = this.b(ws);
    this.touchSeen();
    if (m.t === 'friend_msg') {
      if (m.hp) { try { ws.close(1000, 'bye'); } catch (_) {} return; }   // the honeypot (Part E)
      if (!this.isFriend(m.to)) return ws.send(frame('blocked', { id: m.id, reason: 'not_friend' }));
      if (!lim.msg.take()) return ws.send(frame('blocked', { id: m.id, reason: 'slow_down' }));
      // friend chats are end-to-end encrypted: the server only relays ciphertext (filters run on the sender's device)
      if (m.e === undefined && this.env.E2E_REQUIRED === '1') return ws.send(frame('blocked', { id: m.id, reason: 'encryption_required' }));
      const body: any = m.e !== undefined ? { e: m.e, n: m.n, s: m.s } : m.sticker ? { sticker: m.sticker } : { text: m.text };   // (plaintext only while E2E_REQUIRED is off: the old app)
      if (m.re) body.re = m.re;
      const status = await this.other(m.to).deliver({ from: me.friend, ...body, id: m.id, at: Date.now() });
      for (const o of this.sockets()) if (o !== ws) o.send(frame('friend_echo', { to: m.to, id: m.id, ...body, at: Date.now() }));   // your other tabs
      return ws.send(frame('friend_sent', { id: m.id, to: m.to, status }));
    }
    if (m.t === 'fgame') {   // 🎮 a game with a friend: the pass to our shared game room; starting one tells the friend
      if (!m.to || !this.isFriend(m.to) || !lim.msg.take(0.5)) return;
      const id = await pairGameId(me.friend, m.to);
      ws.send(frame('fgame_room', { to: m.to, id, token: await chatToken(this.env.HMAC_SECRET, 'f' + id, me.device) }));
      const g = typeof m.g === 'string' ? m.g : '';
      if (g && GAMES[g] && !GAMES[g].soon && GAMES[g].where.includes('p')) this.ctx.waitUntil(this.other(m.to).notice({ kind: 'fgame', from: me.friend, game: g }).catch(() => {}));
      return;
    }
    if (m.t === 'react') {
      if (!m.to || !this.isFriend(m.to) || !lim.msg.take(0.5)) return;
      await this.other(m.to).reaction({ from: me.friend, id: m.id, emoji: m.emoji, ...(m.off === true ? { off: true } : {}) });
      return;
    }
    if (m.t === 'read') { if (m.to && this.isFriend(m.to) && lim.msg.take(0.2)) await this.other(m.to).receipt({ from: me.friend, id: m.id }); return; }
    if (m.t === 'friend_req' && m.mask) {   // "Add by Mask ID"
      const id = parseMaskId(m.mask);
      if (!id) return ws.send(frame('error', { code: 'mask_not_found' }));
      if (!lim.req.take()) return ws.send(frame('error', { code: 'slow_down' }));
      const device = await this.env.MODERATION.get(this.env.MODERATION.idFromName('global')).resolveMask(id.name, id.num);
      if (!device) return ws.send(frame('error', { code: 'mask_not_found' }));
      const to = await friendKey(this.env.HMAC_SECRET, device);
      if (to === me.friend) return ws.send(frame('error', { code: 'mask_is_you' }));
      if (this.isFriend(to)) return ws.send(frame('error', { code: 'already_friends' }));
      if (!this.sentOk(to)) return ws.send(frame('error', { code: 'request_wait' }));
      this.markSent(to);
      await this.other(to).request({ friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue });
      return ws.send(frame('friend_req_sent', { mask: m.mask }));
    }
    if (m.t === 'friend_req') {
      if (!m.to || m.to === me.friend || this.isFriend(m.to)) return;
      if (!this.sentOk(m.to)) return ws.send(frame('error', { code: 'request_wait' }));
      if (!lim.req.take()) return ws.send(frame('error', { code: 'slow_down' }));
      this.markSent(m.to);
      await this.other(m.to).request({ friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue });
      return ws.send(frame('friend_req_sent', { to: m.to }));
    }
    if (m.t === 'friend_accept') {
      const r = this.sql.exec('SELECT sender, nick, emoji, hue FROM requests WHERE sender = ?', m.from).toArray()[0] as any;
      if (!r) return;
      this.sql.exec('DELETE FROM requests WHERE sender = ?', m.from);
      await this.addFriend({ friend: r.sender, nick: r.nick, emoji: r.emoji, hue: r.hue });
      await this.other(r.sender).addFriend({ friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue });
      return;
    }
    if (m.t === 'friend_decline') { this.sql.exec('DELETE FROM requests WHERE sender = ?', m.from); return; }
    if (m.t === 'unfriend' || m.t === 'block') {
      if (m.target) {
        this.sql.exec('DELETE FROM friends WHERE friend = ?', m.target); dropPerm(this.set, m.target);
        for (const o of this.sockets()) { o.send(frame('call_end', { from: m.target, call: '*', reason: 'off' })); o.send(this.callFrame(m.target)); }
        await this.other(m.target).dropFriend(me.friend);
      }
      return ws.send(frame('unfriended', { friend: m.target }));
    }
    if (m.t === 'presence') {
      if (this.kv('visible') === '0') return ws.send(frame('presence', { online: {}, last: {}, hidden: true }));   // hidden: you don't see others either
      const mine = m.friends.filter((f: string) => this.isFriend(f)).slice(0, 50);
      const st: any[] = await Promise.all(mine.map((f: string) => (this.other(f) as any).status().catch(() => ({ online: false, last: null }))));
      return ws.send(frame('presence', { online: Object.fromEntries(mine.map((f: string, i: number) => [f, !!st[i].online])), last: Object.fromEntries(mine.map((f: string, i: number) => [f, st[i].last || null])) }));
    }
    if (m.t === 'settings') {
      if (typeof m.online === 'boolean') this.setKv('visible', m.online ? '1' : '0');
      if (Array.isArray(m.gmute)) this.setKv('gmute', JSON.stringify(m.gmute));   // groups muted on this device: no group pushes
      if (typeof m.invites === 'boolean') this.setKv('invites', m.invites ? '1' : '0');   // "Allow group invites"
      if (typeof m.metReq === 'boolean') this.setKv('metReq', m.metReq ? '1' : '0');      // "Allow friend requests from people I met"
      const ls = linkSetting(m, this.linkOn());   // (a connect never switches a link off: stranger-core/linkchat.js)
      if (ls !== null) {   // "My anonymous link" on / off; off sends everyone waiting away
        m.link = ls; this.setKv('link', ls ? '1' : null); this.setKv('link_off', ls ? null : String(Date.now()));   // (a deliberate off is remembered: the other copies of the app follow it)
        if (m.link && !this.kv('link_made')) { this.setKv('link_made', '1'); this.ctx.waitUntil((this.env.GUARD.get(this.env.GUARD.idFromName('global')) as any).count('gm_link').catch(() => {})); }   // admin stats: a link made (once per person)
        if (!m.link) { this.setKv('knocks', null); this.ctx.waitUntil(this.door().closeKnocks().catch(() => {})); }
        this.ctx.waitUntil(this.gmReport());
      }
      if (typeof m.idk === 'string' && m.idk !== this.kv('idk')) {   // a new identity key (new device data): friends are told, their app warns
        const had = !!this.kv('idk'); this.setKv('idk', m.idk);
        if (had) { const mine = this.card(); for (const r of this.sql.exec('SELECT friend FROM friends').toArray() as any[]) this.ctx.waitUntil(this.other(r.friend).updateCard(mine).catch(() => {})); }
      }
      if ('quiet' in m) this.setKv('quiet', cleanQuiet(m.quiet) ? JSON.stringify(cleanQuiet(m.quiet)) : null);   // quiet hours
      if (typeof m.calls === 'boolean' && (this.kv('callsOn') !== '0') !== m.calls) {   // the master "Allow calls from friends"
        this.setKv('callsOn', m.calls ? '1' : '0');
        const rows = this.sql.exec('SELECT friend FROM friends').toArray() as any[];
        for (const r of rows) {
          const raw = JSON.parse(this.kv('call:' + r.friend) || '{}');
          if (!raw.mine) continue;
          this.ctx.waitUntil(this.other(r.friend).callPermFrom({ from: me.friend, on: m.calls }).catch(() => {}));
          for (const o of this.sockets()) { o.send(this.callFrame(r.friend)); if (!m.calls) o.send(frame('call_end', { from: r.friend, call: '*', reason: 'off' })); }
        }
      }
      return;
    }
    // ── friend voice calls: consent + signalling relay only (audio is peer-to-peer, DTLS-SRTP; never here) ──
    if (m.t === 'call_allow') {
      if (!this.isFriend(m.to)) return;
      setMine(this.get, this.set, m.to, m.on);
      const on = callPerm(this.get, m.to).mine;
      await this.other(m.to).callPermFrom({ from: me.friend, on });
      for (const o of this.sockets()) { o.send(this.callFrame(m.to)); if (!on) o.send(frame('call_end', { from: m.to, call: '*', reason: 'off' })); }
      return;
    }
    if (m.t === 'call_ask') {
      if (!this.isFriend(m.to)) return;
      if (!askOk(this.get, this.set, m.to)) return ws.send(frame('error', { code: 'call_ask_wait' }));
      await this.other(m.to).notice({ kind: 'call_ask', from: me.friend });
      return ws.send(frame('call_ask_sent', { to: m.to }));
    }
    if (m.t === 'call_ring') {
      if (!this.isFriend(m.to) || !okCallId(m.call)) return;
      if (!bothAllow(this.get, m.to)) return ws.send(frame('call_end', { from: m.to, call: m.call, reason: 'off' }));
      if (!attemptOk(this.get, this.set)) return;   // the invisible bot guard: ignored (the caller's ring just times out)
      const r = await this.other(m.to).callRing({ from: me.friend, call: m.call });
      if (r === 'off') return ws.send(frame('call_end', { from: m.to, call: m.call, reason: 'off' }));
      for (const o of this.sockets()) if (o !== ws) o.send(frame('call_busy_here', { to: m.to, call: m.call }));
      return ws.send(frame('call_ringing', { to: m.to, call: m.call, push: r === 'pushed' }));   // (quiet hours: looks the same — it just rings out)
    }
    if (m.t === 'keys') {   // friends' public identity keys (never private keys — those never leave a device)
      const mine = m.friends.filter((f: string) => this.isFriend(f)).slice(0, 50);
      const cards: any[] = await Promise.all(mine.map((f: string) => (this.other(f) as any).card().catch(() => null)));
      return ws.send(frame('keys', { keys: Object.fromEntries(mine.map((f: string, i: number) => [f, (cards[i] && cards[i].idk) || null])) }));
    }
    if (m.t === 'call_report') {
      if (!this.isFriend(m.to)) return;
      const reason = ['spam', 'harassment', 'sexual', 'hate', 'minor', 'scam', 'other'].includes(m.reason) ? m.reason : 'other';
      await (this.env.MODERATION.get(this.env.MODERATION.idFromName('global')) as any).callReport({ reporter: me.friend, target: m.to, reason });
      return ws.send(frame('call_reported', { to: m.to }));
    }
    if (m.t === 'call_answer' || m.t === 'call_signal' || m.t === 'call_end') {
      if (!this.isFriend(m.to) || !okCallId(m.call)) return;
      const data: any = { from: me.friend, call: m.call };
      if (m.t === 'call_answer') { data.accept = m.accept === true; this.setKv('ring', null); for (const o of this.sockets()) if (o !== ws) o.send(frame('call_end', { from: m.to, call: m.call, reason: 'elsewhere' })); }
      if (m.t === 'call_signal') { const sig = cleanSignal(m); if (!sig) return; Object.assign(data, sig); }
      if (m.t === 'call_end') { data.reason = END_REASONS.includes(m.reason) ? m.reason : 'hangup'; this.setKv('ring', null); }
      await this.other(m.to).callRelay(m.t, data);
      return;
    }
    if (m.t === 'knock_decline') {   // "not now" to a visitor of my anonymous link
      if (!okKnockId(m.id)) return;
      await this.door().declineKnock(m.id);
      this.knockGone(m.id);
      return;
    }
    if (m.t === 'group_respond') {
      if (typeof m.group !== 'string' || !/^[a-z0-9]{6,32}$/.test(m.group) || typeof m.id !== 'string') return;
      const r: any = await (this.env.CHATROOM.get(this.env.CHATROOM.idFromName('g:' + m.group)) as any).respond(me, m.id, m.join === true);
      return ws.send(frame('group_answer', { group: m.group, id: m.id, ...r }));
    }
    if (m.t === 'invite') {
      const code = randomId(8);
      this.sql.exec('INSERT INTO invites (code, at) VALUES (?, ?)', code, Date.now());
      this.sql.exec('DELETE FROM invites WHERE at < ?', Date.now() - 7 * 86400000);
      return ws.send(frame('invite', { friend: me.friend, code }));
    }
  }

  // ── RPC from other FriendDOs / rooms / the worker ──
  /** A message from a friend → open tabs, else an empty push. Never stored. */
  async deliver(m: { from: string; text?: string; sticker?: string; id?: string; at: number; re?: string }) {
    if (!this.isFriend(m.from)) return 'not_friend';
    const socks = this.sockets();
    if (socks.length) { for (const o of socks) o.send(frame('friend_msg', m)); return 'delivered'; }
    return this.pushTo({ k: 'msg', n: this.nickOf(m.from), f: m.from });   // "New message from Prit#5094" — no text
  }
  reaction(r: { from: string; id: string; emoji: string; off?: boolean }) { if (this.isFriend(r.from)) for (const o of this.sockets()) o.send(frame('react', r)); }
  receipt(r: { from: string; id: string }) { if (this.isFriend(r.from)) for (const o of this.sockets()) o.send(frame('read', r)); }
  request(c: FriendCard) {
    if (this.isFriend(c.friend)) return;
    if (this.kv('metReq') === '0') return;   // "Allow friend requests from people I met" is off (the sender isn't told)
    this.sql.exec('INSERT INTO requests (sender, nick, emoji, hue, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(sender) DO UPDATE SET at = excluded.at', c.friend, c.nick, c.emoji, c.hue, Date.now());
    const socks = this.sockets();
    for (const o of socks) o.send(frame('friend_request', { ...c }));
    if (!socks.length) this.ctx.waitUntil(this.pushTo({ k: 'req', n: c.nick, f: c.friend }).catch(() => 'offline'));
  }
  addFriend(c: FriendCard) {
    this.sql.exec('INSERT INTO friends (friend, nick, emoji, hue, since) VALUES (?, ?, ?, ?, ?) ON CONFLICT(friend) DO UPDATE SET nick = excluded.nick', c.friend, c.nick, c.emoji, c.hue, Date.now());
    this.sql.exec('DELETE FROM requests WHERE sender = ?', c.friend);
    for (const o of this.sockets()) o.send(frame('friend_added', { ...c }));
  }
  /** A notice for this person (no content from anyone's messages): live to open tabs, else kept for the next visit
   *  plus an empty push ("something new" — the push carries nothing). */
  async notice(n: { kind: string; at?: number; [k: string]: unknown }) {
    const item = { id: randomId(6), at: Date.now(), ...n };
    const socks = this.sockets();
    if (socks.length) { for (const o of socks) o.send(frame('notice_item', item)); return 'delivered'; }
    this.sql.exec('INSERT INTO notices (id, data, at) VALUES (?, ?, ?)', item.id, JSON.stringify(item), item.at);
    const from = typeof n.from === 'string' ? n.from : '';
    const kind = n.kind === 'call_missed' ? 'missed' : n.kind === 'call_ask' ? 'call_ask' : 'notice';
    await this.pushTo({ k: kind, n: from ? this.nickOf(from) : '', f: from, c: typeof n.call === 'string' ? n.call : '' }).catch(() => 'offline');
    return 'stored';
  }
  // ── saved link chats (stranger-core/linkchat.js) ──
  lcList() { return (this.sql.exec('SELECT id, role, peer, src, created, last, unread FROM lconv ORDER BY last DESC LIMIT ?', LC.listMax).toArray() as any[]).map((r) => ({ ...r, peer: JSON.parse(r.peer) })); }
  lcSend(id: string) { const r = (this.sql.exec('SELECT id, role, peer, src, created, last, unread FROM lconv WHERE id = ?', id).toArray()[0]) as any; for (const o of this.sockets()) o.send(frame('lconv', r ? { ...r, peer: JSON.parse(r.peer) } : { id, gone: true })); }
  lcAdd(c: { id: string; role: string; peer: any; src: string; at: number }) {
    this.sql.exec('INSERT INTO lconv (id, role, peer, src, created, last, unread) VALUES (?, ?, ?, ?, ?, ?, 0) ON CONFLICT (id) DO NOTHING', c.id, c.role, JSON.stringify(c.peer), c.src || '', c.at, c.at);
    this.lcSend(c.id);
    if (c.role === 'v') this.ctx.waitUntil(this.gmNudgeArm());
  }
  /** Part 5C: a visitor of someone's Guess Me link → one "make your own link" reminder later (see GM_NUDGE) */
  async gmNudgeArm() {
    if (this.kv('gm_nudge') || this.linkOn()) return;
    const due = Date.now() + GM_NUDGE.afterMs;
    this.setKv('gm_nudge', String(due));
    const cur = await this.ctx.storage.getAlarm();
    if (!cur || cur > due) await this.ctx.storage.setAlarm(due);
  }
  async alarm() {
    const v = this.kv('gm_nudge');
    if (!v || v === 'done') return;
    if (Number(v) > Date.now()) { await this.ctx.storage.setAlarm(Number(v)); return; }
    this.setKv('gm_nudge', 'done');   // at most once, whatever happens next
    if (this.linkOn()) return;        // they made their own link meanwhile
    await this.pushTo({ k: 'gmnudge' }, 86400, 'low').catch(() => 'offline');   // no subscription (never opted in) → nothing is sent
  }
  lcTouch(id: string, at: number) { this.sql.exec('UPDATE lconv SET last = ?, unread = 0 WHERE id = ?', at, id); this.lcSend(id); }
  lcRead(id: string) { this.sql.exec('UPDATE lconv SET unread = 0 WHERE id = ?', id); this.lcSend(id); }
  /** a new message from the other side: unread + 1; with no tab open → a push that says who (Mask / alias), never what */
  async lcBump(id: string, at: number, seen: boolean) {
    const r = this.sql.exec('SELECT role, peer FROM lconv WHERE id = ?', id).toArray()[0] as any; if (!r) return;
    this.sql.exec('UPDATE lconv SET last = ?, unread = unread + ? WHERE id = ?', at, seen ? 0 : 1, id);
    this.lcSend(id);
    if (seen || this.sockets().length) return;
    const peer = JSON.parse(r.peer), name = peer.nick ? String(peer.nick).replace(/#\d+$/, '') : lcAlias(r.role === 'o' ? id : id + 'o', 'bn');
    await this.pushTo({ k: 'lmsg', n: name, f: id }).catch(() => 'offline');
  }
  lcRemove(id: string) { this.sql.exec('DELETE FROM lconv WHERE id = ?', id); for (const o of this.sockets()) o.send(frame('lconv', { id, gone: true })); }
  lcBlock(pub: string) { this.sql.exec('INSERT INTO lc_block (pub, at) VALUES (?, ?) ON CONFLICT (pub) DO NOTHING', pub, Date.now()); }
  lcBlocked(pub: string) { return this.sql.exec('SELECT 1 FROM lc_block WHERE pub = ?', pub).toArray().length > 0; }
  // ── my anonymous link (stranger-core/knock.js) ──
  door(): any { return this.env.MATCHMAKER.get(this.env.MATCHMAKER.idFromName('knock:' + this.kv('me'))); }
  linkOn() { return this.kv('link') === '1'; }
  // ── one identity per device (stranger-core/account.js): what this account holds, and a merge into the kept one ──
  accountInfo() {
    const n = (q: string) => Number((this.sql.exec(q).toArray()[0] as any)?.n) || 0;
    return { link: this.linkOn(), amsg: n('SELECT COUNT(*) AS n FROM amsg'), lco: n("SELECT COUNT(*) AS n FROM lconv WHERE role = 'o'"), friends: n('SELECT COUNT(*) AS n FROM friends'), off: !!this.kv('link_off'), merged: !!this.kv('merged_into') };
  }
  amsgExport() { return this.sql.exec('SELECT id, at, text, e, theme, sender, read, selfharm, sender_dev, sender_iph FROM amsg').toArray(); }
  amsgImport(rows: any[]) {   // 💌 messages of the other id: copied in (the originals stay where they were)
    for (const r of rows || []) this.sql.exec('INSERT OR IGNORE INTO amsg (id, at, text, e, theme, sender, read, selfharm, sender_dev, sender_iph) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', r.id, r.at, r.text || '', r.e || '', r.theme, r.sender, r.read, r.selfharm, r.sender_dev || '', r.sender_iph || '');
    const unread = this.amsgUnread(); for (const o of this.sockets()) o.send(frame('amsg', { unread }));
  }
  linkAdopt() { if (!this.linkOn()) { this.setKv('link', '1'); this.setKv('link_made', '1'); this.setKv('link_off', null); } this.ctx.waitUntil(this.gmReport()); }
  mergeInto(friend: string) { this.setKv('merged_into', friend); this.ctx.waitUntil(this.gmReport()); }
  /** 🔔 admin stats (counts only): does this person have a Guess Me link, and do they get notifications for it? */
  async gmReport() {
    const me = this.kv('me'); if (!me) return;
    this.setKv('gm_rep_at', String(Date.now()));
    const k = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gm:' + me))), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
    const link = this.linkOn() && !this.kv('merged_into'), push = this.hasPush('knock');
    await (this.env.GUARD.get(this.env.GUARD.idFromName('global')) as any).linkState(k, link, push).catch(() => {});
  }
  /** 🔔 the owner's "test notification" button: a real push through the same path as a live-chat request (at most every 20 s) */
  async pushTest() {
    const last = Number(this.kv('gmtest_at') || 0);
    if (Date.now() - last < 20000) return 'slow_down';
    this.setKv('gmtest_at', String(Date.now()));
    return this.pushTo({ k: 'gmtest' }, 300, 'high');
  }
  mergedInto() { return this.kv('merged_into') || null; }
  /** is my link open to a visitor? A link the old bug switched off (a connect from another copy of the app, 2026-12) is
   *  switched back on here — only when there's no deliberate "off" on record and the owner really made a link (made it
   *  since the stats came in, or has had link chats as the owner, or messages at the link) */
  linkLive() {
    if (this.linkOn()) return true;
    if (this.kv('link_off')) return false;
    const made = this.kv('link_made') === '1' || this.sql.exec("SELECT 1 FROM lconv WHERE role = 'o' LIMIT 1").toArray().length > 0 || this.sql.exec('SELECT 1 FROM amsg LIMIT 1').toArray().length > 0;
    if (!made) return false;
    this.setKv('link', '1'); this.setKv('link_made', '1'); this.setKv('link_restored', String(Date.now()));
    return true;
  }
  /** who is waiting right now: a knock id, an avatar and a block key — never a name */
  knocks(): any[] { return JSON.parse(this.kv('knocks') || '[]').filter((k: any) => k.at > Date.now() - KNOCK.waitMs); }
  async knock(k: { id: string; pub: string; emoji: string; hue: number; at: number; src?: string; about?: string; away?: boolean; push?: boolean }) {
    if (!this.linkLive() && k.src !== 'confess' && k.src !== 'reply') return 'off';
    if (this.lcBlocked(k.pub)) return 'off';   // blocked in a saved link chat: the same answer as "off"   // a confession message: the writer's own "allow messages" switch decided; a reply: they wrote to that person first
    this.setKv('knocks', JSON.stringify([...this.knocks().filter((x) => x.id !== k.id), k].slice(-KNOCK.maxWaiting)));
    this.sql.exec("DELETE FROM notices WHERE id = ?", 'km' + k.id);   // (a reconnect: not missed after all)
    const socks = this.sockets();
    for (const o of socks) o.send(frame('knock', k));
    // one push per request (not one a minute): the owner sees every request even with the app closed
    const pushed: string[] = JSON.parse(this.kv('knock_pushed') || '[]');
    if (!socks.length && !pushed.includes(k.id)) {
      this.setKv('knock_pushed', JSON.stringify([...pushed, k.id].slice(-KNOCK.pushedKeep)));
      this.ctx.waitUntil(this.pushTo({ k: k.src === 'reply' ? 'reply' : 'knock' }, 86400, 'high').catch(() => 'offline'));
    }
    return socks.length ? 'delivered' : 'waiting';
  }
  /** the visitor's page closed while waiting: the owner's list says so (push = they'll be told when accepted) */
  knockAway(id: string, push: boolean) {
    const l = this.knocks(), k = l.find((x) => x.id === id); if (!k) return;
    k.away = true; k.push = push; this.setKv('knocks', JSON.stringify(l));
    for (const o of this.sockets()) o.send(frame('knock', k));
  }
  /** no longer waiting. missed = they left before an answer (no notifications to tell them): kept as "missed" for the owner (no identity) */
  knockGone(id: string, missed = false) {
    const had = this.knocks().some((k) => k.id === id);
    this.setKv('knocks', JSON.stringify(this.knocks().filter((k) => k.id !== id)));
    const socks = this.sockets();
    for (const o of socks) o.send(frame('knock_gone', missed ? { id, missed: true } : { id }));
    if (missed && had && this.linkOn()) {
      const at = Date.now();
      this.ctx.waitUntil((this.env.GUARD.get(this.env.GUARD.idFromName('global')) as any).count(this.hasPush('knock') ? 'knock_missed_push' : 'knock_missed').catch(() => {}));   // admin stats: missed requests per day
      this.sql.exec('INSERT OR REPLACE INTO notices (id, data, at) VALUES (?, ?, ?)', 'km' + id, JSON.stringify({ id: 'km' + id, kind: 'knock_missed', at }), at);
      this.sql.exec("DELETE FROM notices WHERE id LIKE 'km%' AND id NOT IN (SELECT id FROM notices WHERE id LIKE 'km%' ORDER BY at DESC LIMIT 20)");
    }
  }
  /** can this person be pinged (a visitor whose request is accepted after their page closed)? */
  hasPush(kind: string) { return Object.keys(this.subs()).some((k) => pushFor(k, kind)); }
  // ── 💌 Messages: anonymous messages left at my link (stranger-core/amsg.js). Kept 30 days; the sender is never shown. ──
  amsgTidy() { this.sql.exec('DELETE FROM amsg WHERE at < ?', Date.now() - AMSG.keepMs); }
  /** a visitor leaves a message (already filtered + rate-limited by the sender's own object) */
  async amsgAdd(m: { id: string; text: string; e?: string; sender: string; selfharm: boolean; dev: string; iph: string }) {
    if (!this.linkLive()) return { ok: false, error: 'off' };
    if (this.sql.exec('SELECT 1 FROM amsg_block WHERE sender = ?', m.sender).toArray().length) return { ok: true };   // blocked: looks sent, goes nowhere
    this.amsgTidy();
    const now = Date.now();
    this.sql.exec('INSERT OR IGNORE INTO amsg (id, at, text, e, theme, sender, selfharm, sender_dev, sender_iph) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', m.id, now, m.e ? '' : m.text, m.e || '', Math.floor(Math.random() * AMSG.themes), m.sender, m.selfharm ? 1 : 0, m.dev, m.iph);   // sealed: only the ciphertext is kept   // device + network: only for a report (bans), never shown
    this.sql.exec('DELETE FROM amsg WHERE id NOT IN (SELECT id FROM amsg ORDER BY at DESC LIMIT ?)', AMSG.inboxMax);
    const unread = this.amsgUnread(), socks = this.sockets();
    for (const o of socks) o.send(frame('amsg', { unread }));
    if (!socks.length) this.ctx.waitUntil(this.pushTo({ k: 'amsg' }, 86400).catch(() => 'offline'));   // "You got a new anonymous message 💌" — never the text
    return { ok: true };
  }
  amsgUnread() { return Number(this.sql.exec('SELECT COUNT(*) AS n FROM amsg WHERE read = 0 AND at > ?', Date.now() - AMSG.keepMs).toArray()[0]?.n || 0); }
  /** my inbox (newest first): the text, a colour theme, when — never who; reply = a way back to them still exists */
  /** ✏️ my private nicknames for people I chat with — only this account reads them, nobody is told */
  nicksGet() { return { ok: true, nicks: mergeNicks(JSON.parse(this.kv('nicks') || '{}'), {}) }; }
  nicksSet(key: string, n: string, at: number) {
    const m = mergeNicks(JSON.parse(this.kv('nicks') || '{}'), {});
    if (!m[key] && Object.keys(m).length >= NICK.keys) return { ok: false, error: 'full' };
    if (!m[key] || at > m[key].at) m[key] = { n, at };
    this.setKv('nicks', JSON.stringify(m));
    return { ok: true, nick: m[key] };
  }
  amsgList() {
    this.amsgTidy();
    return { ok: true, unread: this.amsgUnread(), keys: this.inboxKeys(), messages: this.sql.exec('SELECT id, at, text, e, theme, read, selfharm FROM amsg ORDER BY at DESC').toArray().map((r: any) => ({ id: r.id, at: r.at, ...(r.e ? { e: r.e } : { text: r.text, selfharm: !!r.selfharm }), theme: r.theme, read: !!r.read, reply: true })) };
  }
  // 💌 the account's inbox public keys (senders seal to all of them; each app/device holds one of the private keys)
  inboxKeys(): { pub: string; kid: string; at: number }[] { try { return JSON.parse(this.kv('inbox_keys') || '[]'); } catch (_) { return []; } }
  inboxAdd(pub: string) {
    if (!okPub(pub)) return { ok: false, error: 'bad_key' };
    const l = this.inboxKeys();
    if (!l.some((k) => k.pub === pub)) this.setKv('inbox_keys', JSON.stringify(addInboxKey(l, pub)));
    return { ok: true, keys: this.inboxKeys() };
  }
  /** what a sender needs: the link is on + its public keys */
  amsgTo() { return { ok: true, live: this.linkLive(), keys: this.inboxKeys().map((k) => k.pub) }; }
  amsgSender(id: string) { return okMsgId(id) ? ((this.sql.exec('SELECT sender FROM amsg WHERE id = ?', id).toArray()[0]?.sender as string) || null) : null; }
  amsgAct(id: string, action: string, e = '') {
    if (action === 'read_all') { this.sql.exec('UPDATE amsg SET read = 1'); return { ok: true, unread: 0 }; }
    if (!okMsgId(id)) return { ok: false, error: 'bad_id' };
    const r = this.sql.exec('SELECT id, text, e, sender, at, sender_dev, sender_iph FROM amsg WHERE id = ?', id).toArray()[0] as any;
    if (!r) return { ok: false, error: 'gone' };
    if (action === 'seal') {   // an old plain-text message, encrypted by the owner's app: the text is replaced by the ciphertext
      if (r.e) return { ok: true, unread: this.amsgUnread() };
      if (!okSealed(e)) return { ok: false, error: 'bad' };
      this.sql.exec("UPDATE amsg SET e = ?, text = '', selfharm = 0 WHERE id = ?", e, id); return { ok: true, unread: this.amsgUnread() };
    }
    if (action === 'read') this.sql.exec('UPDATE amsg SET read = 1 WHERE id = ?', id);
    else if (action === 'delete') this.sql.exec('DELETE FROM amsg WHERE id = ?', id);
    else if (action === 'block') { this.sql.exec('INSERT OR REPLACE INTO amsg_block (sender, at) VALUES (?, ?)', r.sender, Date.now()); this.sql.exec('DELETE FROM amsg WHERE sender = ?', r.sender); }
    else if (action === 'report') { this.sql.exec('DELETE FROM amsg WHERE id = ?', id); return { ok: true, unread: this.amsgUnread(), report: { text: r.text, sealed: !!r.e, dev: r.sender_dev, iph: r.sender_iph, at: r.at } }; }   // sealed: the text comes from the owner's device
    else return { ok: false, error: 'bad_action' };
    return { ok: true, unread: this.amsgUnread() };
  }
  amsgBlocked(sender: string) { return this.sql.exec('SELECT 1 FROM amsg_block WHERE sender = ?', sender).toArray().length > 0; }
  /** the SENDER's side: their own rate limits (3 a day per link, 10 an hour overall) */
  amsgGateMine(to: string) {
    const now = Date.now();
    this.sql.exec('DELETE FROM amsg_log WHERE at < ?', now - 86400000);
    const day = this.sql.exec('SELECT to_link, at FROM amsg_log').toArray() as any[];
    if (day.filter((x) => x.to_link === to).length >= AMSG.perLinkDay) return 'limit_link';
    if (day.filter((x) => now - x.at < 3600000).length >= AMSG.perHour) return 'limit_hour';
    this.sql.exec('INSERT INTO amsg_log (to_link, at) VALUES (?, ?)', to, now);
    return null;
  }

  /** One identity everywhere: friends added before Mask IDs (or whose rename never reached us) are re-read from their own
   *  current card — the Mask ID + avatar — at most once a day. */
  async refreshCards() {
    const now = Date.now();
    if (now - Number(this.kv('cards_at') || 0) < 86400000) return;
    this.setKv('cards_at', String(now));
    const rows = this.sql.exec('SELECT friend, nick, emoji, hue FROM friends').toArray() as any[];
    await Promise.all(rows.slice(0, 200).map(async (r) => {
      try {
        const c: any = await (this.other(r.friend) as any).card();
        if (c && c.nick && (c.nick !== r.nick || c.emoji !== r.emoji || Number(c.hue) !== Number(r.hue))) this.sql.exec('UPDATE friends SET nick = ?, emoji = ?, hue = ? WHERE friend = ?', c.nick, c.emoji, c.hue, r.friend);
      } catch (_) { /* that friend's object is busy: next time */ }
    }));
  }
  updateCard(c: FriendCard & { idk?: string }) {
    if (!this.isFriend(c.friend)) return;
    this.sql.exec('UPDATE friends SET nick = ?, emoji = ?, hue = ? WHERE friend = ?', c.nick, c.emoji, c.hue, c.friend);
    for (const o of this.sockets()) o.send(frame('friend_card', { ...c }));
  }
  /** A group invite for this person (they decide). Off in their settings → refused (the inviter isn't told). */
  async groupInvite(inv: Record<string, unknown>) {
    if (this.kv('invites') === '0') return 'refused';
    return this.notice({ kind: 'group_invite', ...inv });
  }
  /** One friend request per person: after it, 7 days before another (declined or ignored); never a flood. */
  sentOk(to: string) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS sent_req (to_friend TEXT PRIMARY KEY, at INTEGER NOT NULL)');
    const r = this.sql.exec('SELECT at FROM sent_req WHERE to_friend = ?', to).toArray()[0] as any;
    return !r || Date.now() - r.at > 7 * 86400000;
  }
  markSent(to: string) { this.sql.exec('INSERT INTO sent_req (to_friend, at) VALUES (?, ?) ON CONFLICT(to_friend) DO UPDATE SET at = excluded.at', to, Date.now()); }
  dropFriend(f: string) {
    this.sql.exec('DELETE FROM friends WHERE friend = ?', f); dropPerm(this.set, f);
    for (const o of this.sockets()) { o.send(frame('call_end', { from: f, call: '*', reason: 'off' })); o.send(this.callFrame(f)); }
  }
  // ── calls (RPC from the friend's object) ──
  callPermFrom(p: { from: string; on: boolean }) {
    if (!this.isFriend(p.from)) return;
    setTheirs(this.get, this.set, p.from, p.on);
    for (const o of this.sockets()) { o.send(this.callFrame(p.from)); if (!p.on) o.send(frame('call_end', { from: p.from, call: '*', reason: 'off' })); }
  }
  async callRing(r: { from: string; call: string }) {
    if (!this.isFriend(r.from) || !bothAllow(this.get, r.from)) return 'off';
    if (inQuiet(this.get)) { await this.notice({ kind: 'call_missed', from: r.from, call: r.call }); return 'quiet'; }   // silently declined → "Missed call"
    this.setKv('ring', JSON.stringify({ from: r.from, call: r.call, until: Date.now() + CALL.ringMs }));
    const socks = this.sockets();
    if (socks.length) { for (const o of socks) o.send(frame('call_incoming', r)); return 'ringing'; }
    const p = await this.pushTo({ k: 'call', n: this.nickOf(r.from), f: r.from, c: r.call }, 30, 'high');   // "📞 Prit#5094 is calling…" (30 s)
    return p === 'pushed' ? 'pushed' : 'ringing';
  }
  async callRelay(t: string, d: any) {
    if (!this.isFriend(d.from)) return;
    const ring = JSON.parse(this.kv('ring') || 'null');
    if ((t === 'call_end' || t === 'call_answer') && ring && ring.call === d.call) this.setKv('ring', null);
    const socks = this.sockets();
    if (t === 'call_end' && d.reason === 'missed' && !socks.length) { await this.notice({ kind: 'call_missed', from: d.from, call: d.call }); return; }
    for (const o of socks) o.send(frame(t, d));
  }
  isOnline() { return this.sockets().length > 0 && this.kv('visible') !== '0'; }
  /** For friends: online now, or when last active (minutes) — nothing at all for someone who hides it. */
  status() { if (this.kv('visible') === '0') return { online: false, last: null }; return { online: this.sockets().length > 0, last: Number(this.kv('seen')) || null }; }
  touchSeen() { const m = Math.floor(Date.now() / 60000) * 60000; if (String(m) !== this.kv('seen')) this.setKv('seen', String(m)); }
  /** "new messages in <group>" (from the group's object; this person isn't in that group right now): live to my open tabs,
   *  else — app closed, notifications on, group not muted — a push at most once an hour per group (never message text) */
  /** a group I'm in had activity while I wasn't in it. App open → a live frame (badges, Chat list, maybe a toast).
   *  App closed → a push with the group's name only (never message text): an @mention / reply at once (silent in quiet
   *  hours 1–8 AM Bangladesh time); otherwise at most one per group per 2 hours, none in quiet hours, and after 2+ days
   *  away one "your group is talking 👀" instead (at most once every 2 days). Never for a muted group. */
  async groupActivity(a: { group: string; title: string; icon: string; n: number; from?: string; last?: any; mention?: string }, now = Date.now()) {
    const socks = this.sockets();
    if (socks.length) { for (const w of socks) try { w.send(frame('group_activity', a)); } catch (_) {} return 'live'; }
    if ((JSON.parse(this.kv('gmute') || '[]') as string[]).includes(a.group)) return 'muted';
    const title = String(a.title || '').slice(0, 60), quiet = inQuietHours(now);
    if (a.mention) return this.pushTo({ k: a.mention === 'reply' ? 'greply' : 'gmention', n: title, f: a.group, c: String(a.from || '').slice(0, 40), ...(quiet ? { s: '1' } : {}) }, 3600, quiet ? 'low' : 'high');
    if (quiet) return 'quiet';
    const seen = Number(this.kv('seen') || 0);
    if (seen && now - seen >= GROUP.reengageAwayMs) {   // away 2+ days
      if (now - Number(this.kv('greengage') || 0) < GROUP.reengageAwayMs) return 'throttled';
      const r = await this.pushTo({ k: 'greengage', n: title, f: a.group }, 86400);
      if (r === 'pushed') { this.setKv('greengage', String(now)); this.setKv('gpush:' + a.group, String(now)); }
      return r === 'pushed' ? 'reengaged' : r;
    }
    const k = 'gpush:' + a.group, last = Number(this.kv(k) || 0);
    if (now - last < GROUP.pushEveryMs) return 'throttled';
    const r = await this.pushTo({ k: 'group', n: title, f: a.group, c: String(Math.max(1, Math.min(999, a.n | 0))) });
    if (r === 'pushed') this.setKv(k, String(now));
    return r;
  }
  setPush(sub: unknown, rep = 'legacy') {
    const m = this.subs(); delete m.legacy; this.setKv('push', null);
    const k = /^[A-Za-z0-9_-]{6,40}$/.test(rep) ? rep : 'legacy';
    if (sub) { m[k] = sub; this.setKv('push_gone', null); } else delete m[k];
    const ks = Object.keys(m); while (ks.length > 4) delete m[ks.shift()!];   // at most 4 apps / browsers per person
    this.setKv('pushes', JSON.stringify(m)); this.ctx.waitUntil(this.gmReport()); return true;
  }
  /** An invite link was opened by someone else: both sides agreed (one made the link, the other used it). */
  async redeem(code: string, c: FriendCard) {
    const ok = this.sql.exec('SELECT 1 FROM invites WHERE code = ? AND at > ?', code, Date.now() - 7 * 86400000).toArray().length > 0;
    if (!ok || c.friend === this.kv('me')) return { ok: false };
    this.sql.exec('DELETE FROM invites WHERE code = ?', code);
    this.addFriend(c);
    return { ok: true, card: this.card() };
  }

  async webSocketClose(ws: WebSocket) { this.buckets.delete(ws); this.touchSeen(); }
  async webSocketError(ws: WebSocket) { this.buckets.delete(ws); }
}
