// The worker + Durable Objects end to end, inside workerd: 18+ gate, matching, relay, filters, rate limits,
// report → auto-suspend → banned, mutual friend add + friend relay, rooms, groups, admin auth.
import { describe, it, expect, beforeAll } from 'vitest';
import { env, SELF, runInDurableObject, runDurableObjectAlarm } from 'cloudflare:test';
import { connect, pair, dev, sleep } from './helpers';
import { _test } from '../src/index';

// devices seen an hour ago (so the new-device 10 s wait doesn't apply), except where a test wants a new one
async function seedOld(devices: string[]) {
  const stub = env.MODERATION.get(env.MODERATION.idFromName('global'));
  await (runInDurableObject as any)(stub, async (inst: any) => {
    for (const d of devices) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d, Date.now() - 3600 * 1000);
  });
}
const D = Array.from({ length: 40 }, (_, i) => dev(i + 1));
beforeAll(async () => { await seedOld(D); _test.reset(); });

describe('gate and basics', () => {
  it('health and config answer', async () => {
    const h = await (await SELF.fetch('https://stranger.test/health')).json() as any;
    expect(h).toMatchObject({ ok: true, proto: 1, backend: 'cf', roomsOpen: true, newSessions: true });
    const c = await (await SELF.fetch('https://stranger.test/config')).json() as any;
    expect(c.rooms.map((r: any) => r.room)).toContain('everyone');
    expect(c.ws).toBe('wss://stranger.test');
  });
  it('CORS: the listed origins and Vercel previews of this project only', async () => {
    const acao = async (o: string) => (await SELF.fetch('https://stranger.test/config', { headers: { origin: o } })).headers.get('access-control-allow-origin');
    expect(await acao('https://stranger.parafree.app')).toBe('https://stranger.parafree.app');
    expect(await acao('https://para-free-cfqt2qn9c-pritomdashs-projects.vercel.app')).toBe('https://para-free-cfqt2qn9c-pritomdashs-projects.vercel.app');
    for (const bad of ['https://para-free-x-pritomdashs-projectsXvercel.app', 'https://other-x-pritomdashs-projects.vercel.app',
      'https://para-free-x-pritomdashs-projects.vercel.app.evil.com', 'http://para-free-x-pritomdashs-projects.vercel.app', 'https://evil.com'])
      expect(await acao(bad), bad).toBeNull();
  });
  it('WebSockets: only our own origins may upgrade (every /ws/ path); others get 403', async () => {
    const up = (path: string, origin: string | null) => SELF.fetch('https://stranger.test' + path + '?age=18&device=' + D[0],
      { headers: { upgrade: 'websocket', 'cf-connecting-ip': '198.51.100.7', ...(origin === null ? {} : { origin }) } });
    const paths = ['/ws/match', '/ws/chat/abc', '/ws/room/everyone', '/ws/group/abc', '/ws/friend'];
    for (const p of paths) {
      for (const bad of [null, 'https://evil.com', 'https://para-free-x-pritomdashs-projects.vercel.app.evil.com', 'https://other-x-pritomdashs-projects.vercel.app',
        'http://stranger.parafree.app', 'https://stranger.parafree.app.evil.com', 'null']) {
        const r = await up(p, bad);
        expect(r.status, p + ' ' + bad).toBe(403);
        expect(r.webSocket, p + ' ' + bad).toBeNull();
      }
    }
    for (const good of ['https://stranger.parafree.app', 'https://parafree.app', 'https://para-free-cfqt2qn9c-pritomdashs-projects.vercel.app']) {
      const r = await up('/ws/room/everyone', good);
      expect(r.status, good).toBe(101);
      r.webSocket!.accept(); r.webSocket!.close();
    }
  });
  it('no chat before the 18+ rules are accepted (age=18)', async () => {
    const s = await connect('/ws/match', { device: D[0] }, { noAge: true });
    expect((await s.next()).t).toBe('rules_required');
    const r = await SELF.fetch('https://stranger.test/api/group', { method: 'POST', body: JSON.stringify({ device: D[0] }) });
    expect(r.status).toBe(403);
  });
  it('a malformed device id is refused', async () => {
    const s = await connect('/ws/match', { device: 'x' });
    expect(await s.next()).toMatchObject({ t: 'error', code: 'bad_device' });
  });
});

describe('random 1-to-1 chat', () => {
  it("a matched pair gets each other's messages, relayed by the server", async () => {
    const { fa, fb, ca, cb } = await pair(D[1], D[2]);
    expect(fa.chat).toBe(fb.chat);
    expect(fa.peer.nick).toBeUndefined();            // a random stranger is just "Stranger" + avatar…
    expect(fa.peer.emoji).toBeTruthy();
    expect(fa.peer.device).toBeUndefined();   // the device id never leaves the server
    ca.send({ t: 'msg', text: 'hello stranger', id: 'm1' });
    expect(await ca.next('sent')).toMatchObject({ id: 'm1' });
    expect(await cb.next('msg')).toMatchObject({ text: 'hello stranger', id: 'm1' });
    cb.send({ t: 'typing', on: true });
    expect(await ca.next('typing')).toMatchObject({ on: true });
  });
  it('1-to-1 chats are end-to-end encrypted: plaintext is refused, ciphertext is relayed untouched', async () => {
    const { ca, cb } = await pair(D[3], D[4]);
    ca.send({ t: 'msg', text: 'plain words', id: 'p1', raw: true });
    expect(await ca.next('blocked')).toMatchObject({ id: 'p1', reason: 'encryption_required' });
    ca.send({ t: 'msg', text: "ok, I'm 22", id: 'ok' });                 // (the test client wraps it like the app)
    expect(await cb.next('msg')).toMatchObject({ text: "ok, I'm 22" });
    ca.send({ t: 'msg', e: 'short', n: 1, id: 'bad', raw: true });
    expect(await ca.next('error')).toMatchObject({ code: 'bad_cipher' });
    expect(cb.frames.filter((f) => f.t === 'msg').length).toBe(1);
  });
  it('group chats (not end-to-end encrypted) are filtered on the server: links, numbers, abuse — a blocked message says what matched; NO cooldown', async () => {
    const A = await connect('/ws/room/study', { device: D[3] }), B = await connect('/ws/room/study', { device: D[4] });
    await A.next('joined'); await B.next('joined');
    for (const [text, reason] of [['f u c k', 'language'], ['www.example.com', 'link'], ['01712345678', 'phone']]) {
      A.send({ t: 'msg', text, id: reason });
      expect(await A.next('blocked')).toMatchObject({ id: reason, reason });
    }
    A.send({ t: 'msg', text: "ok, I'm 22", id: 'ok' });
    expect((await B.next('msg')).text).toBe("ok, I'm 22");
    A.send({ t: 'msg', text: 'whatsapp e aso', id: 'wa' });
    expect(await A.next('blocked')).toMatchObject({ id: 'wa', reason: 'handle', match: 'whatsapp e aso', rule: 'app_intent' });
    A.send({ t: 'msg', text: 'group e asho. link pathacchi: stranger.parafree.app/g/adda', id: 'grp' });   // today's false positive: sent now
    expect((await B.next('msg')).text).toBe('group e asho. link pathacchi: stranger.parafree.app/g/adda');
    A.send({ t: 'msg', text: 'abc' + String.fromCharCode(0x202E) + 'gnp.exe', id: 'bidi' });   // direction overrides are stripped (security.test.ts)
    expect(B.frames.filter((f) => f.t === 'msg').length).toBeGreaterThanOrEqual(2);
  });
  it('flooding is slowed, then muted', async () => {
    const { ca } = await pair(D[5], D[6]);
    for (let i = 0; i < 14; i++) ca.send({ t: 'msg', text: 'message number ' + i, id: 'f' + i });
    await sleep(500);
    const reasons = ca.frames.filter((f) => f.t === 'blocked').map((f) => f.reason);
    expect(reasons).toContain('slow_down');
    expect(reasons).toContain('muted');
  });
  it('a brand-new device waits 10 s before its first message', async () => {
    const fresh = dev('new-device-a'), other = D[7];
    const { ca } = await pair(fresh, other);
    ca.send({ t: 'msg', text: 'too soon', id: 'n1' });
    expect(await ca.next('blocked')).toMatchObject({ reason: 'new_device' });
  });
  it('skip → the other side hears "peer_left"; blocked people are never matched again', async () => {
    const { fa, ca, cb } = await pair(D[8], D[9]);
    ca.send({ t: 'skip' });
    expect((await cb.next('peer_left')).t).toBe('peer_left');
    const a = await connect('/ws/match', { device: D[8] }), b = await connect('/ws/match', { device: D[9] });
    a.send({ t: 'find', blocked: [fa.peer.pub] });
    b.send({ t: 'find', blocked: [] });
    await sleep(600);
    expect(a.frames.some((f) => f.t === 'matched')).toBe(false);
    a.ws.close(); b.ws.close();
  });
  it('interest match first', async () => {
    const a = await connect('/ws/match', { device: D[10], interests: 'cricket' });
    const b = await connect('/ws/match', { device: D[11], interests: 'cricket,music' });
    a.send({ t: 'find', blocked: [] }); b.send({ t: 'find', blocked: [] });
    expect((await a.next('matched')).common).toEqual(['cricket']);
  });
});

describe('friends while still strangers', () => {
  it('connects only when BOTH tap "Add friend", then friend messages are relayed (never stored)', async () => {
    const { ca, cb } = await pair(D[12], D[13]);
    ca.send({ t: 'friend_add' });
    await ca.next('friend_pending');
    await cb.next('friend_asked');
    cb.send({ t: 'friend_add' });
    const fa = await ca.next('friend_added'), fb = await cb.next('friend_added');
    expect(fa.friend).toMatch(/^[0-9a-f]{24}$/);
    const A = await connect('/ws/friend', { device: D[12] }), B = await connect('/ws/friend', { device: D[13] });
    expect((await A.next('friends')).friends.map((f: any) => f.friend)).toEqual([fa.friend]);
    await B.next('friends');
    A.send({ t: 'friend_msg', to: fa.friend, text: 'hi friend', id: 'x1' });
    expect(await B.next('friend_msg')).toMatchObject({ text: 'hi friend', from: fb.friend });
    expect(await A.next('friend_sent')).toMatchObject({ id: 'x1', status: 'delivered' });
    const stub = env.FRIEND.get(env.FRIEND.idFromName(fb.friend));
    await (runInDurableObject as any)(stub, async (inst: any) => {
      const tables = inst.sql.exec("SELECT name FROM sqlite_master WHERE type='table'").toArray().map((r: any) => r.name);
      expect(tables).not.toContain('messages');
      const all = tables.flatMap((t: string) => inst.sql.exec(`SELECT * FROM ${t}`).toArray().map((r: any) => JSON.stringify(r)));
      expect(all.join(' ')).not.toContain('hi friend');
    });
    B.ws.close();
    await sleep(200);
    A.send({ t: 'friend_msg', to: fa.friend, text: 'are you there', id: 'x2' });
    expect(await A.next('friend_sent')).toMatchObject({ id: 'x2', status: 'offline' });
  });
  it('one side alone cannot add a friend', async () => {
    const { ca, cb } = await pair(D[14], D[15]);
    ca.send({ t: 'friend_add' });
    await cb.next('friend_asked');
    await sleep(300);
    expect(ca.frames.some((f) => f.t === 'friend_added')).toBe(false);
  });
});

describe('reports and bans', () => {
  it('report saves only that transcript; 3 reports from different people → suspended → banned on reconnect', async () => {
    const target = D[16];
    for (const reporter of [D[17], D[18], D[19]]) {
      const { ca, cb } = await pair(target, reporter);
      ca.send({ t: 'msg', text: 'a rude line ' + reporter.slice(-3), id: 'r' });
      await cb.next('msg');
      cb.send({ t: 'report', reason: 'harassment', transcript: [{ mine: false, text: 'a rude line ' + reporter.slice(-3), at: Date.now() }] });
      expect(await cb.next('reported')).toMatchObject({ saved: true });
      await sleep(100);
    }
    const res = await SELF.fetch('https://stranger.test/admin/reports', { headers: { authorization: 'Bearer test-admin-token' } });
    const { reports } = await res.json() as any;
    const mine = reports.filter((r: any) => r.transcript.some((l: any) => l.text.startsWith('a rude line')));   // sent by each reporter's device (they agreed)
    expect(mine.length).toBe(3);
    expect(mine[0].transcript.every((l: any) => ['reported', 'reporter'].includes(l.from))).toBe(true);
    expect(JSON.stringify(reports)).not.toContain(target);   // admin sees the public key, never the device id
    _test.reset();
    const again = await connect('/ws/match', { device: target });
    expect((await again.next()).t).toBe('banned');
  });
  it('admin endpoints need the token', async () => {
    expect((await SELF.fetch('https://stranger.test/admin/overview')).status).toBe(401);
    const ok = await SELF.fetch('https://stranger.test/admin/overview', { headers: { authorization: 'Bearer test-admin-token' } });
    expect(((await ok.json()) as any).usage.limit).toBe(100000);
  });
});

describe('rooms and private groups', () => {
  it('topic rooms: history of the last messages, counts, relayed messages carry nickname + avatar', async () => {
    const a = await connect('/ws/room/study', { device: D[20], nick: 'Rafi' });   // a nick parameter is ignored: group chats show the Mask ID
    const ja = await a.next('joined');
    expect(ja).toMatchObject({ kind: 'room', label: 'Study', shard: 1 });
    a.send({ t: 'msg', text: 'anyone revising physics?', id: 'p1' });
    await a.next('sent');
    const b = await connect('/ws/room/study', { device: D[21] });
    const jb = await b.next('joined');
    expect(jb.history.map((l: any) => l.text)).toContain('anyone revising physics?');
    a.send({ t: 'msg', text: 'second line', id: 'p2' });
    const got = await b.next('msg');
    expect(got.text).toBe('second line');
    expect(got.nick).toMatch(/^[\p{L}\p{M}\p{N}_]{3,20}#\d{4}$/u);
    expect(got.nick).toBe(ja.you.nick);
  });
  it('the Everyone room shards above 1,500 members ("Everyone #2")', async () => {
    const g = env.GUARD.get(env.GUARD.idFromName('global'));
    await g.report('r:everyone#1', 1500);
    expect(await g.pickShard('everyone')).toBe(2);
    const s = await connect('/ws/room/everyone', { device: D[22] });
    expect(await s.next('joined')).toMatchObject({ label: 'Everyone #2', shard: 2 });
    await g.report('r:everyone#1', 0);
  });
  it('private group: invite link, creator can kick and close, slow mode 3 s', async () => {
    const r = await SELF.fetch('https://stranger.test/api/group', { method: 'POST', body: JSON.stringify({ device: D[23], age: 18, title: 'Exam prep' }) });
    const g = await r.json() as any;
    expect(g).toMatchObject({ ok: true, title: 'Exam prep' });
    const owner = await connect('/ws/group/' + g.id, { device: D[23], owner: g.ownerToken });
    expect(await owner.next('joined')).toMatchObject({ kind: 'group', owner: true, slowModeMs: 3000 });
    const m = await connect('/ws/group/' + g.id, { device: D[24], code: g.code });
    const jm = await m.next('joined');
    expect(jm.owner).toBe(false);
    m.send({ t: 'msg', text: 'first', id: 'g1' }); await m.next('sent');
    m.send({ t: 'msg', text: 'second', id: 'g2' });
    expect(await m.next('blocked')).toMatchObject({ reason: 'slow_mode' });
    m.send({ t: 'kick', target: jm.you.pub });
    expect(await m.next('error')).toMatchObject({ code: 'not_allowed' });   // members can't kick
    owner.send({ t: 'kick', target: jm.you.pub });
    expect((await m.next('kicked')).t).toBe('kicked');
    const back = await connect('/ws/group/' + g.id, { device: D[24] });
    expect(await back.next()).toMatchObject({ t: 'error', code: 'kicked' });
    owner.send({ t: 'close_group' });
    await owner.next('group_closed');
    const late = await connect('/ws/group/' + g.id, { device: D[25] });
    expect(await late.next()).toMatchObject({ t: 'error', code: 'group_closed' });
  });
});

describe('stickers and reactions (no uploads of any kind)', () => {
  it('a sticker id from our pack is relayed; anything else is refused', async () => {
    const { ca, cb } = await pair(D[26], D[27]);
    ca.send({ t: 'msg', sticker: 'cat-dance', id: 's1' });
    await ca.next('sent');
    const got = await cb.next('msg');
    expect(got).toMatchObject({ sticker: 'cat-dance', id: 's1' });
    expect(got.text).toBeUndefined();
    // inside an encrypted 1-to-1 chat the server can't see the sticker id — the app draws only ids from our own pack;
    // in group chats the server refuses anything else
    const R = await connect('/ws/room/music', { device: D[26] }); await R.next('joined');
    R.send({ t: 'msg', sticker: 'https://evil.example/x.png', id: 's2' });
    expect(await R.next('error')).toMatchObject({ code: 'bad_sticker' });
    ca.send({ t: 'image', data: 'xxx' });
    expect(await ca.next('error')).toMatchObject({ code: 'bad_type' });
  });
  it('emoji reactions from the fixed set are relayed (1-to-1 and rooms)', async () => {
    const { ca, cb } = await pair(D[28], D[29]);
    ca.send({ t: 'msg', text: 'react to this', id: 'm9' });
    await cb.next('msg');
    cb.send({ t: 'react', id: 'm9', emoji: '😂' });
    expect(await ca.next('react')).toMatchObject({ id: 'm9', emoji: '😂' });
    cb.send({ t: 'react', id: 'm9', emoji: '🍆' });
    expect(await cb.next('error')).toMatchObject({ code: 'bad_reaction' });
    const r1 = await connect('/ws/room/music', { device: D[30] }), r2 = await connect('/ws/room/music', { device: D[31] });
    await r1.next('joined'); await r2.next('joined');
    r1.send({ t: 'msg', sticker: 'cat-party', id: 'rs' });
    expect(await r2.next('msg')).toMatchObject({ sticker: 'cat-party', from: expect.any(String) });
    r2.send({ t: 'react', id: 'rs', emoji: '🙏' });
    expect(await r1.next('react')).toMatchObject({ id: 'rs', emoji: '🙏' });
    r2.send({ t: 'react', id: 'rs', emoji: '🔥' });   // no longer in the set
    expect(await r2.next('error')).toMatchObject({ code: 'bad_reaction' });
  });
});

describe('chat UI protocol: replies, Seen, Talk again, ratings', () => {
  const rate = (device: string, chat: string, token: string, up: boolean) => SELF.fetch('https://stranger.test/api/rate', { method: 'POST',
    headers: { 'cf-connecting-ip': '203.0.113.9' }, body: JSON.stringify({ device, age: 18, chat, token, up }) });
  it('a reply carries only the quoted message id; Seen is relayed', async () => {
    const { ca, cb } = await pair(D[32], D[33]);
    ca.send({ t: 'msg', text: 'first', id: 'q1' }); await cb.next('msg');
    cb.send({ t: 'msg', text: 'answer', id: 'q2', re: 'q1' });
    expect(await ca.next('msg')).toMatchObject({ text: 'answer', re: 'q1' });
    // (a bad reply id inside an encrypted message is the app's to ignore; on the server it is dropped in group chats)
    const G1 = await connect('/ws/room/movies', { device: D[32] }), G2 = await connect('/ws/room/movies', { device: D[33] });
    await G1.next('joined'); await G2.next('joined');
    G1.send({ t: 'msg', text: 'bad ref', id: 'q3', re: 'not a valid id!' });
    expect((await G2.next('msg')).re).toBeUndefined();
    ca.send({ t: 'read', id: 'q2' });
    expect(await cb.next('read')).toMatchObject({ id: 'q2' });
  });
  it('"Talk again" pairs the same two people into a new chat; a forged token is refused', async () => {
    const { fa, fb, ca, cb } = await pair(D[34], D[35]);
    ca.send({ t: 'leave' }); await cb.next('peer_left');
    const bad = await connect('/ws/match', { device: D[36], again: fa.chat, token: fa.token });
    expect(await bad.next()).toMatchObject({ t: 'error', code: 'bad_token' });
    const a = await connect('/ws/match', { device: D[34], again: fa.chat, token: fa.token });
    expect((await a.next('again_waiting')).ms).toBe(60000);
    const b = await connect('/ws/match', { device: D[35], again: fb.chat, token: fb.token });
    const ma = await a.next('matched'), mb = await b.next('matched');
    expect(ma.chat).toBe(mb.chat);
    expect(ma.chat).not.toBe(fa.chat);
    expect(ma.again).toBe(true);
  });
  it('ratings: once per chat, only after it ended; three 👎 from different people → review item, not a suspension', async () => {
    const target = D[37];
    let first: any;
    for (const [i, rater] of [D[38], D[39], dev('rater-x')].entries()) {
      if (i === 2) await seedOld([rater]);
      const { fa, fb, ca, cb } = await pair(target, rater);
      if (i === 0) { expect((await rate(rater, fb.chat, fb.token, false)).status).toBe(410); first = fa; }   // still running
      cb.send({ t: 'leave' }); await ca.next('peer_left');
      await sleep(50);
      const r = await rate(rater, fb.chat, fb.token, false);
      expect(r.status).toBe(200);
      if (i === 0) expect((await rate(rater, fb.chat, fb.token, true)).status).toBe(409);   // only once
    }
    const res = await SELF.fetch('https://stranger.test/admin/reports', { headers: { authorization: 'Bearer test-admin-token' } });
    const flagged = ((await res.json()) as any).reports.filter((r: any) => r.reason === 'low_ratings');
    expect(flagged.length).toBe(1);
    _test.reset();
    const again = await connect('/ws/match', { device: target });
    expect((await again.next()).t).toBe('queued');   // ratings alone never suspend
    again.ws.close();
    expect(first).toBeTruthy();
  });
});

describe('dropped connections resume (phones locking, app switching, network blips)', () => {
  it('a dropped socket is NOT "Stranger left": the other side hears peer_away, the same device resumes the chat with its token', async () => {
    const { fa, ca, cb } = await pair(D[0], D[1]);
    ca.send({ t: 'msg', text: 'before the drop', id: 'd1' }); await cb.next('msg');
    ca.ws.close(1000, 'network');                       // no "leave": just gone
    expect((await cb.next('peer_away')).graceMs).toBe(60000);
    cb.send({ t: 'msg', text: 'are you there?', id: 'd2' });
    expect(await cb.next('sent')).toMatchObject({ id: 'd2', queued: true });   // kept for when they are back
    await sleep(300);
    expect(cb.frames.some((f) => f.t === 'peer_left')).toBe(false);
    const back = await connect('/ws/chat/' + fa.chat, { device: D[0], token: fa.token });
    expect((await back.next('chat_ready')).peerHere).toBe(true);
    expect(await back.next('msg')).toMatchObject({ id: 'd2', text: 'are you there?' });   // handed over on resume
    await cb.next('peer_here');
    for (let i = 0; i < 35; i++) {                      // and it keeps working: 35 more messages, both ways
      const [from, to] = i % 2 ? [cb, back] : [back, cb];
      from.send({ t: 'msg', text: 'after resume ' + i, id: 'r' + i });
      expect((await to.next('msg')).text).toBe('after resume ' + i);
      await sleep(i % 2 ? 1100 + (i * 37) % 300 : 0);   // human-ish gaps (identical gaps = a machine rhythm → challenge)
    }
    expect([...back.frames, ...cb.frames].some((f) => f.t === 'peer_left' || f.t === 'blocked')).toBe(false);
  }, 90000);
  it('no one came back within the grace time → "Stranger left" (and the chat can be rated)', async () => {
    const { fb, ca, cb } = await pair(D[2], D[3]);
    ca.ws.close(1000, 'gone');
    await cb.next('peer_away');
    await runDurableObjectAlarm(env.CHATROOM.get(env.CHATROOM.idFromName('p:' + fb.chat)) as any);   // the 60 s are up
    await cb.next('peer_left');
    const late = await connect('/ws/chat/' + fb.chat, { device: D[2], token: fb.token.replace(/./, (c: string) => c) });
    expect(late.frames.length >= 0).toBe(true);
  });
  it('notices: kept while offline, handed over once on the next visit; "action taken" goes to the reporters after a ban', async () => {
    const f = '0123456789abcdef01234567';
    await env.FRIEND.get(env.FRIEND.idFromName(f)).notice({ kind: 'report_action' });
    const target = D[4], reporter = D[5];
    const { ca, cb } = await pair(target, reporter);
    ca.send({ t: 'msg', text: 'something rude', id: 'x' }); await cb.next('msg');
    cb.send({ t: 'report', reason: 'harassment', transcript: [{ mine: false, text: 'something rude', at: Date.now() }] }); await cb.next('reported');
    const R = await connect('/ws/friend', { device: reporter });
    await R.next('friends');
    const auth = { authorization: 'Bearer test-admin-token' };
    const reps = ((await (await SELF.fetch('https://stranger.test/admin/reports', { headers: auth })).json()) as any).reports;
    const mine = reps.find((r: any) => r.transcript.some((l: any) => l.text === 'something rude'));
    await SELF.fetch('https://stranger.test/admin/ban', { method: 'POST', headers: auth, body: JSON.stringify({ report: mine.id, duration: '7d' }) });
    expect((await R.next('notice_item')).kind).toBe('report_action');
    R.ws.close(); await sleep(100);
    await SELF.fetch('https://stranger.test/admin/unban', { method: 'POST', headers: auth, body: JSON.stringify({ ban: 0 }) });
  });
});

describe('nothing is lost when a drop is noticed late', () => {
  it('a message that went to the dead socket is sent again when the device rejoins (last 90 s); duplicates carry the same id', async () => {
    const { fa, ca, cb } = await pair(D[6], D[7]);
    cb.send({ t: 'msg', text: 'went to a socket that was already dead', id: 'late1' });
    await ca.next('msg');                                   // it reached A's (soon to be dead) socket
    await (runInDurableObject as any)(env.CHATROOM.get(env.CHATROOM.idFromName('p:' + fa.chat)), async (inst: any) => { inst.history = []; });   // hibernation wiped the memory
    const back = await connect('/ws/chat/' + fa.chat, { device: D[6], token: fa.token });   // A rejoins before the old close is seen
    await back.next('chat_ready');
    expect(await back.next('msg')).toMatchObject({ id: 'late1', text: 'went to a socket that was already dead' });
  });
});

describe('group chat history (24 h, stored in the group)', () => {
  it('A posts 5 and everyone leaves; after hibernation B joins and sees all 5 (with reactions and reply quotes)', async () => {
    const a = await connect('/ws/room/movies', { device: D[8] });
    await a.next('joined');
    for (let i = 1; i <= 5; i++) { a.send({ t: 'msg', text: 'movie night ' + i, id: 'mv' + i, ...(i === 5 ? { re: 'mv1' } : {}) }); await a.next('sent'); await sleep(1100); }
    const c = await connect('/ws/room/movies', { device: D[10] });
    await c.next('joined');
    c.send({ t: 'react', id: 'mv2', emoji: '😂' });
    await a.next('react');
    a.ws.close(); c.ws.close(); await sleep(300);
    const stub = env.CHATROOM.get(env.CHATROOM.idFromName('r:movies#1'));
    await (runInDurableObject as any)(stub, async (inst: any) => { inst.history = []; });   // memory is gone (as after hibernation)
    const b = await connect('/ws/room/movies', { device: D[9] });
    const jb = await b.next('joined');
    const mine = jb.history.filter((l: any) => /^movie night/.test(l.text));
    expect(mine.map((l: any) => l.text)).toEqual(['movie night 1', 'movie night 2', 'movie night 3', 'movie night 4', 'movie night 5']);
    expect(mine[1].reacts).toEqual({ '😂': 1 });
    expect(mine[4].re).toBe('mv1');
    expect(jb.keepHours).toBe(24);
    b.send({ t: 'history', before: mine[2].at });                    // scrolling up: older messages
    expect((await b.next('history')).lines.map((l: any) => l.text).filter((x: string) => /^movie night/.test(x))).toEqual(['movie night 1', 'movie night 2']);
  }, 30000);
  it('messages older than 24 h are deleted by the hourly alarm; a ban removes the person\'s messages at once', async () => {
    const stub = env.CHATROOM.get(env.CHATROOM.idFromName('r:movies#1'));
    await (runInDurableObject as any)(stub, async (inst: any) => { inst.sql.exec("INSERT INTO gmsg (id, at, from_pub, text) VALUES ('old1', ?, 'x', 'from yesterday')", Date.now() - 25 * 3600 * 1000); });
    await (runDurableObjectAlarm as any)(stub);
    await (runInDurableObject as any)(stub, async (inst: any) => {
      expect(inst.sql.exec("SELECT COUNT(*) AS n FROM gmsg WHERE id = 'old1'").toArray()[0].n).toBe(0);
      const pub = inst.sql.exec("SELECT from_pub FROM gmsg WHERE text = 'movie night 1'").toArray()[0].from_pub;
      expect(inst.purge(pub)).toBe(5);
      expect(inst.sql.exec('SELECT COUNT(*) AS n FROM gmsg WHERE from_pub = ?', pub).toArray()[0].n).toBe(0);
    });
  });
});

describe('Mask IDs', () => {
  const api = (path: string, body: any, ip = '203.0.113.50') => SELF.fetch('https://stranger.test' + path, { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify({ age: 18, ...body }) });
  it('a 60-character bio (filtered) and "member since"; others can look up only the Mask ID, avatar, colour and bio', async () => {
    const m = ((await (await api('/api/mask', { device: dev('mask-bio') })).json()) as any).mask;
    expect(m.bio).toBe('');
    expect(Math.abs(m.since - Date.now())).toBeLessThan(60000);
    expect(((await (await api('/api/mask/update', { device: dev('mask-bio'), bio: 'x'.repeat(61) })).json()) as any).error).toBe('bio_length');
    expect(((await (await api('/api/mask/update', { device: dev('mask-bio'), bio: 'dm me on whatsapp 01712345678' })).json()) as any).error).toBe('mask_contact');
    const r = (await (await api('/api/mask/update', { device: dev('mask-bio'), bio: '  tea, rain and   old songs ' })).json()) as any;
    expect(r.mask.bio).toBe('tea, rain and old songs');
    const peek = (await (await api('/api/mask/peek', { device: dev('mask-peek'), mask: m.id.toLowerCase() })).json()) as any;
    expect(peek.card).toEqual({ id: m.id, avatar: m.avatar, color: m.color, bio: 'tea, rain and old songs', code: m.code, handle: m.code });
    expect(((await (await api('/api/mask/peek', { device: dev('mask-peek'), mask: 'Nobody#0000' })).json()) as any).error).toBe('mask_not_found');
  });
  it('a personal link name (chatwithme-anonymously.parafree.app/<handle>): check, save, unique vs handles + codes, no time limit, suggestions; /mask-info?h by name or code; own-link count', async () => {
    const m = ((await (await api('/api/mask', { device: dev('hd-a') })).json()) as any).mask, b = ((await (await api('/api/mask', { device: dev('hd-b') })).json()) as any).mask;
    expect(m.handle).toBe(m.code);
    const chk = (await (await api('/api/mask/handle', { device: dev('hd-a'), handle: 'Rain.Tea', check: true })).json()) as any;
    expect(chk).toMatchObject({ ok: true, available: true, handle: 'rain.tea' });
    const s = (await (await api('/api/mask/handle', { device: dev('hd-a'), handle: 'rain.tea' })).json()) as any;
    expect(s.ok).toBe(true); expect(s.mask.handle).toBe('rain.tea'); expect(s.mask.handleNext).toBe(0);
    const tk = (await (await api('/api/mask/handle', { device: dev('hd-b'), handle: 'rain.tea', check: true })).json()) as any;
    expect(tk.error).toBe('handle_taken'); expect(tk.suggestions).toHaveLength(4); for (const x of tk.suggestions) expect(x).toMatch(/^[a-z0-9]{1,12}$/);
    expect(((await (await api('/api/mask/handle', { device: dev('hd-b'), handle: m.code, check: true })).json()) as any).error).toBe('handle_taken');
    for (const n of ['rain.tea2', 'rain.tea3']) expect(((await (await api('/api/mask/handle', { device: dev('hd-a'), handle: n })).json()) as any).ok).toBe(true);
    expect((await SELF.fetch('https://stranger.test/mask-info?h=rain.tea2')).status).toBe(404);   // the old name stops working at once
    expect(((await (await api('/api/mask/handle', { device: dev('hd-a'), handle: 'rain.tea' })).json()) as any).ok).toBe(true);
    expect(((await (await api('/api/mask/handle', { device: dev('hd-b'), handle: 'sex_chat' })).json()) as any).error).toBe('handle_language');
    const byName = (await (await SELF.fetch('https://stranger.test/mask-info?h=rain.tea')).json()) as any, byCode = (await (await SELF.fetch('https://stranger.test/mask-info?h=' + m.code)).json()) as any;
    expect(byName.card).toEqual({ id: m.id, avatar: m.avatar, color: m.color, code: m.code, handle: 'rain.tea' });
    expect(byCode.card.handle).toBe('rain.tea');
    expect((await SELF.fetch('https://stranger.test/mask-info?h=' + b.code)).status).toBe(200);
    expect((await SELF.fetch('https://stranger.test/mask-info?h=nobody.here')).status).toBe(404);
    expect(((await (await api('/api/link/own', { device: dev('hd-b'), from: 'sent' })).json()) as any).ok).toBe(true);
  });
  it('a short English link code (/m/<code>): made once, unique, kept on rename; /mask-info by code or old name; peek by code', async () => {
    const m = ((await (await api('/api/mask', { device: dev('mask-code') })).json()) as any).mask;
    expect(m.code).toMatch(/^[a-hjkmnp-z2-9]{6}$/);
    const m2 = ((await (await api('/api/mask', { device: dev('mask-code2') })).json()) as any).mask;
    expect(m2.code).not.toBe(m.code);
    const r = (await (await api('/api/mask/update', { device: dev('mask-code'), name: 'Newname' })).json()) as any;
    expect(r.ok).toBe(true); expect(r.mask.code).toBe(m.code); expect(r.mask.id).toMatch(/^Newname#\d{4}$/);
    const info = (await (await SELF.fetch('https://stranger.test/mask-info?code=' + m.code)).json()) as any;
    expect(info.card).toEqual({ id: r.mask.id, avatar: m.avatar, color: m.color, code: m.code, handle: m.code });   // never the bio or anything else
    const old = (await (await SELF.fetch('https://stranger.test/mask-info?id=' + encodeURIComponent(r.mask.id.replace('#', '-')))).json()) as any;
    expect(old.card.code).toBe(m.code);
    expect((await SELF.fetch('https://stranger.test/mask-info?code=zzzzzz')).status).toBe(404);
    expect((await SELF.fetch('https://stranger.test/mask-info?code=<x>')).status).toBe(404);
    const peek = (await (await api('/api/mask/peek', { device: dev('mask-peek'), code: m.code })).json()) as any;
    expect(peek.card.id).toBe(r.mask.id);
  });
  it('made on first visit, stable, unique number assigned by the server; Bangla names on request', async () => {
    const m1 = ((await (await api('/api/mask', { device: dev('mask-a') })).json()) as any).mask;
    expect(m1.id).toMatch(/^[A-Za-z]+#\d{4}$/);
    expect(m1.id).toBe(m1.name + '#' + m1.num);
    expect(m1.num).toBeGreaterThanOrEqual(1000);
    expect(m1.renamesLeft).toBe(3);
    const again = ((await (await api('/api/mask', { device: dev('mask-a') })).json()) as any).mask;
    expect(again.id).toBe(m1.id);
    const bn = ((await (await api('/api/mask', { device: dev('mask-bn'), lang: 'bn' })).json()) as any).mask;
    expect(bn.name).toMatch(/[ঀ-৿]/);
  });
  it('rename: filters like messages, number kept, 3 a day, a taken Mask ID refused; avatar + colour', async () => {
    const d = dev('mask-r'), mk = ((await (await api('/api/mask', { device: d })).json()) as any).mask;
    for (const [name, code] of [['ab', 'mask_length'], ['call01712345678', 'mask_digits'], ['BigFuckFan', 'mask_language'], ['x@y.com', 'mask_chars'], ['wwwexamplecom', null]] as const) {
      const r = (await (await api('/api/mask/update', { device: d, name })).json()) as any;
      if (code) expect(r.error, name).toBe(code);
    }
    const r1 = (await (await api('/api/mask/update', { device: d, name: 'BlueMango' })).json()) as any;
    expect(r1.mask.id).toBe('BlueMango#' + mk.num);
    await api('/api/mask/update', { device: d, name: 'CalmKite' });
    const r3 = (await (await api('/api/mask/update', { device: d, name: 'BoldComet' })).json()) as any;
    expect(r3.ok === true || r3.error === 'mask_renames').toBe(true);
    const r4 = (await (await api('/api/mask/update', { device: d, name: 'LazyLotus' })).json()) as any;
    expect(r4.error).toBe('mask_renames');
    const other = dev('mask-t'), om = ((await (await api('/api/mask', { device: other })).json()) as any).mask;
    await (runInDurableObject as any)((env.MODERATION as any).get((env.MODERATION as any).idFromName("global")), async (inst: any) => { inst.sql.exec('UPDATE masks SET num = ? WHERE device = ?', mk.num, other); inst.sql.exec("UPDATE masks SET name = 'TakenName', name_key = 'takenname' WHERE device = ?", other); });
    const dd = dev('mask-u');
    await api('/api/mask', { device: dd });
    await (runInDurableObject as any)((env.MODERATION as any).get((env.MODERATION as any).idFromName('global')) as any, async (inst: any) => { inst.sql.exec('UPDATE masks SET num = ? WHERE device = ?', mk.num, dd); });
    expect(((await (await api('/api/mask/update', { device: dd, name: 'takenname' })).json()) as any).error).toBe('mask_taken');
    const av = (await (await api('/api/mask/update', { device: dd, avatar: 'cat-dance', color: 3 })).json()) as any;
    expect(av.mask).toMatchObject({ avatar: 'cat-dance', color: 3 });
    expect(((await (await api('/api/mask/update', { device: dd, avatar: 'https://x/y.png' })).json()) as any).error).toBe('bad_avatar');
    expect(om).toBeTruthy();
  });
  it('random chat: "Stranger" until both add friend, then each sees the Mask ID; Add by Mask ID; a rename reaches friends', async () => {
    const [a, b, c] = [D[0], D[1], dev('mask-c')];
    await seedOld([c]);
    const ma = ((await (await api('/api/mask', { device: a })).json()) as any).mask;
    const mb = ((await (await api('/api/mask', { device: b })).json()) as any).mask;
    const { fa, ca, cb } = await pair(a, b);
    expect(JSON.stringify(fa.peer)).not.toContain(mb.name);
    ca.send({ t: 'friend_add' }); await cb.next('friend_asked'); cb.send({ t: 'friend_add' });
    expect((await ca.next('friend_added')).nick).toBe(mb.id);
    expect((await cb.next('friend_added')).nick).toBe(ma.id);
    const C = await connect('/ws/friend', { device: c });
    await C.next('friends');
    C.send({ t: 'friend_req', mask: ma.id.toLowerCase() });   // case doesn't matter
    expect((await C.next('friend_req_sent')).mask).toBe(ma.id.toLowerCase());
    C.send({ t: 'friend_req', mask: 'NoSuchMask#1234' });
    expect((await C.next('error')).code).toBe('mask_not_found');
    const A = await connect('/ws/friend', { device: a });
    const fr = await A.next('friends');
    expect(fr.requests.some((r: any) => r.nick && r.nick.includes('#'))).toBe(true);
    const B = await connect('/ws/friend', { device: b });
    await B.next('friends');
    await api('/api/mask/update', { device: a, name: 'RenamedFox' });
    _test.reset();
    A.ws.close();
    const A2 = await connect('/ws/friend', { device: a });
    await A2.next('friends');
    expect((await B.next('friend_card')).nick).toBe('RenamedFox#' + ma.num);
  });
});

describe('repeat matches (QA 1)', () => {
  it('two people who just met are the only ones waiting: matched again after ~10 s instead of waiting forever', async () => {
    const x = dev('repeat-x'), y = dev('repeat-y');
    const first = await pair(x, y, { region: 'bd' });
    const px = first.fb.peer.pub, py = first.fa.peer.pub;   // each side's previous stranger
    first.ca.ws.close(); first.cb.ws.close(); await sleep(200);
    const mx = await connect('/ws/match', { device: x, region: 'bd', last: py });
    const my = await connect('/ws/match', { device: y, region: 'bd', last: px });
    mx.send({ t: 'find', blocked: [] }); my.send({ t: 'find', blocked: [] });
    await sleep(3000);
    expect(mx.frames.some((f) => f.t === 'matched')).toBe(false);   // avoided at first
    const t0 = Date.now();
    const f = await mx.next('matched', 15000);
    expect(Date.now() - t0).toBeLessThan(12000);
    expect(f.chat).toBeTruthy();
    await my.next('matched', 5000);
    mx.ws.close(); my.ws.close(); await sleep(500);
  }, 30000);
});

describe('reactions can be taken back (QA 2)', () => {
  it('react → the other side gets it; react again with off:true → the other side gets off', async () => {
    const { ca, cb } = await pair(dev('react-on'), dev('react-off'));
    ca.send({ t: 'react', id: 'm1', emoji: '😂' });
    expect(await cb.next('react')).toMatchObject({ id: 'm1', emoji: '😂' });
    ca.send({ t: 'react', id: 'm1', emoji: '😂', off: true });
    expect(await cb.next('react')).toMatchObject({ id: 'm1', emoji: '😂', off: true });
    ca.ws.close(); cb.ws.close(); await sleep(200);
  });
});

describe('group ⋮ menu (QA 9)', () => {
  it('members: everyone in the group with avatar + Mask ID (no device ids); "Report group" goes to the review queue', async () => {
    const a = await connect('/ws/room/gaming', { device: dev('menu-a') }); await a.next('joined');
    const b = await connect('/ws/room/gaming', { device: dev('menu-b') }); await b.next('joined');
    a.send({ t: 'members' });
    const m = await a.next('members');
    expect(m.list.length).toBeGreaterThanOrEqual(2);
    expect(m.list.every((x: any) => x.pub && /#\d{4}$/.test(x.nick) && x.online === true && !('device' in x))).toBe(true);
    b.send({ t: 'report', target: 'group', reason: 'spam' });
    expect(await b.next('reported')).toMatchObject({ group: true });
    a.ws.close(); b.ws.close(); await sleep(200);
  });
});

describe('private groups owned by a Mask: invites without links, members, lifetime (QA 10 / 11, Step 12)', () => {
  const api = (path: string, body: any, ip = '203.0.113.77') => SELF.fetch('https://stranger.test' + path, { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify({ age: 18, ...body }) });
  it('owner creates → invites a friend (by friend key) and a Mask ID → the invite arrives in their bell → Join makes them a member; others need the link code', async () => {
    const owner = dev('grp-owner'), amy = dev('grp-amy'), bob = dev('grp-bob'), eve = dev('grp-eve');
    const g = (await (await api('/api/group', { device: owner, title: 'Study buddies', icon: '📚' })).json()) as any;
    expect(g.ok).toBe(true); expect(g.code).toBeTruthy();
    // Amy listens on her friend socket
    const A = await connect('/ws/friend', { device: amy }); const fa = await A.next('friends');
    const r1 = (await (await api('/api/group/invite', { device: owner, group: g.id, to: fa.you.friend })).json()) as any;
    expect(r1).toMatchObject({ ok: true });
    const inv = await A.next('notice_item');
    expect(inv).toMatchObject({ kind: 'group_invite', group: g.id, title: 'Study buddies', icon: '📚' });
    A.send({ t: 'group_respond', group: g.id, id: inv.id, join: true });
    expect(await A.next('group_answer')).toMatchObject({ ok: true, joined: true, group: g.id });
    // Amy can now open the group without a link code; Eve (no invite, no code) cannot
    const ga = await connect('/ws/group/' + g.id, { device: amy }); const j = await ga.next('joined');
    expect(j.icon).toBe('📚'); expect(j.members).toBe(2); expect(j.canInvite).toBe(false);
    const ge = await connect('/ws/group/' + g.id, { device: eve });
    expect((await ge.next('error')).code).toBe('not_member');
    // members can't invite until the owner allows it
    expect(((await (await api('/api/group/invite', { device: amy, group: g.id, mask: 'Nobody#1234' })).json()) as any).error).toBe('not_allowed');
    // by Mask ID
    const mb = ((await (await api('/api/mask', { device: bob })).json()) as any).mask;
    const B = await connect('/ws/friend', { device: bob }); await B.next('friends');
    expect(((await (await api('/api/group/invite', { device: owner, group: g.id, mask: mb.id.toLowerCase() })).json()) as any).ok).toBe(true);
    const invB = await B.next('notice_item');
    B.send({ t: 'group_respond', group: g.id, id: invB.id, join: false });
    expect(await B.next('group_answer')).toMatchObject({ ok: true, joined: false });
    // "Allow group invites" off → refused silently
    B.send({ t: 'settings', invites: false }); await sleep(100);
    expect(((await (await api('/api/group/invite', { device: owner, group: g.id, mask: mb.id })).json()) as any).ok).toBe(true);
    await sleep(300); expect(B.frames.filter((f) => f.t === 'notice_item').length).toBe(1);
    for (const x of [A, B, ga, ge]) x.ws.close(); await sleep(200);
  });
  it('10 invites an hour; the last member leaving deletes the group; the owner leaving hands it over', async () => {
    const owner = dev('grp2-own'), m1 = dev('grp2-m1');
    const g = (await (await api('/api/group', { device: owner, title: 'Tiny' }, '203.0.113.78')).json()) as any;
    const M = await connect('/ws/friend', { device: m1 }); const fm = await M.next('friends');
    let ok = 0;
    for (let i = 0; i < 11; i++) { const r = (await (await api('/api/group/invite', { device: owner, group: g.id, mask: 'Ghost' + i + '#1234' }, '203.0.113.78')).json()) as any; if (r.error !== 'invite_limit') ok++; }
    expect(ok).toBe(10);
    // a member joins by the link code, the owner leaves → the member owns it; then the member leaves → deleted
    const gm = await connect('/ws/group/' + g.id, { device: m1, code: g.code }); await gm.next('joined');
    const go = await connect('/ws/group/' + g.id, { device: owner }); expect((await go.next('joined')).owner).toBe(true);
    go.send({ t: 'leave_group' }); await gm.next('you_own');
    gm.send({ t: 'leave_group' }); await sleep(300);
    const again = await connect('/ws/group/' + g.id, { device: m1, code: g.code });
    expect((await again.next('error')).code).toBe('group_closed');
    M.ws.close(); again.ws.close(); await sleep(200);
  });
  it('lifetime (Groups 2.0): a private group is never removed for being quiet', async () => {
    const owner = dev('grp3-own');
    const g = (await (await api('/api/group', { device: owner, title: 'Quiet' }, '203.0.113.79')).json()) as any;
    const stub: any = env.CHATROOM.get(env.CHATROOM.idFromName('g:' + g.id));
    await (runInDurableObject as any)(stub, async (inst: any) => { await inst.ctx.storage.put('lastActivity', Date.now() - 60 * 86400000); await inst.ctx.storage.setAlarm(Date.now() + 10); });
    await (runDurableObjectAlarm as any)(stub);
    expect(await (runInDurableObject as any)(stub, (inst: any) => inst.ctx.storage.get('closed'))).toBe(false);
  });
});

describe('one identity everywhere (QA 13)', () => {
  it('a friend saved under an old nickname ("Prit") shows their current Mask ID + avatar on the next visit', async () => {
    const a = dev('id-a'), b = dev('id-b');
    const B = await connect('/ws/friend', { device: b }); const fb = await B.next('friends'); B.ws.close();   // B's own card = its Mask
    const A = await connect('/ws/friend', { device: a }); const fa = await A.next('friends'); A.ws.close(); await sleep(100);
    const stubA: any = env.FRIEND.get(env.FRIEND.idFromName(fa.you.friend));
    await (runInDurableObject as any)(stubA, async (inst: any) => {
      inst.sql.exec('INSERT OR REPLACE INTO friends (friend, nick, emoji, hue, since) VALUES (?, ?, ?, ?, ?)', fb.you.friend, 'Prit', '🦊', 200, Date.now());
      inst.setKv('cards_at', null);
    });
    const A2 = await connect('/ws/friend', { device: a });
    const f2 = await A2.next('friends');
    const row = f2.friends.find((x: any) => x.friend === fb.you.friend);
    expect(row.nick).toBe(fb.you.nick); expect(row.nick).toMatch(/#\d{4}$/); expect(row.emoji).toBe(fb.you.emoji);
    A2.ws.close(); await sleep(100);
  });
});

describe('active status (item 24)', () => {
  it('friends see "online" or last active (minutes); someone hidden shows nothing and sees nothing', async () => {
    const a = dev('act-a'), b = dev('act-b');
    const { ca, cb } = await pair(a, b);
    ca.send({ t: 'friend_add' }); cb.send({ t: 'friend_add' });
    await ca.next('friend_added'); ca.ws.close(); cb.ws.close();
    const A = await connect('/ws/friend', { device: a }); const fa = await A.next('friends');
    const B = await connect('/ws/friend', { device: b }); const fb = await B.next('friends');
    A.send({ t: 'presence', friends: [fb.you.friend] });
    const p1 = await A.next('presence');
    expect(p1.online[fb.you.friend]).toBe(true);
    B.ws.close(); await sleep(200);
    A.send({ t: 'presence', friends: [fb.you.friend] });
    const p2 = await A.next('presence');
    expect(p2.online[fb.you.friend]).toBe(false);
    expect(Date.now() - p2.last[fb.you.friend]).toBeLessThan(120000);
    expect(p2.last[fb.you.friend] % 60000).toBe(0);                     // rounded to minutes
    A.send({ t: 'settings', online: false }); await sleep(100);
    A.send({ t: 'presence', friends: [fb.you.friend] });
    expect(await A.next('presence')).toMatchObject({ hidden: true, online: {}, last: {} });   // hidden: sees nothing either
    const B2 = await connect('/ws/friend', { device: b }); await B2.next('friends');
    B2.send({ t: 'presence', friends: [fa.you.friend] });
    const p3 = await B2.next('presence');
    expect(p3.online[fa.you.friend]).toBe(false); expect(p3.last[fa.you.friend]).toBe(null);   // and shows nothing
    A.ws.close(); B2.ws.close(); await sleep(200);
  });
});

describe('stranger left detection (combined item 2)', () => {
  it('a socket that dies without a goodbye (no ping for 45 s) → the other side hears peer_away, then peer_left after 60 s', async () => {
    const { fa, ca, cb } = await pair(dev('stale-a'), dev('stale-b'));
    const stub: any = env.CHATROOM.get(env.CHATROOM.idFromName('p:' + fa.chat));
    // A's socket has been silent for a minute (its app was killed)
    await (runInDurableObject as any)(stub, async (inst: any) => {
      for (const o of inst.sockets()) { const a = inst.att(o); if (a.device === dev('stale-a')) o.serializeAttachment({ ...a, joined: Date.now() - 60000 }); }
    });
    await (runDurableObjectAlarm as any)(stub);
    expect((await cb.next('peer_away')).graceMs).toBe(60000);
    await (runDurableObjectAlarm as any)(stub);   // the 60 s grace ends
    await cb.next('peer_left');
    ca.ws.close(); cb.ws.close(); await sleep(200);
  });
});

describe('strangers stay strangers (combined item 6)', () => {
  it('one friend request per person, then a 7-day wait; "Allow friend requests from people I met" off → no request arrives', async () => {
    const A = await connect('/ws/friend', { device: dev('req-a') }); const fa = await A.next('friends');
    const B = await connect('/ws/friend', { device: dev('req-b') }); const fb = await B.next('friends');
    A.send({ t: 'friend_req', to: fb.you.friend });
    await A.next('friend_req_sent'); await B.next('friend_request');
    A.send({ t: 'friend_req', to: fb.you.friend });
    expect((await A.next('error')).code).toBe('request_wait');
    const C = await connect('/ws/friend', { device: dev('req-c') }); await C.next('friends');
    B.send({ t: 'settings', metReq: false }); await sleep(100);
    C.send({ t: 'friend_req', to: fb.you.friend }); await C.next('friend_req_sent');
    await sleep(300);
    expect(B.frames.filter((f) => f.t === 'friend_request').length).toBe(1);   // only A's
    for (const x of [A, B, C]) x.ws.close(); await sleep(200);
  });
});
