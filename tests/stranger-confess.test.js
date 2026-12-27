// Midnight Confession engine: window timing (Asia/Dhaka), no auto-posting (drafts stay on the device), lifespan, limits, safety, anonymity.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { DatabaseSync } from 'node:sqlite';
import { ConfessEngine, windowState, nightOf, selfHarm, checkConfessText, nameWarning, CONFESS } from '../stranger-core/confess.js';

const mk = () => { const db = new DatabaseSync(':memory:'); return new ConfessEngine({ all: (s, ...a) => db.prepare(s).all(...a), run: (s, ...a) => { db.prepare(s).run(...a); } }); };
// 2026-12-27 00:00:00 BD = 2026-12-26 18:00:00 UTC
const MID = Date.UTC(2026, 11, 26, 18, 0, 0);
const at = (h, m, s = 0, day = 0) => MID + day * 86400000 + ((h * 60 + m) * 60 + s) * 1000;
const P = (text = 'আজ একটা কথা বলি, কেউ জানে না।') => ({ tpl: 'rain', size: 22, text, now: true });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok -', name); };

ok('window: 12:00:00 open, 12:29:59 open, 12:30:00 open (grace), 12:30:01 closed, 23:59:59 closed', () => {
  assert.equal(windowState(at(0, 0, 0)).open, true);
  assert.equal(windowState(at(0, 29, 59)).open, true);
  assert.equal(windowState(at(0, 30, 0)).open, true);
  assert.equal(windowState(at(0, 30, 1)).open, false);
  assert.equal(windowState(at(23, 59, 59)).open, false);
  assert.equal(nightOf(at(0, 10)), '2026-12-27');
  assert.equal(windowState(at(13, 0)).opensAt, at(0, 0, 0, 1));
});
ok('/c/<id> card: the poster only (no counts, device or alias of others); hidden / under review / junk ids → null', () => {
  const e = mk();
  const id = e.post('d1', 'i', P(), at(0, 5)).post.id;
  const c = e.publicPost(id);
  assert.deepEqual(Object.keys(c).sort(), ['alias', 'at', 'id', 'size', 'text', 'tpl']);
  assert.equal(c.text, P().text);
  e.db.run('UPDATE cpost SET review = 1 WHERE id = ?', id); assert.equal(e.publicPost(id), null);
  e.db.run('UPDATE cpost SET review = 0, hidden = 1 WHERE id = ?', id); assert.equal(e.publicPost(id), null);
  assert.equal(e.publicPost("x' OR 1=1 --"), null);
});
ok('server: a post at 12:30:01 BD is rejected (closed), at 12:29:59 accepted', () => {
  const e = mk();
  assert.equal(e.post('d1', 'i', P(), at(0, 29, 59)).ok, true);
  const r = e.post('d2', 'i', P(), at(0, 30, 1));
  assert.equal(r.ok, false); assert.equal(r.error, 'closed');
});
ok('no auto-posting: outside the window the server refuses (even with schedule: true); an old queued row is dropped, never published', () => {
  const e = mk();
  const r = e.post('d1', 'i', { tpl: 'love', size: 22, text: 'রাতে পোস্ট হবে', schedule: true }, at(21, 0));
  assert.equal(r.ok, false); assert.equal(r.error, 'closed');
  // a row left in the old queue table (from before the change) never reaches the wall
  e.db.run('INSERT INTO cqueue (id, night, tpl, size, text, allow_msg, selfharm, at, dev, iph, owner) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', 'q1', '2099-01-01', 'love', 22, 'পুরনো সারি', 0, 0, at(21, 0), 'd2', 'i', '');
  const w = e.wall('x', at(0, 0, 5, 1));
  assert.equal(w.posts.length, 0); assert.equal(w.scheduled, undefined);
  assert.equal(e.n('SELECT COUNT(*) FROM cqueue'), 0);
});
ok('limit: 2 per device per night', () => {
  const e = mk();
  assert.ok(e.post('d', 'i', P('এক'), at(0, 1)).ok);
  assert.ok(e.post('d', 'i', P('দুই'), at(0, 2)).ok);
  assert.equal(e.post('d', 'i', P('তিন'), at(0, 3)).error, 'limit');
});
ok('lifespan: the old batch stays all day, goes when the next night posts; empty night keeps it; 7-day cap', () => {
  const e = mk();
  e.post('a', 'i', P('প্রথম রাত'), at(0, 5));
  assert.equal(e.wall('x', at(18, 0)).posts.length, 1);
  assert.equal(e.wall('x', at(18, 0, 0, 1)).posts.length, 1);   // night 2: no posts → still there
  e.post('b', 'i', P('তৃতীয় রাত'), at(0, 5, 0, 2));
  const w = e.wall('x', at(1, 0, 0, 2));
  assert.deepEqual(w.posts.map((p) => p.text), ['তৃতীয় রাত']);
  assert.equal(e.wall('x', at(1, 0, 0, 10)).posts.length, 0);   // older than 7 days
});
ok('anonymity: no device in answers, an alias that is not the mask, yours only for the writer', () => {
  const e = mk();
  e.post('dev-secret', 'i', { ...P(), allowMsg: true }, at(0, 5));
  const w1 = e.wall('dev-secret', at(0, 6)), w2 = e.wall('other', at(0, 6));
  assert.ok(!JSON.stringify(w2).includes('dev-secret'));
  assert.equal(w1.posts[0].yours, true); assert.equal(w2.posts[0].yours, false);
  assert.ok(w2.posts[0].alias.length > 2);
});
ok('reactions toggle; আমিও counts; 10 per 10 s', () => {
  const e = mk(); e.post('a', 'i', P(), at(0, 5));
  const id = e.wall('x', at(0, 6)).posts[0].id;
  assert.equal(e.react('x', id, 'amio', at(0, 6)).counts.amio, 1);
  assert.equal(e.react('x', id, 'amio', at(0, 6, 1)).counts.amio, 0);
  for (let i = 0; i < 10; i++) e.react("x", id, i % 2 ? "hug" : "love", at(0, 7, i % 9));
  assert.equal(e.react('x', id, 'fire', at(0, 7, 9)).error, 'slow_down');
});
ok('comments: one level deep, per-thread aliases, author marked, 30/h', () => {
  const e = mk(); e.post('a', 'i', P(), at(0, 5));
  const id = e.wall('x', at(0, 6)).posts[0].id;
  const c1 = e.comment('x', id, { text: 'তুমি একা না' }, at(0, 6)).comment;
  const c2 = e.comment('y', id, { text: 'হ্যাঁ', parent: c1.id }, at(0, 7)).comment;
  const c3 = e.comment('a', id, { text: 'ধন্যবাদ', parent: c2.id }, at(0, 8)).comment;
  assert.equal(c3.parent, c1.id); assert.equal(c3.author, true);
  assert.notEqual(c1.alias, c2.alias);
  assert.equal(e.comment('x', id, { text: 'আবার' }, at(0, 9)).comment.alias, c1.alias);
  for (let i = 0; i < 29; i++) e.comment('z', id, { text: 'মন্তব্য ' + i }, at(0, 10, i));
  assert.equal(e.comment('z', id, { text: 'আরেকটা' }, at(0, 11)).error, undefined);
  assert.equal(e.comment('z', id, { text: 'শেষ' }, at(0, 12)).error, 'slow_down');
});
ok('safety: phone, link, handle blocked; self-harm detected; name+institution warning', () => {
  assert.equal(checkConfessText('call 01712345678').error, 'contact');
  assert.equal(checkConfessText('see www.example.com').error, 'contact');
  assert.equal(checkConfessText('insta @rahul_99').error, 'contact');
  assert.equal(checkConfessText('a'.repeat(401)).error, 'long');
  assert.ok(selfHarm('আর বাঁচতে চাই না')); assert.ok(selfHarm('I want to die')); assert.ok(!selfHarm('ভালো আছি'));
  assert.ok(nameWarning('ভিকারুননিসা স্কুলের রাহুল আমাকে')); assert.ok(!nameWarning('স্কুলে যেতে ভালো লাগে না'));
});
ok('self-harm posters: no private messages, mocking comments refused, flagged for review', () => {
  const e = mk(); const r = e.post('a', 'i', { ...P('মরতে চাই, আর পারছি না'), allowMsg: true }, at(0, 5));
  assert.equal(r.selfharm, true);
  const p = e.wall('x', at(0, 6)).posts[0];
  assert.equal(p.canMsg, false);
  assert.equal(e.comment('x', p.id, { text: 'হাহা 😂' }, at(0, 6)).error, 'gentle');
  assert.equal(e.reviewQueue().length, 1);
});
ok('reports: 3 distinct devices hide it; the writer still sees it; admin approve brings it back', () => {
  const e = mk(); e.post('a', 'i', P(), at(0, 5));
  const id = e.wall('x', at(0, 6)).posts[0].id;
  e.report('r1', id, 'spam'); e.report('r1', id, 'spam'); e.report('r2', id, 'harass');
  assert.equal(e.wall('x', at(0, 7)).posts.length, 1);
  e.report('r3', id, 'other');
  assert.equal(e.wall('x', at(0, 7)).posts.length, 0);
  assert.equal(e.wall('a', at(0, 7)).posts.length, 1);
  e.adminAct(id, 'approve');
  assert.equal(e.wall('x', at(0, 8)).posts.length, 1);
});
ok('messages: only if allowed, max 5 threads', () => {
  const e = mk(); e.post('a', 'i', { ...P(), allowMsg: true }, at(0, 5), 'friendkey-a');
  const id = e.wall('x', at(0, 6)).posts[0].id;
  assert.equal(e.messageThread('m0', id).owner, 'friendkey-a');
  for (let i = 0; i < 5; i++) assert.ok(e.messageThread('m' + i, id).ok);
  assert.ok(e.messageThread('m0', id).ok);   // the same person again: same thread
  assert.equal(e.messageThread('m9', id).error, 'threads_full');
  assert.ok(!('authorDev' in e.wall('x', at(0, 7)).posts[0]));
});
ok('wall order: fewer views rise higher on average', () => {
  const e = mk();
  for (let i = 0; i < 4; i++) e.post('d' + i, 'i', P('পোস্ট ' + i), at(0, 5));
  const ids = e.wall('x', at(0, 6)).posts.map((p) => p.id);
  // give the first post many views
  for (let i = 0; i < 300; i++) e.db.run('UPDATE cpost SET views = views + 1 WHERE id = ?', ids[0]);
  let top = 0; for (let i = 0; i < 200; i++) if (e.wall('x', at(0, 7)).posts[0].id === ids[0]) top++;
  assert.ok(top < 30, 'a much-seen poster is rarely first: ' + top);
});
ok('reminders: taken once; summary counts real posters only', () => {
  const e = mk(); e.remind('f1'); e.remind('f2'); e.remind('f2', false);
  assert.deepEqual(e.takeReminders(), ['f1']); assert.deepEqual(e.takeReminders(), []);
  e.post('a', 'i', P(), at(0, 5));
  assert.equal(e.summary(at(9, 0)).count, 1); assert.equal(e.summary(at(9, 0)).window.open, false);
});
ok('👤 my Stranger name: alias / avatar / colour from the Mask; 🎭 random name by default; the /c card carries them', () => {
  const e = mk(), M = { nick: 'BrightPenguin#1295', emoji: 'penguin', hue: 210 };
  const a = e.post('d1', 'i', { ...P(), named: true }, at(0, 5), 'f1', M).post;
  assert.equal(a.alias, 'BrightPenguin#1295'); assert.equal(a.named, true); assert.equal(a.av, 'penguin'); assert.equal(a.hue, 210);
  const b = e.post('d2', 'i', P(), at(0, 6), 'f2', M).post;   // not asked → random poetic name, nothing from the Mask
  assert.notEqual(b.alias, M.nick); assert.equal(b.named, undefined); assert.equal(b.av, undefined);
  assert.equal(e.publicPost(a.id).alias, M.nick); assert.equal(e.publicPost(a.id).named, true);
  assert.equal(e.post('d3', 'i', { ...P(), named: true }, at(0, 7), 'f3', null).post.named, undefined);   // no Mask → random
});
ok('comments: newest first; ♡ on a comment toggles (count + liked), gone comment → gone', () => {
  const e = mk(), id = e.post('d1', 'i', P(), at(0, 5)).post.id;
  const c1 = e.comment('d2', id, { text: 'প্রথম' }, at(0, 6)).comment, c2 = e.comment('d3', id, { text: 'দ্বিতীয়' }, at(0, 7)).comment;
  assert.deepEqual(e.comments('d4', id).comments.map((c) => c.id), [c2.id, c1.id]);
  assert.deepEqual(e.likeComment('d4', c1.id, at(0, 8)), { ok: true, on: true, likes: 1 });
  const v = e.comments('d4', id).comments.find((c) => c.id === c1.id); assert.equal(v.likes, 1); assert.equal(v.liked, true);
  assert.equal(e.comments('d5', id).comments.find((c) => c.id === c1.id).liked, false);
  assert.deepEqual(e.likeComment('d4', c1.id, at(0, 9)), { ok: true, on: false, likes: 0 });
  assert.equal(e.likeComment('d4', 'nope', at(0, 9)).error, 'gone');
});
ok('💬 message the writer: 5 requests an hour per person; the answer carries the poster name for the writer\'s note', () => {
  const e = mk(), ids = [];
  for (let i = 0; i < 6; i++) ids.push(e.post('w' + i, 'i', { ...P(), allowMsg: true }, at(0, 5 + i), 'fw' + i).post.id);
  for (let i = 0; i < 5; i++) { const t = e.messageThread('v', ids[i], at(1, 0)); assert.equal(t.ok, true); assert.ok(t.alias); }
  assert.equal(e.messageThread('v', ids[5], at(1, 1)).error, 'slow_down');
  assert.equal(e.messageThread('v', ids[5], at(2, 2)).ok, true);   // an hour later
});
ok('the app copy (stranger/js/confess-core.js) is identical to stranger-core/confess.js', () => {
  const fs = require('node:fs');
  assert.equal(fs.readFileSync(new URL('../stranger/js/confess-core.js', import.meta.url), 'utf8'), fs.readFileSync(new URL('../stranger-core/confess.js', import.meta.url), 'utf8'));
});
console.log(`${n} confession tests passed`);

// honest copy: no absolute anonymity claims on the confession page (the SEO page explains why we avoid them)
{ const src = (await import('node:fs')).readFileSync(new URL('../stranger/js/confess.js', import.meta.url), 'utf8');
  if (/১০০%|100% (anonymous|বেনামি)|fully anonymous|completely anonymous/i.test(src)) { console.error('FAIL: absolute anonymity claim in confess.js'); process.exit(1); }
  console.log('ok - no "100% anonymous" claims in confess.js'); }
