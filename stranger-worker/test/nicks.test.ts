// ✏️ Private nicknames: kept on my own account only (never on the other person's), abuse filter, 30 characters, valid keys.
import { describe, it, expect } from 'vitest';
import { SELF } from 'cloudflare:test';

const d = (n: string) => ('device-nick-' + n + '-xxxxxxxxxxxxxxxxxx').slice(0, 30);
const api = async (path: string, body: any) => { const r = await SELF.fetch('https://stranger.test' + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://guessme.parafree.app' }, body: JSON.stringify({ age: 18, ...body }) }); return { s: r.status, j: await r.json() as any }; };
const LC = 'lc:' + 'a1'.repeat(12);

describe('private nicknames', () => {
  it('set, read back, newest edit wins, remove; another account never sees them', async () => {
    const me = d('me'), other = d('other');
    expect((await api('/api/nicks', { device: me, op: 'set', key: LC, name: '  Rafi   😄 ', at: Date.now() - 1000 })).j.ok).toBe(true);
    let g = (await api('/api/nicks', { device: me, op: 'get' })).j;
    expect(g.nicks[LC].n).toBe('Rafi 😄');
    await api('/api/nicks', { device: me, op: 'set', key: LC, name: 'Older', at: Date.now() - 5000 });   // an older edit from another app
    expect((await api('/api/nicks', { device: me, op: 'get' })).j.nicks[LC].n).toBe('Rafi 😄');
    expect((await api('/api/nicks', { device: other, op: 'get' })).j.nicks).toEqual({});
    await api('/api/nicks', { device: me, op: 'set', key: LC, name: '', at: Date.now() });
    expect((await api('/api/nicks', { device: me, op: 'get' })).j.nicks[LC].n).toBe('');
  });
  it('refused: abuse, over 30 characters, a bad key', async () => {
    const me = d('bad');
    expect((await api('/api/nicks', { device: me, op: 'set', key: LC, name: 'fuck you' })).j.error).toBe('abuse');
    expect((await api('/api/nicks', { device: me, op: 'set', key: LC, name: 'x'.repeat(31) })).j.error).toBe('bad');
    expect((await api('/api/nicks', { device: me, op: 'set', key: 'lc:short', name: 'Rafi' })).j.error).toBe('bad');
    expect((await api('/api/nicks', { device: me, op: 'set', key: 'p:' + 'Z'.repeat(20), name: '😄'.repeat(30) })).j.ok).toBe(true);
  });
});
