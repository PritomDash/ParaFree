// 👀 Guess Me storage (Part 5D) in LinkChatDO: messages live on the device; the server only relays. Each app on a phone
// (the Stranger app and guessme.parafree.app = two "reps") gets its own copy; the server copy is deleted once every rep
// acknowledged it, or after SERVER_RETENTION_DAYS. A name whose owner hasn't opened the app for NAME_RELEASE_DAYS is
// released: its old link is inactive and the old visitor threads are closed (never routed to a new owner).
import { describe, it, expect, beforeAll } from 'vitest';
import { env, SELF, runInDurableObject, runDurableObjectAlarm } from 'cloudflare:test';
import { connect, sleep } from './helpers';
import { _test } from '../src/index';
import { LC, SERVER_RETENTION_DAYS, NAME_RELEASE_DAYS, NAME_RELEASE_ON } from '../../stranger-core/linkchat.js';

const d = (n: string) => ('device-lcq-' + n + '-xxxxxxxxxxxxxxx').slice(0, 30);
const kid = (n: string) => ('lcqid' + n + '000000000').slice(0, 14);
const PKO = 'B' + 'o'.repeat(86), PKV = 'B' + 'v'.repeat(86);
const E = (i: number) => ({ id: 'qmsg' + i, e: 'Q' + 'x'.repeat(40) + i, n: 2000 + i, s: 'saltsaltsaltsalt' });
const REP_S = 'stranger-app-rep-0001', REP_G = 'guessme-site-rep-0002', REP_V = 'visitor-rep-00000003';
const api = (path: string, body: any) => SELF.fetch('https://stranger.test' + path, { method: 'POST', body: JSON.stringify({ age: 18, ...body }) }).then((r) => r.json() as any);
const mod = () => env.MODERATION.get(env.MODERATION.idFromName('global'));
beforeAll(async () => {
  await (runInDurableObject as any)(mod(), async (inst: any) => { for (const n of ['o1', 'v1', 'o2', 'v2', 'o3', 'v3', 'new3']) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d(n), Date.now() - 86400000 * 3); });
  _test.reset();
});
async function start(o: string, v: string, k: string) {
  const mask = ((await api('/api/mask', { device: d(o) })).mask.id) as string;
  const F = await connect('/ws/friend', { device: d(o) }); await F.next('friends');
  F.send({ t: 'settings', link: true }); await sleep(100);
  const V = await connect('/ws/friend', { device: d(v) }); await V.next('friends');
  const ask = await connect('/ws/match', { device: d(v), knock: mask.replace('#', '-'), kid: kid(k), pk: PKV });
  await ask.next('knock_waiting'); await F.next('knock');
  const ans = await connect('/ws/match', { device: d(o), answer: kid(k), pk: PKO });
  const ma = await ans.next('matched'); await ask.next('matched');
  return { F, V, mask, lc: ma.lc as string };
}
const stored = async (lc: string) => (runInDurableObject as any)(env.LINKCHAT.get(env.LINKCHAT.idFromName('l:' + lc)), async (inst: any) => inst.stored());

describe('Guess Me storage: a temporary relay', () => {
  it('constants', () => { expect(SERVER_RETENTION_DAYS).toBe(4); expect(NAME_RELEASE_DAYS).toBe(7); expect(LC.retainMs).toBe(4 * 86400000); });

  it('offline owner with two apps: each gets its own copy; the server copy goes once both acknowledged', async () => {
    const { F, V, lc } = await start('o1', 'v1', 'a');
    // the owner has opened this chat in both apps before (both registered), then closed them
    for (const rep of [REP_S, REP_G]) { const s = await connect('/ws/lchat/' + lc, { device: d('o1'), rep }); await s.next('lc_open'); s.ws.close(); }
    F.ws.close(); await sleep(150);
    const Vc = await connect('/ws/lchat/' + lc, { device: d('v1'), rep: REP_V }); await Vc.next('lc_open');
    Vc.send({ t: 'lmsg', ...E(1) }); await Vc.next('lack');
    Vc.send({ t: 'lmsg', ...E(2) }); await Vc.next('lack');
    expect(await stored(lc)).toBe(2);
    // the Stranger app comes back: both messages, acknowledged over the socket → still kept for guessme
    const S1 = await connect('/ws/lchat/' + lc, { device: d('o1'), rep: REP_S });
    const h1 = await S1.next('lc_open'); expect(h1.hist.map((m: any) => m.id)).toEqual(['qmsg1', 'qmsg2']);
    S1.send({ t: 'lgot', upto: h1.hist[1].seq }); await sleep(100);
    expect(await stored(lc)).toBe(2);
    // a second open of the same app gets nothing new (it's on that device now)
    S1.ws.close(); await sleep(100);
    const S2 = await connect('/ws/lchat/' + lc, { device: d('o1'), rep: REP_S }); expect((await S2.next('lc_open')).hist).toEqual([]); S2.ws.close();
    // guessme.parafree.app syncs in the background (no socket): pull → store on the device → ack → the server copy is gone
    const p = await api('/api/lchat/pull', { device: d('o1'), id: lc, rep: REP_G });
    expect(p.ok).toBe(true); expect(p.hist.map((m: any) => m.id)).toEqual(['qmsg1', 'qmsg2']); expect(p.peerPk).toBe(PKV);
    expect((await api('/api/lchat/ack', { device: d('o1'), id: lc, rep: REP_G, upto: p.hist[1].seq })).left).toBe(0);
    expect(await stored(lc)).toBe(0);
    // someone else can't pull
    expect((await api('/api/lchat/pull', { device: d('o2'), id: lc, rep: REP_G })).ok).toBe(false);
    for (const x of [V, Vc]) x.ws.close(); await sleep(150);
  });

  it('an undelivered copy is dropped after 4 days (the alarm); a brand-new app only gets what is still on the server', async () => {
    const { F, V, lc } = await start('o2', 'v2', 'b');
    F.ws.close(); await sleep(100);
    const Vc = await connect('/ws/lchat/' + lc, { device: d('v2'), rep: REP_V }); await Vc.next('lc_open');
    Vc.send({ t: 'lmsg', ...E(3) }); await Vc.next('lack'); Vc.ws.close(); await sleep(100);
    const stub = env.LINKCHAT.get(env.LINKCHAT.idFromName('l:' + lc));
    expect(await stored(lc)).toBe(1);
    await (runInDurableObject as any)(stub, async (inst: any) => { inst.sql.exec('UPDATE lmsg SET at = ?', Date.now() - LC.retainMs - 5000); inst.setKv('mig', String(Date.now() - LC.retainMs - 10000)); });
    await runDurableObjectAlarm(stub);
    expect(await stored(lc)).toBe(0);
    const late = await connect('/ws/lchat/' + lc, { device: d('o2'), rep: REP_S }); expect((await late.next('lc_open')).hist).toEqual([]);   // gone from the server: nothing to send
    late.ws.close(); V.ws.close(); await sleep(150);
  });

  // ⏸ name release is paused (2026-12-29): a long-away owner keeps the name, the link and the thread; nobody else can take it
  it.runIf(!NAME_RELEASE_ON)('release paused: an owner away 8+ days keeps the name and the link; old threads stay open; the name is not free', async () => {
    const { F, V, lc } = await start('o4', 'v4', 'c');
    const card = (await (await SELF.fetch('https://stranger.test/api/mask', { method: 'POST', body: JSON.stringify({ device: d('o4'), age: 18 }) })).json() as any).mask;
    F.ws.close(); await sleep(100);
    _test.reset();
    await (runInDurableObject as any)(mod(), async (inst: any) => { inst.sql.exec('UPDATE masks SET seen = ? WHERE device = ?', Date.now() - (NAME_RELEASE_DAYS + 1) * 86400000, d('o4')); });
    const info: any = await (await SELF.fetch('https://stranger.test/mask-info?h=' + card.handle)).json();
    expect(info.ok).toBe(true);
    expect(await (runInDurableObject as any)(mod(), async (inst: any) => inst.ownerActive(d('o4')))).toBe(true);   // old visitor threads are not closed
    const r = await (runInDurableObject as any)(mod(), async (inst: any) => { inst.mask(d('new4')); return inst.setHandle(d('new4'), card.handle); });
    expect(r.ok).toBe(false);
    V.ws.close(); await sleep(150);
  });
  it.runIf(NAME_RELEASE_ON)('a name released after 7 days without the owner: link inactive, the old thread closed, the name free for someone new', async () => {
    const { F, V, lc } = await start('o3', 'v3', 'c');
    const card = (await (await SELF.fetch('https://stranger.test/api/mask', { method: 'POST', body: JSON.stringify({ device: d('o3'), age: 18 }) })).json() as any).mask;
    F.ws.close(); await sleep(100);
    _test.reset();   // (the worker's 60-s identity cache)
    await (runInDurableObject as any)(mod(), async (inst: any) => { inst.sql.exec('UPDATE masks SET seen = ? WHERE device = ?', Date.now() - (NAME_RELEASE_DAYS + 1) * 86400000, d('o3')); });
    const info: any = await (await SELF.fetch('https://stranger.test/mask-info?h=' + card.handle)).json();
    expect(info.ok).toBe(false);
    const Vc = await connect('/ws/lchat/' + lc, { device: d('v3'), rep: REP_V });
    expect(await Vc.next('lgone')).toMatchObject({ why: 'released' });
    await sleep(100);
    expect(await stored(lc)).toBe(0);
    // a new person takes the same name — and starts with an empty inbox (the old thread is gone)
    const r = await (runInDurableObject as any)(mod(), async (inst: any) => { inst.mask(d('new3')); return inst.setHandle(d('new3'), card.handle); });
    expect(r.ok).toBe(true); expect(r.mask.handle).toBe(card.handle);
    V.ws.close(); await sleep(150);
  });

  it('push: one subscription per app, both kept', async () => {
    const F = env.FRIEND.get(env.FRIEND.idFromName('friend-key-push-test'));
    await (runInDurableObject as any)(F, async (inst: any) => {
      inst.setPush({ endpoint: 'https://push.example/a', keys: {} }, REP_S);
      inst.setPush({ endpoint: 'https://push.example/b', keys: {} }, REP_G);
      expect(Object.keys(inst.subs()).sort()).toEqual([REP_G, REP_S].sort());
      inst.setPush(null, REP_S);
      expect(Object.keys(inst.subs())).toEqual([REP_G]);
    });
  });
});
