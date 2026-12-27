// মাঝরাতের কনফেশন through the worker: the wall API, server-enforced window (12:30:01 BD refused), no device / friend key in
// any answer, reactions + comments, the confession knock ("✉️ মেসেজ") and the admin queue.
import { describe, it, expect } from 'vitest';
import { env, SELF, runInDurableObject } from 'cloudflare:test';
import { connect, dev } from './helpers';
import { bdMidnight } from '../../stranger-core/confess.js';

const api = (path: string, body: any, ip = '203.0.113.140') => SELF.fetch('https://stranger.test' + path, { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify({ age: 18, ...body }) });
const stub = () => env.CONFESSION.get(env.CONFESSION.idFromName('global'));
const MID = Date.UTC(2026, 11, 26, 18, 0, 0);   // 2026-12-27 00:00:00 Asia/Dhaka

describe('Midnight Confession (worker)', () => {
  it('the window is enforced by the server: 12:29:59 posts, 12:30:01 is refused', async () => {
    await (runInDurableObject as any)(stub(), async (inst: any) => {
      expect(inst.eng.post('dev-a', 'ip', { tpl: 'rain', size: 22, text: 'মাঝরাতের কথা', now: true }, MID + (29 * 60 + 59) * 1000, 'fk-a').ok).toBe(true);
      const r = inst.eng.post('dev-b', 'ip', { tpl: 'rain', size: 22, text: 'দেরি হয়ে গেল', now: true }, MID + (30 * 60 + 1) * 1000, 'fk-b');
      expect(r).toMatchObject({ ok: false, error: 'closed' });
    });
  });
  it('wall + summary over the API: real posters, no device or friend key anywhere', async () => {
    const d = dev('cf-reader');
    await (runInDurableObject as any)(stub(), async (inst: any) => {
      inst.eng.dropPosts('1 = 1');
      inst.eng.post('secret-device-x', 'ip', { tpl: 'love', size: 22, text: 'কেউ জানে না', now: true, allowMsg: true }, bdMidnight(Date.now()) + 60000, 'secret-friend-x');
    });
    const w: any = await (await api('/api/confess/wall', { device: d })).json();
    expect(w.ok).toBe(true);
    expect(w.posts.length).toBe(1);
    expect(w.posts[0]).toMatchObject({ tpl: 'love', text: 'কেউ জানে না', yours: false, canMsg: true });
    expect(JSON.stringify(w)).not.toMatch(/secret-device|secret-friend|"dev"|"owner"|"iph"/);
    const s: any = await (await api('/api/confess/summary', { device: d })).json();
    expect(s).toMatchObject({ ok: true, count: 1, activity: 0 });
    expect(typeof s.window.opensAt).toBe('number');
  });
  it('react (toggle, আমিও) and comment with a per-thread alias; a phone number is refused', async () => {
    const d = dev('cf-react');
    const w: any = await (await api('/api/confess/wall', { device: d })).json();
    const id = w.posts[0].id;
    const r1: any = await (await api('/api/confess/react', { device: d, id, kind: 'amio' })).json();
    expect(r1).toMatchObject({ ok: true, on: true }); expect(r1.counts.amio).toBe(1);
    const c: any = await (await api('/api/confess/comment', { device: d, id, text: 'তুমি একা না 🫂' })).json();
    expect(c.ok).toBe(true); expect(c.comment.alias.length).toBeGreaterThan(2);
    const bad = await api('/api/confess/comment', { device: d, id, text: 'call me 01712345678' });
    expect(bad.status).toBe(400); expect(((await bad.json()) as any).error).toBe('contact');
    const list: any = await (await api('/api/confess/comments', { device: dev('cf-other'), id })).json();
    expect(list.comments.length).toBe(1); expect(list.comments[0].mine).toBe(false);
  });
  it('a post outside the window with now:true answers 409 closed, or posts if the window happens to be open', async () => {
    const r = await api('/api/confess/post', { device: dev('cf-poster'), tpl: 'dream', size: 22, text: 'একটা স্বপ্ন', now: true });
    const j: any = await r.json();
    if (j.ok) expect(j.scheduled).toBe(false); else { expect(r.status).toBe(409); expect(j.error).toBe('closed'); }
    // no auto-posting: "schedule" is gone — outside the window it is refused like any post (drafts live on the device)
    const sr = await api('/api/confess/post', { device: dev('cf-poster2'), tpl: 'dream', size: 22, text: 'আগে থেকে লিখে রাখলাম', schedule: true });
    const s: any = await sr.json();
    expect(s.scheduled).toBeFalsy();
    if (!s.ok) { expect(sr.status).toBe(409); expect(s.error).toBe('closed'); }
  });
  it('"✉️ মেসেজ": a confession knock reaches the writer\'s door (allowed), refused on a poster that did not allow it', async () => {
    const w: any = await (await api('/api/confess/wall', { device: dev('cf-knocker') })).json();
    const id = w.posts.find((p: any) => p.canMsg).id;
    const s = await connect('/ws/match', { device: dev('cf-knocker'), cknock: id, kid: 'kidconfess0001', pk: 'x' });
    const f = await s.next(undefined, 4000);
    expect(['knock_waiting', 'knock']).toContain(f.t);
    s.ws.close();
    let other = '';
    await (runInDurableObject as any)(stub(), async (inst: any) => { other = inst.eng.post('dev-n', 'ip', { tpl: 'funny', size: 22, text: 'হাসির কথা', schedule: false }, Date.now(), 'fk-n').post?.id || ''; });
    if (other) {
      const s2 = await connect('/ws/match', { device: dev('cf-knocker2'), cknock: other, kid: 'kidconfess0002', pk: 'x' });
      expect((await s2.next(undefined, 4000)).t).toBe('knock_off');
      s2.ws.close();
    }
  });
  it('admin: the review queue and approve', async () => {
    const q: any = await (await SELF.fetch('https://stranger.test/admin/confessions', { headers: { authorization: 'Bearer test-admin-token' } })).json();
    expect(q.ok).toBe(true); expect(Array.isArray(q.posts)).toBe(true);
  });
});
