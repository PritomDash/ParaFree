// Part 5C viral loop: someone who opened a chat on (or left a message at) a Guess Me link, and has no link of their own,
// gets ONE "make your own link" reminder about a day later — only if they turned notifications on; never twice.
import { describe, it, expect, beforeAll } from 'vitest';
import { env, SELF, runInDurableObject, runDurableObjectAlarm } from 'cloudflare:test';
import { connect, sleep } from './helpers';
import { _test } from '../src/index';
import { GM_NUDGE, GM_PUSH, pushFor } from '../../stranger-core/linkchat.js';

const d = (n: string) => ('device-gmn-' + n + '-xxxxxxxxxxxxxxxxx').slice(0, 30);
const api = (path: string, body: any) => SELF.fetch('https://stranger.test' + path, { method: 'POST', body: JSON.stringify({ age: 18, ...body }) }).then((r) => r.json() as any);
const mod = () => env.MODERATION.get(env.MODERATION.idFromName('global'));
const box = (friend: string) => env.FRIEND.get(env.FRIEND.idFromName(friend));
const kv = (friend: string, k: string) => (runInDurableObject as any)(box(friend), async (i: any) => i.kv(k));
beforeAll(async () => {
  await (runInDurableObject as any)(mod(), async (inst: any) => { for (const n of ['o1', 'v1', 'v2']) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d(n), Date.now() - 86400000 * 3); });
  _test.reset();
});

describe('Guess Me: the one follow-up reminder for visitors', () => {
  it('only Guess Me kinds reach guessme.parafree.app, and the reminder is one of them', () => {
    expect(GM_PUSH).toContain('gmnudge'); expect(pushFor('g123', 'gmnudge')).toBe(true); expect(pushFor('g123', 'msg')).toBe(false);
    expect(GM_NUDGE.afterMs).toBeGreaterThanOrEqual(12 * 3600000);
  });

  it('a message left at a link arms it once; it fires once; a link owner is never armed', async () => {
    const mask = ((await api('/api/mask', { device: d('o1') })).mask.id) as string;
    const F = await connect('/ws/friend', { device: d('o1') }); const fo = await F.next('friends');
    F.send({ t: 'settings', link: true }); await sleep(100);
    const V = await connect('/ws/friend', { device: d('v1') }); const fv = await V.next('friends'); V.ws.close();
    const r = await api('/api/amsg/send', { device: d('v1'), link: mask.replace('#', '-'), text: 'hello there friend' });
    expect(r.ok).toBe(true); await sleep(100);
    const due = Number(await kv(fv.you.friend, 'gm_nudge'));
    expect(due).toBeGreaterThan(Date.now() + GM_NUDGE.afterMs - 60000);
    expect(await kv(fo.you.friend, 'gm_nudge')).toBe(null);   // the owner already has a link
    // a second message doesn't move it
    await api('/api/amsg/send', { device: d('v1'), link: mask.replace('#', '-'), text: 'one more hello' }); await sleep(50);
    expect(Number(await kv(fv.you.friend, 'gm_nudge'))).toBe(due);
    // time passes → the alarm sends (no subscription here → nothing goes out) and it is done for good
    await (runInDurableObject as any)(box(fv.you.friend), async (i: any) => { i.setKv('gm_nudge', String(Date.now() - 1000)); await i.ctx.storage.setAlarm(Date.now() + 10); });
    await runDurableObjectAlarm(box(fv.you.friend));
    expect(await kv(fv.you.friend, 'gm_nudge')).toBe('done');
    await api('/api/amsg/send', { device: d('v1'), link: mask.replace('#', '-'), text: 'third hello here' }); await sleep(50);
    expect(await kv(fv.you.friend, 'gm_nudge')).toBe('done');
    F.ws.close();
  });

  it('made their own link before it fired → nothing is sent', async () => {
    const V = await connect('/ws/friend', { device: d('v2') }); const fv = await V.next('friends');
    await (runInDurableObject as any)(box(fv.you.friend), async (i: any) => { await i.gmNudgeArm(); i.setKv('gm_nudge', String(Date.now() - 1000)); i.setKv('link', '1'); await i.ctx.storage.setAlarm(Date.now() + 10); i.sent = 0; const p = i.pushTo.bind(i); i.pushTo = async (x: any) => { i.sent++; return p(x); }; });
    await runDurableObjectAlarm(box(fv.you.friend));
    expect(await kv(fv.you.friend, 'gm_nudge')).toBe('done');
    expect(await (runInDurableObject as any)(box(fv.you.friend), async (i: any) => i.sent || 0)).toBe(0);
    V.ws.close();
  });
});
