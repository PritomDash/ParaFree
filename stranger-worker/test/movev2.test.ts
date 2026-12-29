// "Move my account" v2 relay (encrypted chunks only, single use, resumable) and the link-chat key update (lrekey).
import { describe, it, expect } from 'vitest';
import { env, SELF, runInDurableObject } from 'cloudflare:test';

const d = (n: string) => ('device-mv2-' + n + '-xxxxxxxxxxxxxxxxxx').slice(0, 30);
const api = async (path: string, body: any) => { const r = await SELF.fetch('https://stranger.test' + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://guessme.parafree.app' }, body: JSON.stringify({ age: 18, ...body }) }); return { s: r.status, j: await r.json() as any }; };
const L = (c: string) => c.repeat(64).slice(0, 64);

describe('move relay v2', () => {
  it('upload in chunks (resumable), not readable until complete, first reader claims it, single use, then deleted', async () => {
    const old = d('old'), lookup = L('a');
    await api('/api/mask', { device: old });
    expect((await api('/api/id/move/put', { device: old, lookup, idx: 0, total: 2, data: 'AAAA' })).j.have).toEqual([0]);
    expect((await api('/api/id/move/get', { device: d('new'), lookup, idx: 0 })).j).toMatchObject({ ok: false, error: 'not_ready', have: 1, total: 2 });
    expect((await api('/api/id/move/status', { device: old, lookup })).j.have).toEqual([0]);   // resume: what's there
    expect((await api('/api/id/move/put', { device: d('thief'), lookup, idx: 1, total: 2, data: 'BBBB' })).j.error).toBe('taken');
    await api('/api/id/move/put', { device: old, lookup, idx: 1, total: 2, data: 'BBBB' });
    const g0 = (await api('/api/id/move/get', { device: d('new'), lookup, idx: 0 })).j;
    expect(g0).toMatchObject({ ok: true, total: 2, data: 'AAAA' }); expect(g0.claim).toMatch(/^[0-9a-f]{32}$/);
    expect((await api('/api/id/move/get', { device: d('other'), lookup, idx: 1 })).j.error).toBe('bad_code');   // someone else: no
    expect((await api('/api/id/move/get', { device: d('new'), lookup, idx: 1, claim: g0.claim })).j.data).toBe('BBBB');
    expect((await api('/api/id/move/done', { device: d('new'), lookup, claim: g0.claim })).j.ok).toBe(true);
    expect((await api('/api/id/move/get', { device: d('new'), lookup, idx: 0, claim: g0.claim })).j.error).toBe('bad_code');   // gone
  });
  it('bad input refused (lookup, chunk text, too many chunks)', async () => {
    const dev = d('bad'); await api('/api/mask', { device: dev });
    expect((await api('/api/id/move/put', { device: dev, lookup: 'ABC', idx: 0, total: 1, data: 'x' })).s).toBe(400);
    expect((await api('/api/id/move/put', { device: dev, lookup: L('b'), idx: 0, total: 1, data: 'not base64!' })).s).toBe(400);
    expect((await api('/api/id/move/put', { device: dev, lookup: L('c'), idx: 0, total: 999, data: 'AAAA' })).s).toBe(400);
  });
  it('expired after 10 minutes: nothing left', async () => {
    const dev = d('exp'), lookup = L('e'); await api('/api/mask', { device: dev });
    await api('/api/id/move/put', { device: dev, lookup, idx: 0, total: 1, data: 'AAAA' });
    await (runInDurableObject as any)(env.MODERATION.get(env.MODERATION.idFromName('global')), (i: any) => { i.sql.exec('UPDATE mv_blob SET exp = 1 WHERE lookup = ?', lookup); });
    expect((await api('/api/id/move/get', { device: d('n2'), lookup, idx: 0 })).j.error).toBe('bad_code');
  });
});

describe('link chat key update (never blocks)', () => {
  it('a side publishes a new public key; only members; bad keys refused; capped per day', async () => {
    const id = 'mv2rekeytest000000000001', o = d('lco'), v = d('lcv'), pk = (c: string) => c.repeat(87).slice(0, 87);
    const stub: any = (env as any).LINKCHAT.get(env.LINKCHAT.idFromName('l:' + id));
    await (runInDurableObject as any)(stub, async (i: any) => { await i.init(id, { device: o, friend: 'fo', pub: 'po', emoji: '🙂', hue: 1, pk: pk('A') }, { device: v, friend: 'fv', pub: 'pv', emoji: '🙂', hue: 2, pk: pk('B') }); });
    expect((await api('/api/lchat/rekey', { device: o, id, pk: pk('C') })).j.ok).toBe(true);
    expect(await (runInDurableObject as any)(stub, (i: any) => i.meta().o.pk)).toBe(pk('C'));
    expect((await api('/api/lchat/rekey', { device: d('stranger'), id, pk: pk('D') })).j.ok).toBe(false);
    expect((await api('/api/lchat/rekey', { device: o, id, pk: 'short' })).j.ok).toBe(false);
    for (let k = 0; k < 25; k++) await api('/api/lchat/rekey', { device: v, id, pk: pk(String.fromCharCode(69 + (k % 20))) + k });
    expect((await api('/api/lchat/rekey', { device: v, id, pk: pk('Z') })).j.error).toBe('slow_down');
  }, 30000);
});
