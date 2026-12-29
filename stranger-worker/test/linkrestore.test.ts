// Guess Me "link not active" bug (2026-12-29): a link switched off by a connect from another copy of the app comes back
// on when a visitor arrives; a deliberate off stays off; someone who never made a link isn't opened; a connect never
// switches a link off.
import { describe, it, expect } from 'vitest';
import { env, runInDurableObject } from 'cloudflare:test';

const box = (n: string) => env.FRIEND.get(env.FRIEND.idFromName('friend-key-linkrestore-' + n));
const run = (n: string, f: (inst: any) => any) => (runInDurableObject as any)(box(n), f);

describe('link restore', () => {
  it('switched off by the bug (made, no deliberate off) → back on for a visitor', async () => {
    const r = await run('a', (i: any) => { i.setKv('link_made', '1'); i.setKv('link', null); return { live: i.linkLive(), on: i.linkOn(), restored: !!i.kv('link_restored') }; });
    expect(r).toEqual({ live: true, on: true, restored: true });
  });
  it('an owner with link chats (made before the stats existed) → back on', async () => {
    const r = await run('b', (i: any) => { i.lcAdd({ id: 'lcrestoreb0000000000000000'.slice(0, 24), role: 'o', peer: {}, src: '', at: Date.now() }); return i.linkLive(); });
    expect(r).toBe(true);
  });
  it('switched off on purpose → stays off', async () => {
    const r = await run('c', (i: any) => { i.setKv('link_made', '1'); i.setKv('link', null); i.setKv('link_off', String(Date.now())); return { live: i.linkLive(), on: i.linkOn() }; });
    expect(r).toEqual({ live: false, on: false });
  });
  it('never made a link (only chatted on someone else\'s) → not opened', async () => {
    const r = await run('d', (i: any) => { i.lcAdd({ id: 'lcrestored0000000000000000'.slice(0, 24), role: 'v', peer: {}, src: '', at: Date.now() }); return { live: i.linkLive(), on: i.linkOn() }; });
    expect(r).toEqual({ live: false, on: false });
  });
  it('a knock to a bug-switched-off link is not answered "off"', async () => {
    const r = await run('e', async (i: any) => { i.setKv('link_made', '1'); return i.knock({ id: 'k1', pub: 'p', emoji: '🙂', hue: 1, at: Date.now() }); });
    expect(r).not.toBe('off');
  });
});
