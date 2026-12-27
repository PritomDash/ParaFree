// Phase 3: one public group per name (Bangla and Banglish names count as the same) + existing duplicates merge into the
// biggest group (lists, link page and socket all point to it).
import { describe, it, expect } from 'vitest';
import { env, SELF, runInDurableObject } from 'cloudflare:test';
import { connect, dev } from './helpers';

const api = (path: string, body: any, ip = '203.0.113.150') => SELF.fetch('https://stranger.test' + path, { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify({ age: 18, ...body }) });
const dir = () => env.DIRECTORY.get(env.DIRECTORY.idFromName('global'));

describe('unique group names + merging duplicates', () => {
  it('a second public group with the same name is refused with the existing group; private groups may share names', async () => {
    const a: any = await (await api('/api/group', { device: dev('mg-a'), title: 'চায়ের আড্ডা', pub: true })).json();
    expect(a.ok).toBe(true);
    const r = await api('/api/group', { device: dev('mg-b'), title: 'Chayer Adda', pub: true }, '203.0.113.151');
    expect(r.status).toBe(409);
    const j: any = await r.json();
    expect(j).toMatchObject({ ok: false, error: 'name_taken', group: { id: a.id, slug: a.slug } });
    const p: any = await (await api('/api/group', { device: dev('mg-c'), title: 'চায়ের আড্ডা', pub: false }, '203.0.113.152')).json();
    expect(p.ok).toBe(true);
  });
  it('old duplicates merge into the one with more members: hidden from /groups, listed in merged, link + socket point to it', async () => {
    const now = Date.now();
    await (runInDurableObject as any)(dir(), async (inst: any) => {
      const ins = (id: string, slug: string, members: number, created: number) => inst.sql.exec(
        'INSERT INTO grp (id, slug, title, emoji, pub, created, last, members, updated) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)', id, slug, 'আড্ডা মার্জ', '💬', created, now, members, now);
      ins('mergemain0000001', 'adda-marj', 91, now - 5000);
      ins('mergedup00000001', 'adda-marj-2', 8, now - 1000);
    });
    const g: any = await (await SELF.fetch('https://stranger.test/groups?x=' + now)).json();
    const ids = g.groups.map((x: any) => x.id);
    expect(ids).toContain('mergemain0000001');
    expect(ids).not.toContain('mergedup00000001');
    expect(g.merged.mergedup00000001).toMatchObject({ id: 'mergemain0000001', slug: 'adda-marj' });
    const info: any = await (await SELF.fetch('https://stranger.test/group-info?slug=adda-marj-2')).json();
    expect(info.group.id).toBe('mergemain0000001');
    const s = await connect('/ws/group/mergedup00000001', { device: dev('mg-sock') });
    const f = await s.next(undefined, 4000);
    expect(f).toMatchObject({ t: 'group_merged', id: 'mergemain0000001' });
    s.ws.close();
  });
});
