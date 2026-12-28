// LinkChatDO — one per saved anonymous-link conversation ("l:<id>", stranger-core/linkchat.js). Two members: the link
// owner ('o') and the visitor ('v'). Keeps the two devices, this conversation's two public keys and the messages as
// end-to-end-encrypted ciphertext (never readable here). Each side's FriendDO keeps the list entry (unread, last).
// Deleted when either side deletes or blocks, or after 90 days with no message.
import { DurableObject } from 'cloudflare:workers';
import { frame, PING, PONG, parseClient } from '../../stranger-core/protocol.js';
import { LC, cleanLcMsg, lcAliasIndex } from '../../stranger-core/linkchat.js';
import { allowMessage, messageBucket, NEW_DEVICE_MS } from '../../stranger-core/limits.js';
import { machineRhythm, noteSend } from '../../stranger-core/human.js';
import { whoFrom, type Env } from './env';

type Side = 'o' | 'v';
interface Member { device: string; friend: string; pub: string; nick?: string; emoji: string; hue: number; pk: string }
interface Meta { id: string; o: Member; v: Member; src: string; created: number; last: number }

export class LinkChatDO extends DurableObject<Env> {
  sql: SqlStorage;
  win = new Map<WebSocket, any>();   // the same message limits as a 1-to-1 chat (memory only)
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    this.sql = ctx.storage.sql;
    this.tables();
  }
  tables() {
    this.sql.exec(`CREATE TABLE IF NOT EXISTS lmsg (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, side TEXT NOT NULL, e TEXT NOT NULL, n INTEGER NOT NULL, s TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);`);
  }
  kv(k: string) { return (this.sql.exec('SELECT v FROM kv WHERE k = ?', k).toArray()[0]?.v as string) ?? null; }
  setKv(k: string, v: string) { this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', k, v); }
  meta(): Meta | null { const m = this.kv('meta'); return m ? JSON.parse(m) : null; }
  friendOf(f: string): any { return this.env.FRIEND.get(this.env.FRIEND.idFromName(f)); }
  sockets() { return this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN); }
  sideOf(ws: WebSocket): Side { return (ws.deserializeAttachment() as any).side; }

  /** the knock was answered: a new saved conversation (both list entries are added here) */
  async init(id: string, o: Member, v: Member, src = '') {
    if (this.meta()) return { ok: true };
    const now = Date.now();
    const meta: Meta = { id, o, v, src, created: now, last: now };
    this.setKv('meta', JSON.stringify(meta));
    const alias = lcAliasIndex(id);
    await Promise.all([
      this.friendOf(o.friend).lcAdd({ id, role: 'o', peer: { alias, emoji: v.emoji, hue: v.hue }, src, at: now }),
      this.friendOf(v.friend).lcAdd({ id, role: 'v', peer: this.ownerShown(meta), src, at: now }),
    ]);
    await this.ctx.storage.setAlarm(now + LC.keepMs);
    return { ok: true };
  }
  /** what the visitor sees of the owner: their Mask for a link chat; an alias when the owner is the anonymous one (a confession writer / a 💌 sender) */
  ownerShown(m: Meta) { return m.src ? { alias: lcAliasIndex(m.id + 'o'), emoji: m.o.emoji, hue: m.o.hue } : { nick: m.o.nick || '', emoji: m.o.emoji, hue: m.o.hue }; }
  /** is this device one of the two? → its side */
  member(device: string): Side | null { const m = this.meta(); if (!m) return null; return m.o.device === device ? 'o' : m.v.device === device ? 'v' : null; }

  async fetch(req: Request) {
    const who = whoFrom(req);
    if (!who || req.headers.get('upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const pair = new WebSocketPair(), ws = pair[1];
    this.ctx.acceptWebSocket(ws);
    const side = this.member(who.device), m = this.meta();
    if (!side || !m) { ws.send(frame('lgone', { why: 'deleted' })); ws.close(4000, 'gone'); return new Response(null, { status: 101, webSocket: pair[0] }); }
    for (const o of this.sockets()) if (o !== ws && (o.deserializeAttachment() as any)?.side === side) o.close(4001, 'replaced');   // the same person in a newer tab
    ws.serializeAttachment({ side, device: who.device, firstSeen: who.firstSeen || 0 });
    const other: Side = side === 'o' ? 'v' : 'o';
    const rows = this.sql.exec('SELECT seq, id, side, e, n, s, at FROM lmsg ORDER BY seq DESC LIMIT ?', LC.histSend).toArray().reverse() as any[];
    const peer = side === 'o' ? { alias: lcAliasIndex(m.id), emoji: m.v.emoji, hue: m.v.hue } : this.ownerShown(m);
    ws.send(frame('lc_open', {
      id: m.id, role: side, src: m.src, peer, myPk: m[side].pk, peerPk: m[other].pk,
      hist: rows.map((r) => ({ seq: r.seq, id: r.id, mine: r.side === side, e: r.e, n: r.n, s: r.s, at: r.at })),
      peerRead: Number(this.kv('read_' + other) || 0), peerHere: this.sockets().some((o) => o !== ws && this.sideOf(o) === other),
    }));
    for (const o of this.sockets()) if (o !== ws && this.sideOf(o) === other) o.send(frame('lpresence', { here: true }));
    this.markRead(side);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  markRead(side: Side) {
    const top = Number((this.sql.exec('SELECT MAX(seq) AS s FROM lmsg').toArray()[0] as any)?.s || 0);
    this.setKv('read_' + side, String(top));
    const m = this.meta(); if (!m) return;
    this.ctx.waitUntil(this.friendOf(m[side].friend).lcRead(m.id).catch(() => {}));
    for (const o of this.sockets()) if (this.sideOf(o) !== side) try { o.send(frame('lread', { seq: top })); } catch (_) {}
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const p: any = parseClient(raw as any); if (!p.ok) return;
    const msg = p.msg, side = this.sideOf(ws), m = this.meta();
    if (!m || !side) return;
    const other: Side = side === 'o' ? 'v' : 'o';
    if (msg.t === 'lmsg') {
      const now = Date.now();
      if (msg.hp) { try { ws.close(1000, 'bye'); } catch (_) {} return; }   // the hidden honeypot was filled
      let st = this.win.get(ws);
      if (!st) { const fs = Number((ws.deserializeAttachment() as any).firstSeen) || 0, isNew = now - fs < NEW_DEVICE_MS; st = { bucket: messageBucket(isNew), firstSeen: isNew ? fs : undefined, times: [] }; this.win.set(ws, st); }
      if (machineRhythm(noteSend(st.times, now))) { ws.send(frame('challenge', { why: 'rhythm' })); try { ws.close(4401, 'challenge'); } catch (_) {} return; }
      const limited = allowMessage(st, now);
      if (limited) return ws.send(frame('lerr', { id: msg.id, code: limited }));
      const c = cleanLcMsg(msg); if (!c) return ws.send(frame('lerr', { id: msg.id, code: 'bad' }));
      if (this.sql.exec('SELECT 1 FROM lmsg WHERE id = ?', c.id).toArray().length) return;   // a resend
      this.sql.exec('INSERT INTO lmsg (id, side, e, n, s, at) VALUES (?, ?, ?, ?, ?, ?)', c.id, side, c.e, c.n, c.s, now);
      const seq = Number((this.sql.exec('SELECT last_insert_rowid() AS s').toArray()[0] as any).s);
      this.sql.exec('DELETE FROM lmsg WHERE seq <= ?', seq - LC.histMax);
      m.last = now; this.setKv('meta', JSON.stringify(m)); this.setKv('read_' + side, String(seq));
      ws.send(frame('lack', { id: c.id, seq, at: now }));
      const theirs = this.sockets().filter((o) => this.sideOf(o) === other);
      for (const o of theirs) o.send(frame('lmsg', { ...c, seq, at: now, mine: false }));
      for (const o of this.sockets()) if (o !== ws && this.sideOf(o) === side) o.send(frame('lmsg', { ...c, seq, at: now, mine: true }));   // my other tab
      this.ctx.waitUntil(this.friendOf(m[side].friend).lcTouch(m.id, now).catch(() => {}));
      this.ctx.waitUntil(this.friendOf(m[other].friend).lcBump(m.id, now, theirs.length > 0).catch(() => {}));   // unread + a push when they're away
      await this.ctx.storage.setAlarm(now + LC.keepMs);
      return;
    }
    if (msg.t === 'lread') return this.markRead(side);
    if (msg.t === 'ltyping') { for (const o of this.sockets()) if (this.sideOf(o) === other) try { o.send(frame('ltyping', {})); } catch (_) {} return; }
    if (msg.t === 'ldelete') return this.remove(side, !!msg.block);
    if (msg.t === 'friend_add') {   // both tap Add friend → friends (each then sees the other's Mask, like a 1-to-1 chat)
      this.setKv('fa_' + side, '1');
      if (this.kv('fa_' + other)) {
        const F = this.env.FRIEND, a = m[side], b = m[other];
        await (F.get(F.idFromName(a.friend)) as any).addFriend({ friend: b.friend, nick: b.nick, emoji: b.emoji, hue: b.hue });
        await (F.get(F.idFromName(b.friend)) as any).addFriend({ friend: a.friend, nick: a.nick, emoji: a.emoji, hue: a.hue });
        for (const o of this.sockets()) { const p = this.sideOf(o) === side ? b : a; o.send(frame('friend_added', { friend: p.friend, nick: p.nick, emoji: p.emoji, hue: p.hue })); }
      } else {
        ws.send(frame('friend_pending'));
        for (const o of this.sockets()) if (this.sideOf(o) === other) o.send(frame('friend_asked'));
      }
      return;
    }
    if (msg.t === 'report') {   // like a 1-to-1 report: only what the reporter's device chose to send (the chat is end-to-end encrypted)
      const target = m[other], me = m[side];
      const transcript = (Array.isArray(msg.transcript) ? msg.transcript : []).slice(0, 30).map((x: any) => ({ from: x.mine ? 'reporter' : 'reported', text: String(x.text ?? '').slice(0, 500), at: Number(x.at) || 0, sentBy: 'reporter device' }));
      const mod: any = this.env.MODERATION.get(this.env.MODERATION.idFromName('global'));
      const res = await mod.report({ reporter: me.device, reporterIph: '', target: target.device, targetPub: target.pub, targetIph: '', room: '', targetMask: target.nick, context: 'anonymous link chat', reason: String(msg.reason || 'other').slice(0, 20), transcript });
      try { ws.send(frame('reported', { saved: res.saved })); } catch (_) {}
      return this.remove(side, true);
    }
  }
  /** delete for both (and a block: the owner's link refuses this visitor from now on) */
  async remove(by: Side | '', block = false) {
    const m = this.meta(); if (!m) return;
    const tasks = [this.friendOf(m.o.friend).lcRemove(m.id), this.friendOf(m.v.friend).lcRemove(m.id)];
    if (block && by === 'o') tasks.push(this.friendOf(m.o.friend).lcBlock(m.v.pub));
    await Promise.all(tasks.map((t) => t.catch(() => {})));
    for (const o of this.sockets()) { try { o.send(frame('lgone', { why: by ? (this.sideOf(o) === by ? 'mine' : 'theirs') : 'old' })); o.close(1000, 'deleted'); } catch (_) {} }
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.tables();   // (a later knock on this id, or a late socket, finds empty tables — not an error)
  }
  async alarm() {
    const m = this.meta(); if (!m) return;
    if (Date.now() - m.last >= LC.keepMs - 60000) return this.remove('');
    await this.ctx.storage.setAlarm(m.last + LC.keepMs);
  }
  webSocketClose(ws: WebSocket) {
    this.win.delete(ws);
    let side: Side | null = null; try { side = this.sideOf(ws); } catch (_) {}
    if (side && !this.sockets().some((o) => o !== ws && this.sideOf(o) === side)) for (const o of this.sockets()) if (o !== ws) try { o.send(frame('lpresence', { here: false })); } catch (_) {}
  }
  webSocketError(ws: WebSocket) { this.webSocketClose(ws); }
}
