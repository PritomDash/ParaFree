// Overflow server: the same protocol behaviour as the worker, on fake sockets (no network).
import { KNOCK } from '../../stranger-core/knock.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hub } from '../src/hub.js';
import { openStore } from '../src/store.js';

const store = openStore(':memory:');
const hub = new Hub({ secret: 'test-secret', adminToken: 'admin-x', store });
test.after(() => hub.stop());
const dev = (n) => ('device-srv-' + String(n).padStart(6, '0') + '-xxxxxxx').slice(0, 30);
const old = (d) => store.db.prepare('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)').run(d, Date.now() - 3600000);

// 1-to-1 and friend chats are end-to-end encrypted: the test client wraps a body into opaque "ciphertext" (base64url JSON —
// the server never looks inside) and unwraps what it receives, like the app. { raw: true } sends plaintext as written.
let ctr = 0;
const seal = (o, friend) => { const { text, sticker, re, raw, ...rest } = o; const b = { pad: 'x'.repeat(24) }; if (text !== undefined) b.text = text; if (sticker !== undefined) b.sticker = sticker; if (re !== undefined) b.re = re;
  return { ...rest, e: Buffer.from(JSON.stringify(b)).toString('base64url'), n: Date.now() * 1000 + (++ctr), ...(friend ? { s: 'c2FsdHNhbHRzYWx0c2FsdA' } : {}) }; };
const unseal = (f) => { if (typeof f.e !== 'string') return f; try { const b = JSON.parse(Buffer.from(f.e, 'base64url').toString()); delete b.pad; const { e, n, s, ...rest } = f; return { ...rest, ...b }; } catch (_) { return f; } };
function sock() {
  const s = { frames: [], closed: null, meta: null };
  s.send = (t) => s.frames.push(unseal(JSON.parse(t)));
  s.close = (code) => { if (s.closed === null) { s.closed = code; hub.close(s); } };
  s.last = (t) => [...s.frames].reverse().find((f) => f.t === t);
  return s;
}
// one fixed IP per test device: an IP ban in one test never hits another test's device by chance
function ipFor(device) { let h = 2166136261; for (const c of device) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return `10.${(h >>> 16) & 255}.${(h >>> 8) & 255}.${h & 255}`; }
async function open(path, params) {
  const s = sock();
  await hub.open(path, new URLSearchParams({ age: '18', ...params }), ipFor(params.device || ''), s);
  return s;
}
const msg = (s, o) => {
  let x = o;
  if (o.raw) { const { raw, ...r } = o; x = r; }
  else if (o.t === 'msg' && s.meta && s.meta.kind === 'chat' && (o.text !== undefined || o.sticker !== undefined)) x = seal(o);
  else if (o.t === 'friend_msg' && (o.text !== undefined || o.sticker !== undefined)) x = seal(o, true);
  return hub.message(s, JSON.stringify(x));
};
async function pair(a, b) {
  old(a); old(b);
  const ma = await open('/ws/match', { device: a }), mb = await open('/ws/match', { device: b });
  await msg(ma, { t: 'find', blocked: [] }); await msg(mb, { t: 'find', blocked: [] });
  for (let i = 0; i < 200 && !(ma.last('matched') && mb.last('matched')); i++) await new Promise((r) => setTimeout(r, 10));   // (a busy machine needs longer than a fixed 20 ms)
  const fa = ma.last('matched'), fb = mb.last('matched');
  const ca = await open('/ws/chat/' + fa.chat, { device: a, token: fa.token });
  const cb = await open('/ws/chat/' + fb.chat, { device: b, token: fb.token });
  return { fa, fb, ca, cb };
}

test('the 18+ gate and device checks', async () => {
  const s = await open('/ws/match', { device: dev(1), age: '' });
  assert.equal(s.frames[0].t, 'rules_required');
  const bad = await open('/ws/match', { device: 'x' });
  assert.deepEqual([bad.frames[0].t, bad.frames[0].code], ['error', 'bad_device']);
});

test('matched pair: relay, filters, stickers, reactions, peer_left', async () => {
  const { fa, fb, ca, cb } = await pair(dev(2), dev(3));
  assert.equal(fa.chat, fb.chat);
  assert.equal(fa.peer.device, undefined);
  await msg(ca, { t: 'msg', text: 'hello', id: 'm1' });
  assert.equal(cb.last('msg').text, 'hello');
  await msg(ca, { t: 'msg', text: 'www.example.com', id: 'm2', raw: true });   // 1-to-1 is end-to-end encrypted: plaintext is refused
  assert.equal(ca.last('blocked').reason, 'encryption_required');                 // (filters run on the device; group chats on the server)
  await msg(ca, { t: 'msg', sticker: 'cat-wave', id: 'm3' });
  assert.equal(cb.last('msg').sticker, 'cat-wave');
  await msg(cb, { t: 'react', id: 'm1', emoji: '❤️' });
  assert.equal(ca.last('react').emoji, '❤️');
  await msg(ca, { t: 'skip' });
  assert.ok(cb.last('peer_left'));
});

test('mutual friend add, then friend relay without storing messages', async () => {
  const { ca, cb } = await pair(dev(4), dev(5));
  await msg(ca, { t: 'friend_add' });
  assert.ok(cb.last('friend_asked'));
  await msg(cb, { t: 'friend_add' });
  const fa = ca.last('friend_added');
  assert.match(fa.friend, /^[0-9a-f]{24}$/);
  const A = await open('/ws/friend', { device: dev(4) }), B = await open('/ws/friend', { device: dev(5) });
  await msg(A, { t: 'friend_msg', to: fa.friend, text: 'hi friend', id: 'f1' });
  assert.equal(B.last('friend_msg').text, 'hi friend');
  assert.equal(A.last('friend_sent').status, 'delivered');
  const dump = JSON.stringify(store.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().flatMap(({ name }) => store.db.prepare(`SELECT * FROM ${name}`).all()));
  assert.ok(!dump.includes('hi friend'));
});

test('3 reports from different people suspend; the suspended device is refused', async () => {
  const target = dev(6);
  for (const r of [dev(7), dev(8), dev(9)]) {
    const { ca, cb } = await pair(target, r);
    await msg(ca, { t: 'msg', text: 'rude ' + r.slice(-3), id: 'x' });
    await msg(cb, { t: 'report', reason: 'harassment', transcript: [{ mine: false, text: 'rude ' + r.slice(-3), at: Date.now() }] });   // sent by the reporter's device
    assert.equal(cb.last('reported').saved, true);
  }
  const again = await open('/ws/match', { device: target });
  assert.equal(again.frames[0].t, 'banned');
  const adm = await hub.http('GET', '/admin/reports', new URLSearchParams(), {}, { authorization: 'Bearer admin-x' }, '1.1.1.1', 'h');
  assert.equal(adm.body.reports.filter((r) => r.transcript.some((l) => l.text.startsWith('rude'))).length, 3);
  assert.equal((await hub.http('GET', '/admin/overview', new URLSearchParams(), {}, {}, '1.1.1.1', 'h')).status, 401);
});

test('rooms shard at 1,500; groups: owner kicks/closes, slow mode', async () => {
  const name = 'r:everyone#1', r = hub.room(name);
  for (let i = 0; i < 1500; i++) r.socks.add({ meta: { who: { pub: 'p' + i } }, send() {} });
  old(dev(10));
  const s = await open('/ws/room/everyone', { device: dev(10) });
  assert.equal(s.last('joined').label, 'Everyone #2');
  r.socks.clear();
  old(dev(11)); old(dev(12));
  const g = await hub.http('POST', '/api/group', new URLSearchParams(), { device: dev(11), age: 18, title: 'Exam prep' }, {}, '2.2.2.2', 'h');
  const owner = await open('/ws/group/' + g.body.id, { device: dev(11), owner: g.body.ownerToken });
  assert.equal(owner.last('joined').owner, true);
  const m = await open('/ws/group/' + g.body.id, { device: dev(12), code: g.body.code });
  await msg(m, { t: 'msg', text: 'one', id: 'a' });
  await msg(m, { t: 'msg', text: 'two', id: 'b' });
  assert.equal(m.last('blocked').reason, 'slow_mode');
  await msg(owner, { t: 'kick', target: m.last('joined').you.pub });
  assert.ok(m.last('kicked'));
  await msg(owner, { t: 'close_group' });
  const late = await open('/ws/group/' + g.body.id, { device: dev(12) });
  assert.equal(late.frames[0].code, 'group_closed');
});

test('health and config say "oracle" and protocol 1', async () => {
  const h = await hub.http('GET', '/health', new URLSearchParams(), {}, {}, '1.1.1.1', 'ws.example');
  assert.deepEqual([h.body.ok, h.body.backend, h.body.proto], [true, 'oracle', 1]);
  const c = await hub.http('GET', '/config', new URLSearchParams(), {}, {}, '1.1.1.1', 'ws.example');
  assert.equal(c.body.ws, 'wss://ws.example');
});

test('replies, Seen, "Talk again" and ratings (same as the worker)', async () => {
  const { fa, fb, ca, cb } = await pair(dev(20), dev(21));
  await msg(ca, { t: 'msg', text: 'first', id: 'q1' });
  await msg(cb, { t: 'msg', text: 'answer', id: 'q2', re: 'q1' });
  assert.equal(ca.last('msg').re, 'q1');
  await msg(ca, { t: 'read', id: 'q2' });
  assert.equal(cb.last('read').id, 'q2');
  await msg(cb, { t: 'react', id: 'q1', emoji: '🔥' });
  assert.equal(cb.last('error').code, 'bad_reaction');
  const rate = (device, f, up) => hub.http('POST', '/api/rate', new URLSearchParams(), { device, age: 18, chat: f.chat, token: f.token, up }, {}, '9.9.9.9', 'h');
  assert.equal((await rate(dev(21), fb, false)).status, 410);   // still running
  await msg(ca, { t: 'leave' });
  assert.ok(cb.last('peer_left'));
  assert.equal((await rate(dev(21), fb, false)).status, 200);
  assert.equal((await rate(dev(21), fb, true)).status, 409);    // once per chat
  const bad = await open('/ws/match', { device: dev(22), again: fa.chat, token: fa.token });
  assert.equal(bad.frames[0].code, 'bad_token');
  const a = await open('/ws/match', { device: dev(20), again: fa.chat, token: fa.token });
  assert.equal(a.last('again_waiting').ms, 60000);
  const b = await open('/ws/match', { device: dev(21), again: fb.chat, token: fb.token });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(a.last('matched').chat, b.last('matched').chat);
  assert.notEqual(a.last('matched').chat, fa.chat);
  assert.equal(a.last('matched').again, true);
});

test('a dropped 1-to-1 socket resumes (peer_away → peer_here), no "Stranger left"', async () => {
  const { fa, ca, cb } = await pair(dev(40), dev(41));
  ca.close(1000);
  assert.ok(cb.last('peer_away'));
  assert.equal(cb.last('peer_left'), undefined);
  await msg(cb, { t: 'msg', text: 'hello?', id: 'h1' });
  assert.equal(cb.last('sent').queued, true);
  const back = await open('/ws/chat/' + fa.chat, { device: dev(40), token: fa.token });
  assert.equal(back.last('chat_ready').peerHere, true);
  assert.equal(back.last('msg').text, 'hello?');   // handed over on resume
  assert.ok(cb.last('peer_here'));
  await msg(back, { t: 'msg', text: 'back again', id: 'h2' });
  assert.equal(cb.last('msg').text, 'back again');
});

test('group chat history is stored for 24 h: B joins after everyone left and sees the messages', async () => {
  old(dev(50)); old(dev(51));
  const a = await open('/ws/room/music', { device: dev(50) });
  for (let i = 1; i <= 5; i++) await msg(a, { t: 'msg', text: 'song ' + i, id: 'sg' + i });
  a.close(1000);
  hub.flushRooms();   // the room empties: memory is cleared
  const b = await open('/ws/room/music', { device: dev(51) });
  const h = b.last('joined').history.filter((l) => /^song/.test(l.text)).map((l) => l.text);
  assert.deepEqual(h, ['song 1', 'song 2', 'song 3', 'song 4', 'song 5']);
  assert.equal(b.last('joined').keepHours, 24);
});

test('Mask IDs: made on first visit, renamed under the rules, shown after friends, Add by Mask ID', async () => {
  const api = (path, body) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, '7.7.7.7', 'h');
  const m = (await api('/api/mask', { device: dev(30) })).body.mask;
  assert.match(m.id, /^[A-Za-z]+#\d{4}$/);
  assert.equal((await api('/api/mask', { device: dev(30) })).body.mask.id, m.id);
  assert.equal((await api('/api/mask/update', { device: dev(30), name: 'BigFuckFan' })).body.error, 'mask_language');
  const r = (await api('/api/mask/update', { device: dev(30), name: 'BlueMango', avatar: 'owl', color: 2 })).body;
  assert.deepEqual([r.mask.id, r.mask.avatar, r.mask.color], ['BlueMango#' + m.num, 'owl', 2]);
  assert.equal((await api('/api/mask/update', { device: dev(30), bio: 'x'.repeat(61) })).body.error, 'bio_length');
  assert.equal((await api('/api/mask/update', { device: dev(30), bio: ' rain  and tea ' })).body.mask.bio, 'rain and tea');
  assert.deepEqual((await api('/api/mask/peek', { device: dev(33), mask: 'bluemango#' + m.num })).body.card, { id: 'BlueMango#' + m.num, avatar: 'owl', color: 2, bio: 'rain and tea', code: m.code, handle: m.code });
  const { fa, ca, cb } = await pair(dev(30), dev(31));
  assert.equal(fa.peer.nick, undefined);
  await msg(ca, { t: 'friend_add' }); await msg(cb, { t: 'friend_add' });
  assert.equal(cb.last('friend_added').nick, 'BlueMango#' + m.num);
  old(dev(32));
  const C = await open('/ws/friend', { device: dev(32) });
  await msg(C, { t: 'friend_req', mask: 'bluemango#' + m.num });
  assert.equal(C.last('friend_req_sent').mask, 'bluemango#' + m.num);
  await msg(C, { t: 'friend_req', mask: 'Nobody#1111' });
  assert.equal(C.last('error').code, 'mask_not_found');
});

test('private groups (same as the worker): invite a friend → bell → Join → member; no code → not_member; 10 invites an hour', async () => {
  const api = (path, body) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, '8.8.4.4', 'h');
  const g = (await api('/api/group', { device: dev(60), title: 'Study', icon: '📚' })).body;
  assert.ok(g.code);
  old(dev(61));
  const A = await open('/ws/friend', { device: dev(61) });
  const fa = A.last('friends');
  assert.equal((await api('/api/group/invite', { device: dev(60), group: g.id, to: fa.you.friend })).body.ok, true);
  const inv = A.last('notice_item');
  assert.equal(inv.kind, 'group_invite'); assert.equal(inv.icon, '📚');
  await msg(A, { t: 'group_respond', group: g.id, id: inv.id, join: true });
  assert.equal(A.last('group_answer').joined, true);
  const ga = await open('/ws/group/' + g.id, { device: dev(61) });
  assert.equal(ga.last('joined').members, 2);
  const ge = await open('/ws/group/' + g.id, { device: dev(62) });
  assert.equal(ge.last('error').code, 'not_member');
  let ok = 0;
  for (let i = 0; i < 12; i++) if ((await api('/api/group/invite', { device: dev(60), group: g.id, mask: 'Ghost' + i + '#1234' })).body.error !== 'invite_limit') ok++;
  assert.equal(ok, 9);   // 1 invite already sent above
});

test('"My anonymous link" (same as the worker): off by default, accept → normal match, decline, off sends visitors away, a note when away', async () => {
  const api = (path, body) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, '8.8.4.5', 'h');
  const PK = 'B' + 'a'.repeat(86), O = dev(80), V = dev(81), W = dev(82);
  for (const d of [O, V, W]) old(d);
  const mask = (await api('/api/mask', { device: O })).body.mask.id, link = mask.replace('#', '-');
  const F = await open('/ws/friend', { device: O });
  const ask = (d, kid) => open('/ws/match', { device: d, knock: link, kid, pk: PK });
  assert.equal((await ask(V, 'knockid0001')).frames[0].t, 'knock_off');
  await msg(F, { t: 'settings', link: true });
  assert.equal((await ask(O, 'knockid0002')).last('error').code, 'mask_is_you');
  const v = await ask(V, 'knockid0003');
  assert.ok(v.last('knock_waiting').ms > 0);
  assert.equal(F.last('knock').id, 'knockid0003'); assert.equal(F.last('knock').nick, undefined);
  assert.equal((await open('/ws/match', { device: W, answer: 'knockid0003', pk: PK })).last('knock_gone').t, 'knock_gone');   // not their door
  const a = await open('/ws/match', { device: O, answer: 'knockid0003', pk: PK });
  assert.equal(a.last('matched').chat, v.last('matched').chat); assert.equal(v.last('matched').knock, true); assert.equal(v.last('matched').peerPk, PK);
  assert.ok((await ask(V, 'knockid0004')).last('knock_wait').ms > 0);
  const w = await ask(W, 'knockid0005');
  await msg(F, { t: 'knock_decline', id: 'knockid0005' });
  assert.ok(w.last('knock_no'));
  old(dev(83)); old(dev(84));
  const x = await ask(dev(83), 'knockid0006');
  await msg(F, { t: 'settings', link: false });
  assert.ok(x.last('knock_off'));
  await msg(F, { t: 'settings', link: true });
  F.close(1000);
  const y = await ask(dev(84), 'knockid0007'); y.close(1000);
  let back = (await open('/ws/friend', { device: O })).last('friends');
  assert.equal(back.link, true);   // the page closed without notifications: kept for the grace minute (shown as away), then missed
  assert.deepEqual(back.knocks.map((k) => [k.id, k.away, k.push]), [['knockid0007', true, false]]);
  const e = hub.doors.get(back.you.friend).pend.get('knockid0007');
  assert.equal(e.missAt - e.away, KNOCK.graceMs);
  e.missAt = hub.now() - 1; hub.knockTimer(back.you.friend, e); await new Promise((r) => setTimeout(r, 60));
  back = (await open('/ws/friend', { device: O })).last('friends');
  assert.deepEqual(back.knocks, []);
  assert.deepEqual(back.notices.map((n) => n.kind), ['knock_missed']);
});

test('link requests stay open (Dec 2026): Cancel → gone, not missed; a visitor with notifications leaves → Accept makes a saved chat + pings them; their page coming back opens it', async () => {
  const api = (path, body) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, '8.8.4.6', 'h');
  const PK = 'B' + 'a'.repeat(86), O = dev(90), V = dev(91), W = dev(92);
  for (const d of [O, V, W]) old(d);
  const mask = (await api('/api/mask', { device: O })).body.mask.id, link = mask.replace('#', '-');
  const F = await open('/ws/friend', { device: O }); await msg(F, { t: 'settings', link: true });
  const ask = (d, kid) => open('/ws/match', { device: d, knock: link, kid, pk: PK });
  const c = await ask(W, 'knockid0101');
  await msg(c, { t: 'knock_cancel' });
  assert.ok(c.last('knock_cancelled'));
  assert.equal(F.last('knock_gone').id, 'knockid0101'); assert.equal(F.last('knock_gone').missed, undefined);
  const vs = (await open('/ws/friend', { device: V })).last('friends').you.friend;
  hub.store.setKv(vs, 'pushes', JSON.stringify({ legacy: { endpoint: 'https://push.invalid/x', keys: { p256dh: 'x', auth: 'y' } } }));   // the visitor turned notifications on
  const v = await ask(V, 'knockid0102'); assert.ok(v.last('knock_waiting'));
  v.close(1000); await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual([F.last('knock').id, F.last('knock').away, F.last('knock').push], ['knockid0102', true, true]);
  const a = await open('/ws/match', { device: O, answer: 'knockid0102', pk: PK });
  const lc = a.last('knock_saved').lc; assert.match(lc, /^[a-z0-9]{24}$/);
  assert.equal(F.last('knock_gone').id, 'knockid0102');
  assert.ok((await open('/ws/friend', { device: V })).last('friends').lconvs.some((x) => x.id === lc));   // the visitor's saved chat
  assert.equal((await ask(V, 'knockid0102')).last('knock_saved').lc, lc);   // their page comes back: that chat, not a new request
  const back = (await open('/ws/friend', { device: O })).last('friends');
  assert.deepEqual(back.knocks, []); assert.ok(!back.notices.some((n) => n.id === 'kmknockid0101'));
});

test('Groups 2.0 (same as the worker): public join without a code, /groups never lists private, name check, 5 a day, owner tools, 3 reports hide, admin restores, resting', async () => {
  const post = (path, body, ip = '7.7.7.7') => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, ip, 'h');
  const pubG = (await post('/api/group', { device: dev(300), title: 'ক্রিকেট আড্ডা', icon: '🏏', pub: true })).body;
  assert.equal(pubG.slug, 'kriket-adda'); assert.ok(pubG.tags.includes('cricket'));
  { const same = await post('/api/group', { device: dev(301), title: 'Kriket Adda', pub: true }, '7.7.7.8');   // Phase 3: one public group per name
    assert.equal(same.status, 409); assert.equal(same.body.error, 'name_taken'); assert.equal(same.body.group.slug, 'kriket-adda'); }
  assert.equal((await post('/api/group', { device: dev(301), title: 'ক্রিকেট আড্ডা ২', pub: true }, '7.7.7.8')).body.slug, 'kriket-adda-2');
  const priv = (await post('/api/group', { device: dev(302), title: 'Secret', pub: false }, '7.7.7.9')).body;
  old(dev(303));
  const j = await open('/ws/group/' + pubG.id, { device: dev(303) });
  assert.equal(j.last('joined').pub, true);
  assert.equal((await open('/ws/group/' + priv.id, { device: dev(304) })).last('error').code, 'not_member');
  const list = (await hub.http('GET', '/groups', new URLSearchParams(), {}, {}, '1.1.1.1', 'h')).body.groups;
  assert.equal(list.find((g) => g.id === pubG.id).online, 1);
  assert.ok(!list.some((g) => g.id === priv.id));
  const bad = await post('/api/group', { device: dev(305), title: 'call 01712345678' }, '7.7.7.10');
  assert.deepEqual([bad.status, bad.body.reason], [400, 'phone']);
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/group', { device: dev(306), title: 'G' + i }, '7.7.7.11')).body.ok, true);
  assert.equal((await post('/api/group', { device: dev(306), title: 'G6' }, '7.7.7.11')).body.error, 'too_many_groups');
  // contact filter in a public group
  const jpub = j.last('joined').you.pub;
  j.frames.length = 0; await msg(j, { t: 'msg', id: 'p1', text: 'my number 01712345678' });
  assert.equal(j.last('blocked').reason, 'phone');
  // owner tools
  old(dev(300));
  const own = await open('/ws/group/' + pubG.id, { device: dev(300) });
  assert.equal(own.last('joined').owner, true);
  await msg(own, { t: 'edit_group', title: 'Cricket adda', emoji: '🏆', vibe: 'BPL talk' });
  assert.equal(j.last('group_edited').title, 'Cricket adda');
  await msg(own, { t: 'msg', id: 'pin1', text: 'welcome' });
  await msg(own, { t: 'pin', id: 'pin1' }); assert.equal(j.last('pinned').pinned.text, 'welcome');
  await msg(own, { t: 'mute', target: jpub, on: true }); assert.equal(j.last('muted').on, true);
  await new Promise((r) => setTimeout(r, 3100));
  await msg(j, { t: 'msg', id: 'm2', text: 'hi' }); assert.equal(j.last('blocked').reason, 'muted_by_owner');
  // 3 reports from different devices → hidden; admin restores
  const r = []; for (let i = 0; i < 3; i++) { old(dev(310 + i)); r.push(await open('/ws/group/' + pubG.id, { device: dev(310 + i) })); }
  for (const s of r) await msg(s, { t: 'report', target: 'group', reason: 'spam' });
  assert.equal(r[2].last('group_closed').reason, 'hidden');
  assert.equal((await open('/ws/group/' + pubG.id, { device: dev(313) })).last('error').code, 'group_unavailable');
  const adm = await hub.http('GET', '/admin/groups', new URLSearchParams(), {}, { authorization: 'Bearer admin-x' }, '1.1.1.1', 'h');
  assert.equal(adm.body.groups.find((g) => g.id === pubG.id).hidden, true);
  await hub.http('POST', '/admin/group-hide', new URLSearchParams(), { id: pubG.id, on: false }, { authorization: 'Bearer admin-x' }, '1.1.1.1', 'h');
  assert.equal((await open('/ws/group/' + pubG.id, { device: dev(313) })).last('joined').pub, true);
  // resting: 8 quiet days → off the list; a message → back (with "back")
  const d = hub.dir.get(pubG.id); store.clearRoom('g:' + pubG.id); d.last = Date.now() - 8 * 86400000;
  assert.ok(!(await hub.http('GET', '/groups', new URLSearchParams(), {}, {}, '1.1.1.1', 'h')).body.groups.some((g) => g.id === pubG.id));
  await new Promise((res) => setTimeout(res, 3100));
  const own2 = await open('/ws/group/' + pubG.id, { device: dev(300) });   // (hiding closed every socket)
  await msg(own2, { t: 'msg', id: 'wake', text: 'back!' });
  const g2 = (await hub.http('GET', '/groups', new URLSearchParams(), {}, {}, '1.1.1.1', 'h')).body.groups.find((g) => g.id === pubG.id);
  assert.equal(g2.back, true);
});

test('Groups 2.0 Part 3 (same as the worker): ?ref= credits the inviter after 3 messages; same network or a stranger code never counts', async () => {
  const post = (path, body, ip) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, ip, 'h');
  const g = (await post('/api/group', { device: dev(400), title: 'Invite hub', pub: true }, '9.9.9.1')).body;
  for (const d of [400, 401, 402]) old(dev(d));
  const O = sock(); await hub.open('/ws/group/' + g.id, new URLSearchParams({ age: '18', device: dev(400) }), '9.9.9.1', O);
  const jo = O.last('joined');
  assert.match(jo.myref, /^r[0-9a-f]{12}$/); assert.equal(jo.wallGoal, 10);
  const twin = sock(); await hub.open('/ws/group/' + g.id, new URLSearchParams({ age: '18', device: dev(401), ref: jo.myref }), '9.9.9.1', twin);
  const I = sock(); await hub.open('/ws/group/' + g.id, new URLSearchParams({ age: '18', device: dev(402), ref: jo.myref }), '9.9.9.2', I);
  for (let i = 0; i < 3; i++) { if (i) await new Promise((r) => setTimeout(r, 3050)); await msg(I, { t: 'msg', id: 'hi' + i, text: 'hi ' + i }); }
  assert.deepEqual([O.last('invites').brought, O.last('invites').invited], [1, 1]);
  for (let i = 0; i < 3; i++) { if (i) await new Promise((r) => setTimeout(r, 3050)); await msg(twin, { t: 'msg', id: 'tw' + i, text: 'tw ' + i }); }
  assert.equal(O.frames.filter((f) => f.t === 'invites').length, 1);
  await msg(O, { t: 'members' });
  assert.equal(O.last('members').list.find((m) => m.pub === jo.you.pub).brought, 1);
});

test('no ghost matches (same as the worker): a searcher silent for 35+ s is closed and never matched', async () => {
  old(dev(500)); old(dev(501)); old(dev(502));
  const tag = 'ghost' + Math.random().toString(36).slice(2, 6);
  const G = await open('/ws/match', { device: dev(500), interests: tag }); await msg(G, { t: 'find', blocked: [] });
  G.meta.since = Date.now() - 60000; G.meta.heard = Date.now() - 60000;
  const B = await open('/ws/match', { device: dev(501), interests: tag }); await msg(B, { t: 'find', blocked: [] });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(G.closed, 4005); assert.equal(B.last('matched'), undefined);
  const C = await open('/ws/match', { device: dev(502), interests: tag }); await msg(C, { t: 'find', blocked: [] });
  for (let i = 0; i < 200 && !(B.last('matched') && C.last('matched')); i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(B.last('matched').chat, C.last('matched').chat);
});

test('group notifications (same as the worker): a member not in the group hears "N new messages" on their friend socket, at most every 2 minutes', async () => {
  const post = (path, body, ip) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, ip, 'h');
  for (const d of [600, 601]) old(dev(d));
  const g = (await post('/api/group', { device: dev(600), title: 'Notify hub', icon: '🔔', pub: true }, '6.6.6.1')).body;
  const A = await open('/ws/group/' + g.id, { device: dev(600) }), B = await open('/ws/group/' + g.id, { device: dev(601) });
  A.close(1000);
  const F = await open('/ws/friend', { device: dev(600) });
  await msg(B, { t: 'msg', id: 'h1', text: 'anyone?' });
  assert.deepEqual([F.last('group_activity').group, F.last('group_activity').n, F.last('group_activity').title], [g.id, 1, 'Notify hub']);
  await new Promise((r) => setTimeout(r, 3100));
  await msg(B, { t: 'msg', id: 'h2', text: 'hello?' });
  assert.equal(F.frames.filter((f) => f.t === 'group_activity').length, 1);
});

test('Phase 1.4 (same as the worker): re-entering the same group from the same phone never adds a member or an online person; Active today = unique writers', async () => {
  const post = (path, body, ip) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, ip, 'h');
  const g = (await post('/api/group', { device: dev(410), title: 'Unique hub', pub: true }, '9.9.8.1')).body;
  for (const d of [410, 411, 412]) old(dev(d));
  const O = await open('/ws/group/' + g.id, { device: dev(410) });
  const A = await open('/ws/group/' + g.id, { device: dev(411) });
  assert.deepEqual([A.last('joined').members, A.last('joined').count, A.last('joined').today], [2, 2, 0]);
  let again;
  for (let i = 0; i < 3; i++) { again = await open('/ws/group/' + g.id, { device: dev(411), resume: '1' }); assert.deepEqual([again.last('joined').members, again.last('joined').count], [2, 2]); }
  await msg(again, { t: 'msg', id: 'u1', text: 'hi all' });
  const B = await open('/ws/group/' + g.id, { device: dev(412) });
  assert.deepEqual([B.last('joined').members, B.last('joined').count, B.last('joined').today], [3, 3, 1]);
  hub.flushRooms();
  const st = B.last('room_state');
  assert.deepEqual([st.count, st.members, st.today], [3, 3, 1]);
  for (const s of [O, A, B, again]) s.close(1000);
});

test('Phase 2.3 (same as the worker): @mention / reply reach an away member at once with the last message; batched push 2 h, quiet hours, 2-day "come back"', async () => {
  const post = (path, body, ip) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, ip, 'h');
  const g = (await post('/api/group', { device: dev(420), title: 'Mention hub', pub: true }, '9.9.7.1')).body;
  for (const d of [420, 421]) old(dev(d));
  const A = await open('/ws/group/' + g.id, { device: dev(420) }); const me = A.last('joined').you;
  const B = await open('/ws/group/' + g.id, { device: dev(421) });
  await msg(A, { t: 'msg', id: 'hm0', text: 'mine' });
  A.close(1000);
  const F = await open('/ws/friend', { device: dev(420) });
  await msg(B, { t: 'msg', id: 'hm1', text: 'kemon aso' });
  assert.equal(F.last('group_activity').last.text, 'kemon aso');
  await new Promise((r) => setTimeout(r, 3050));
  await msg(B, { t: 'msg', id: 'hm2', text: 'hi @' + me.nick });
  assert.equal(F.last('group_activity').mention, 'mention');
  await new Promise((r) => setTimeout(r, 3050));
  await msg(B, { t: 'msg', id: 'hm3', text: 'ha', re: 'hm0' });
  assert.equal(F.last('group_activity').mention, 'reply');
  F.close(1000); B.close(1000);
  const fk = 'push-rules-hub', noon = Date.UTC(2026, 11, 28, 6), night = Date.UTC(2026, 11, 27, 21);
  const realPush = hub.pushTo; hub.pushTo = async () => 'pushed';
  hub.store.setKv(fk, 'seen', String(noon - 3600000));
  const a = { group: 'hX', title: 'আড্ডা', icon: '💬', n: 5 };
  assert.equal(hub.groupActivity(fk, a, noon), 'push');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(hub.groupActivity(fk, a, noon + 3600000), 'throttled');
  assert.equal(hub.groupActivity(fk, { ...a, group: 'hY' }, night), 'quiet');
  assert.equal(hub.groupActivity(fk, { ...a, group: 'hY', mention: 'mention' }, night), 'mention');
  hub.store.setKv(fk, 'seen', String(noon - 3 * 86400000));
  assert.equal(hub.groupActivity(fk, { ...a, group: 'hZ' }, noon), 'reengaged');
  assert.equal(hub.groupActivity(fk, { ...a, group: 'hW' }, noon + 86400000), 'throttled');
  hub.pushTo = realPush;
});

test('saved link chats (same as the worker\'s LinkChatDO): saved for both, history after leaving, unread, delete + block', async () => {
  const api = (path, body) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, '8.8.4.6', 'h');
  const PKO = 'B' + 'o'.repeat(86), PKV = 'B' + 'v'.repeat(86), O = dev(190), V = dev(191), X = dev(192);
  for (const d of [O, V, X]) old(d);
  const mask = (await api('/api/mask', { device: O })).body.mask.id, link = mask.replace('#', '-');
  const F = await open('/ws/friend', { device: O }); await msg(F, { t: 'settings', link: true });
  const VF = await open('/ws/friend', { device: V });
  const v = await open('/ws/match', { device: V, knock: link, kid: 'lcknock0001', pk: PKV });
  const a = await open('/ws/match', { device: O, answer: 'lcknock0001', pk: PKO });
  const id = a.last('matched').lc;
  assert.equal(v.last('matched').lc, id); assert.match(id, /^[a-z0-9]{24}$/);
  assert.equal(F.last('lconv').role, 'o'); assert.equal(typeof F.last('lconv').peer.alias, 'number'); assert.equal(F.last('lconv').peer.nick, undefined);
  assert.equal(VF.last('lconv').role, 'v'); assert.equal(VF.last('lconv').peer.nick, mask);
  const E = (i) => ({ t: 'lmsg', id: 'hmsg' + i, e: 'Q' + 'x'.repeat(30) + i, n: 100 + i, s: 'saltsaltsaltsalt' });
  const co = await open('/ws/lchat/' + id, { device: O }), cv = await open('/ws/lchat/' + id, { device: V });
  assert.equal(co.last('lc_open').peerPk, PKV); assert.equal(cv.last('lc_open').role, 'v');
  await msg(cv, E(1)); assert.equal(co.last('lmsg').id, 'hmsg1'); assert.equal(cv.last('lack').id, 'hmsg1');
  await msg(cv, { t: 'lmsg', id: 'plain', text: 'hi' }); assert.equal(cv.last('lerr').code, 'bad');
  co.close(1000); F.close(1000);
  await msg(cv, E(2));
  const F2 = await open('/ws/friend', { device: O });
  assert.equal(F2.last('friends').lconvs.find((c) => c.id === id).unread, 1);
  const co2 = await open('/ws/lchat/' + id, { device: O });
  assert.deepEqual(co2.last('lc_open').hist.map((m) => [m.id, m.mine]), [['hmsg1', false], ['hmsg2', false]]);
  assert.equal(F2.last('lconv').unread, 0);
  assert.equal((await open('/ws/lchat/' + id, { device: X })).last('lgone').why, 'deleted');
  await msg(co2, { t: 'ldelete', block: true });
  assert.equal(cv.last('lgone').why, 'theirs'); assert.equal(VF.last('lconv').gone, true);
  assert.equal(F2.last('friends').lconvs.length, 1);   // (the hello frame was before)
  assert.equal((await open('/ws/lchat/' + id, { device: V })).last('lgone').t, 'lgone');
  const again = await open('/ws/match', { device: V, knock: link, kid: 'lcknock0002', pk: PKV });
  assert.ok(again.last('knock_off'));   // blocked: the link looks off to them
});

test('✏️ private nicknames (same rules as the worker): my own account only, newest edit wins, abuse / too long / bad key refused', async () => {
  const P = (device, b) => hub.http('POST', '/api/nicks', new URLSearchParams(), { device, age: 18, ...b }, {}, '7.7.7.7', 'h');
  const key = 'lc:' + 'b2'.repeat(12);
  assert.equal((await P(dev(901), { op: 'set', key, name: ' Rafi  😄', at: Date.now() - 1000 })).body.ok, true);
  await P(dev(901), { op: 'set', key, name: 'Older', at: Date.now() - 9000 });
  assert.equal((await P(dev(901), { op: 'get' })).body.nicks[key].n, 'Rafi 😄');
  assert.deepEqual((await P(dev(902), { op: 'get' })).body.nicks, {});
  assert.equal((await P(dev(901), { op: 'set', key, name: 'fuck you' })).body.error, 'abuse');
  assert.equal((await P(dev(901), { op: 'set', key, name: 'x'.repeat(31) })).body.error, 'bad');
  assert.equal((await P(dev(901), { op: 'set', key: 'nope', name: 'Rafi' })).body.error, 'bad');
});

test('🔒 end-to-end encrypted 💌 (same as the worker): owner key → sender gets it → only the sealed blob is stored; old plain text sealed later; report = the device text', async () => {
  const api = (path, body) => hub.http('POST', path, new URLSearchParams(), { age: 18, ...body }, {}, '8.8.4.9', 'h');
  const O = dev(95), V = dev(96); for (const d of [O, V]) old(d);
  const code = (await api('/api/mask', { device: O })).body.mask.code;
  const F = await open('/ws/friend', { device: O }); await msg(F, { t: 'settings', link: true });
  const pub = 'B' + 'q'.repeat(86), kid = pub.slice(1, 17);
  const sealed = (ct) => JSON.stringify({ v: 1, epk: 'B' + 'e'.repeat(86), ct: ct.repeat(60), w: { [kid]: 'w'.repeat(80) } });
  assert.deepEqual((await api('/api/amsg/to', { device: V, link: code })).body.keys, []);
  assert.equal((await api('/api/amsg/send', { device: V, link: code, text: 'old app hello' })).body.ok, true);
  assert.deepEqual((await api('/api/amsg/key', { device: O, pub })).body.keys.map((k) => k.pub), [pub]);
  assert.deepEqual((await api('/api/amsg/to', { device: V, link: code })).body.keys, [pub]);
  assert.equal((await api('/api/amsg/send', { device: V, link: code, e: '{"v":1}' })).body.error, 'bad');
  assert.equal((await api('/api/amsg/send', { device: V, link: code, e: sealed('ab') })).body.ok, true);
  const list = (await api('/api/amsg/list', { device: O })).body;
  const s = list.messages.find((m) => m.e), p = list.messages.find((m) => m.text === 'old app hello');
  assert.equal(s.e, sealed('ab')); assert.equal(s.text, undefined);
  assert.equal((await api('/api/amsg/act', { device: O, id: p.id, action: 'seal', e: sealed('cd') })).body.ok, true);
  assert.ok(!JSON.stringify((await api('/api/amsg/list', { device: O })).body).includes('old app hello'));
  assert.equal((await api('/api/amsg/act', { device: O, id: s.id, action: 'report', text: 'device sent words' })).body.ok, true);
  const adm = await hub.http('GET', '/admin/reports', new URLSearchParams(), {}, { authorization: 'Bearer admin-x' }, '1.1.1.1', 'h');
  assert.ok(JSON.stringify(adm.body).includes('device sent words'));
});
