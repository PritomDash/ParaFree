// Part 2 — hardening: foreign-origin API calls refused, direction-override characters stripped, malformed / oversized frames refused.
import { describe, it, expect, beforeAll } from 'vitest';
import { env, SELF, runInDurableObject } from 'cloudflare:test';
import { pair, dev, connect } from './helpers';

const D = Array.from({ length: 4 }, (_, i) => dev('sec' + i));
beforeAll(async () => {
  const stub = env.MODERATION.get(env.MODERATION.idFromName('global'));
  await (runInDurableObject as any)(stub, async (inst: any) => { for (const d of D) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d, Date.now() - 3600 * 1000); });
});
describe('hardening', () => {
  it('an API call from another site is refused; our own pages are fine', async () => {
    const call = (origin: string) => SELF.fetch('https://w.test/api/mask', { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ age: 18, device: D[0] }) });
    expect((await call('https://evil.example')).status).toBe(403);
    expect((await call('https://stranger.parafree.app')).status).toBe(200);
  });
  it('direction overrides are stripped; malformed JSON and oversized frames are refused', async () => {
    const { ca } = await pair(D[1], D[2]);
    const A = await connect('/ws/room/tech', { device: D[1] }), B = await connect('/ws/room/tech', { device: D[2] });   // group chats: server-side text
    await A.next('joined'); await B.next('joined');
    A.send({ t: 'msg', text: 'abc‮gnp.exe‬ ok', id: 'bidi' });
    expect((await B.next('msg')).text).toBe('abcgnp.exe ok');
    ca.ws.send('{not json');
    expect(await ca.next('error')).toMatchObject({ code: 'bad_json' });
    ca.ws.send(JSON.stringify({ t: 'msg', text: 'x'.repeat(5000), id: 'big' }));
    expect(await ca.next('error')).toMatchObject({ code: 'too_big' });
  });
});
