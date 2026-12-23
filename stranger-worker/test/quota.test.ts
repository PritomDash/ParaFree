// Daily quota guard (Workers Free: 100,000 requests/day): 90 % → no new room joins; 95 % → no new sessions ("full",
// or the overflow backend via the config endpoint). Chats already running stay where they are.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { env, SELF, runInDurableObject } from 'cloudflare:test';
import { connect, pair, dev } from './helpers';
import { _test } from '../src/index';

const guard = (): any => env.GUARD.get(env.GUARD.idFromName('global'));
const used = async () => (await guard().addUsage(0)).used;
async function setUsage(n: number) {
  await (runInDurableObject as any)(guard(), async (inst: any) => { inst.sql.exec('DELETE FROM usage'); });
  if (n > 0) await guard().addUsage(n);
  _test.reset();
}
const A = dev('quota-a'), B = dev('quota-b'), C = dev('quota-c');
beforeAll(async () => {
  await (runInDurableObject as any)(env.MODERATION.get(env.MODERATION.idFromName('global')), async (inst: any) => {
    for (const d of [A, B, C]) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d, Date.now() - 3600000);
  });
});
afterAll(() => setUsage(0));

describe('quota guard', () => {
  it('below 90 %: everything open', async () => {
    await setUsage(1000);
    const h = await (await SELF.fetch('https://stranger.test/health')).json() as any;
    expect(h).toMatchObject({ roomsOpen: true, newSessions: true });
    const r = await connect('/ws/room/music', { device: A });
    expect((await r.next()).t).toBe('joined');
    r.ws.close();
  });
  it('at 90 %: new room joins stop first, random chats still match', async () => {
    const { ca, cb } = await pair(A, B);     // a chat that started before the limit
    await setUsage(90500);
    const r = await connect('/ws/room/music', { device: C });
    expect((await r.next()).t).toBe('rooms_full');
    const g = await SELF.fetch('https://stranger.test/api/group', { method: 'POST', body: JSON.stringify({ device: C, age: 18 }) });
    expect(g.status).toBe(503);
    ca.send({ t: 'msg', text: 'still here', id: 'q1' });
    expect(await cb.next('msg')).toMatchObject({ text: 'still here' });
  });
  it('at 95 %: new sessions get "Stranger is full" — the running chat keeps going', async () => {
    const { ca, cb } = await pair(A, B);
    await setUsage(95500);
    const m = await connect('/ws/match', { device: C });
    expect(await m.next()).toMatchObject({ t: 'full', overflow: false });
    ca.send({ t: 'msg', text: 'we are fine', id: 'q2' });
    expect(await cb.next('msg')).toMatchObject({ text: 'we are fine' });
    const cfg = await (await SELF.fetch('https://stranger.test/config')).json() as any;
    expect(cfg).toMatchObject({ full: true, roomsOpen: false });
    expect(await used()).toBeGreaterThanOrEqual(95500);
  });
});
