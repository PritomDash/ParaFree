// Saved anonymous-link chats (LinkChatDO): a knock that is answered becomes a conversation for BOTH sides that survives
// leaving / reloading; history comes back; unread + list entries; offline messages wait; delete / block remove it for
// both; only the two devices get in; the visitor stays anonymous (an alias), the owner's Mask shows. Inside workerd.
import { describe, it, expect, beforeAll } from 'vitest';
import { env, SELF, runInDurableObject, runDurableObjectAlarm } from 'cloudflare:test';
import { connect, sleep } from './helpers';
import { _test } from '../src/index';
import { LC, cleanLcMsg, okLcId, lcAlias, lcAliasIndex } from '../../stranger-core/linkchat.js';

const d = (n: string) => ('device-lchat-' + n + '-xxxxxxxxxxxxx').slice(0, 30);
const kid = (n: string) => ('lchatid' + n + '0000000').slice(0, 14);
const PKO = 'B' + 'o'.repeat(86), PKV = 'B' + 'v'.repeat(86);
const lconvUntil = async (S: any, pred: (f: any) => boolean) => { for (let i = 0; i < 12; i++) { const f = await S.next('lconv'); if (pred(f)) return f; } throw new Error('no such lconv'); };
const E = (i: number) => ({ id: 'msg' + i, e: 'Q' + 'x'.repeat(40) + i, n: 1000 + i, s: 'saltsaltsaltsalt' });
beforeAll(async () => {
  const stub = env.MODERATION.get(env.MODERATION.idFromName('global'));
  await (runInDurableObject as any)(stub, async (inst: any) => { for (const n of ['own', 'vis', 'evil', 'own2', 'vis2', 'own3', 'vis3']) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d(n), Date.now() - 86400000 * 3); });
  _test.reset();
});
const maskOf = async (device: string) => ((await (await SELF.fetch('https://stranger.test/api/mask', { method: 'POST', body: JSON.stringify({ device, age: 18 }) })).json()) as any).mask.id as string;
async function start(o: string, v: string, k: string) {
  const mask = await maskOf(d(o));
  const F = await connect('/ws/friend', { device: d(o) }); const okey = (await F.next('friends')).you.friend as string;
  F.send({ t: 'settings', link: true }); await sleep(100);
  const V = await connect('/ws/friend', { device: d(v) }); await V.next('friends');
  const ask = await connect('/ws/match', { device: d(v), knock: mask.replace('#', '-'), kid: kid(k), pk: PKV });
  await ask.next('knock_waiting'); await F.next('knock');
  const ans = await connect('/ws/match', { device: d(o), answer: kid(k), pk: PKO });
  const ma = await ans.next('matched'), mv = await ask.next('matched');
  return { F, V, mask, ma, mv, okey };
}

describe('shared rules', () => {
  it('ids, message shape, aliases', () => {
    expect(okLcId('a'.repeat(24))).toBe(true); expect(okLcId('A'.repeat(24))).toBe(false); expect(okLcId('a')).toBe(false);
    expect(cleanLcMsg(E(1))).toEqual(E(1));
    expect(cleanLcMsg({ ...E(1), text: 'plain' })).toEqual(E(1));   // only the encrypted fields are kept
    expect(cleanLcMsg({ id: 'm1', text: 'plain' })).toBeNull();
    expect(cleanLcMsg({ ...E(1), e: 'x'.repeat(LC.eMax + 1) })).toBeNull();
    expect(lcAlias('abc', 'bn')).toMatch(/^বেনামি /); expect(lcAlias('abc', 'en')).toMatch(/^Anonymous /);
    expect(lcAliasIndex('abc')).toBe(lcAliasIndex('abc'));
  });
});

describe('a saved link chat', () => {
  it('answered knock → saved for both; history after leaving; offline message waits + unread; delete removes it for both', async () => {
    const { F, V, mask, ma, mv } = await start('own', 'vis', 'k1');
    expect(ma.lc).toBe(ma.chat); expect(mv.lc).toBe(ma.chat); expect(okLcId(ma.lc)).toBe(true);
    // both lists got the entry: the owner sees an alias, the visitor sees the owner's Mask
    const lo = await F.next('lconv'), lv = await V.next('lconv');
    expect(lo).toMatchObject({ id: ma.lc, role: 'o', unread: 0 }); expect(lo.peer.alias).toBe(lcAliasIndex(ma.lc)); expect(lo.peer.nick).toBeUndefined();
    expect(lv).toMatchObject({ id: ma.lc, role: 'v' }); expect(lv.peer.nick).toBe(mask);
    // chat (encrypted only)
    const O = await connect('/ws/lchat/' + ma.lc, { device: d('own') }), Vc = await connect('/ws/lchat/' + ma.lc, { device: d('vis') });
    const oo = await O.next('lc_open'), vo = await Vc.next('lc_open');
    expect(oo).toMatchObject({ role: 'o', myPk: PKO, peerPk: PKV, hist: [] }); expect(vo).toMatchObject({ role: 'v', myPk: PKV, peerPk: PKO });
    expect(JSON.stringify(oo)).not.toContain(d('vis')); expect(JSON.stringify(vo)).not.toContain(d('own'));
    Vc.send({ t: 'lmsg', ...E(1) });
    expect((await Vc.next('lack')).id).toBe('msg1');
    expect(await O.next('lmsg')).toMatchObject({ id: 'msg1', e: E(1).e, mine: false });
    Vc.send({ t: 'lmsg', id: 'plain1', text: 'not encrypted' });
    expect((await Vc.next('lerr')).code).toBe('bad');
    // both leave (close the app); the visitor writes while the owner is away → unread on the owner's list
    O.ws.close(); F.ws.close(); await sleep(150);
    Vc.send({ t: 'lmsg', ...E(2) }); await Vc.next('lack'); Vc.ws.close(); V.ws.close(); await sleep(200);
    const F2 = await connect('/ws/friend', { device: d('own') }); const fr = await F2.next('friends');
    const entry = fr.lconvs.find((c: any) => c.id === ma.lc); expect(entry.unread).toBe(1);
    const V2 = await connect('/ws/friend', { device: d('vis') }); const vr = await V2.next('friends');
    expect(vr.lconvs.find((c: any) => c.id === ma.lc)).toMatchObject({ role: 'v', unread: 0 });
    // come back: the full history (mine flags from each side)
    const O2 = await connect('/ws/lchat/' + ma.lc, { device: d('own') });
    const h = await O2.next('lc_open'); expect(h.hist.map((m: any) => [m.id, m.mine])).toEqual([['msg1', false], ['msg2', false]]);
    expect((await F2.next('lconv')).unread).toBe(0);   // opened = read
    O2.send({ t: 'lmsg', ...E(3) }); await O2.next('lack');
    const V3 = await connect('/ws/lchat/' + ma.lc, { device: d('vis') });
    const hv = await V3.next('lc_open'); expect(hv.hist.map((m: any) => [m.id, m.mine])).toEqual([['msg3', false]]);   // (Part 5D: my own messages are on my device; the server only relays what I haven't got)
    // someone else can't get in
    const X = await connect('/ws/lchat/' + ma.lc, { device: d('evil') }); expect((await X.next()).t).toBe('lgone');
    // delete → gone for both, lists updated
    V3.send({ t: 'ldelete' });
    expect((await O2.next('lgone')).why).toBe('theirs');
    expect(await lconvUntil(F2, (f) => f.gone)).toMatchObject({ id: ma.lc, gone: true });
    const O3 = await connect('/ws/lchat/' + ma.lc, { device: d('own') }); expect((await O3.next()).t).toBe('lgone');
    for (const x of [F2, V2]) x.ws.close(); await sleep(200);
  });

  it('block: the owner blocks → removed for both, and that visitor can no longer knock; 90 days quiet → cleaned up', async () => {
    const { F, V, ma, okey } = await start('own2', 'vis2', 'k2');
    await F.next('lconv'); await V.next('lconv');
    const O = await connect('/ws/lchat/' + ma.lc, { device: d('own2') }); await O.next('lc_open');
    O.send({ t: 'ldelete', block: true }); await O.next('lgone'); await V.next('lconv');
    const ownerF = env.FRIEND.get(env.FRIEND.idFromName(okey));
    await (runInDurableObject as any)(ownerF, async (inst: any) => {
      expect(inst.lcBlocked(ma.peer.pub)).toBe(true);
      expect(await inst.knock({ id: kid('k3'), pub: ma.peer.pub, emoji: 'x', hue: 1, at: Date.now() })).toBe('off');   // the link refuses them ("off")
      expect(inst.lcList().some((c: any) => c.id === ma.lc)).toBe(false);
    });
    // a quiet chat: the alarm removes it after 90 days with no message
    const { F: F3, ma: m3 } = await (async () => { _test.reset(); const s = await start('own3', 'vis3', 'k4'); return s; })();
    await F3.next('lconv');
    const stub = env.LINKCHAT.get(env.LINKCHAT.idFromName('l:' + m3.lc));
    await (runInDurableObject as any)(stub, async (inst: any) => { const m = inst.meta(); m.last = Date.now() - LC.keepMs - 1000; inst.setKv('meta', JSON.stringify(m)); });
    await runDurableObjectAlarm(stub);
    expect(await lconvUntil(F3, (f) => f.gone)).toMatchObject({ id: m3.lc, gone: true });
    for (const x of [F, V, F3]) x.ws.close(); await sleep(200);
  });
});
