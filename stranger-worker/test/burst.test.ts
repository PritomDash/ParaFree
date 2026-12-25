// A burst of simultaneous searches: everyone gets exactly ONE match and every chat has exactly two people
// (setting up a chat is a call to another object; a double match used to be possible while it ran).
import { describe, it, expect, beforeAll } from 'vitest';
import { env, runInDurableObject } from 'cloudflare:test';
import { connect, dev, sleep } from './helpers';

const D = Array.from({ length: 12 }, (_, i) => dev('burst' + i));
beforeAll(async () => {
  const stub = env.MODERATION.get(env.MODERATION.idFromName('global'));
  await (runInDurableObject as any)(stub, async (inst: any) => { for (const d of D) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d, Date.now() - 3600 * 1000); });
});
describe('matching under a burst', () => {
  it('12 people searching at once → 6 chats, nobody matched twice, nobody left alone', async () => {
    const socks = await Promise.all(D.map((d) => connect('/ws/match', { device: d, region: 'world' })));
    for (const s of socks) s.send({ t: 'find', blocked: [] });   // all at the same moment
    await sleep(2500);
    const matched = socks.map((s) => s.frames.filter((f) => f.t === 'matched'));
    expect(matched.every((m) => m.length === 1)).toBe(true);
    const chats = new Map<string, number>();
    for (const m of matched) chats.set(m[0].chat, (chats.get(m[0].chat) || 0) + 1);
    expect(chats.size).toBe(6);
    expect([...chats.values()].every((n) => n === 2)).toBe(true);
  }, 30000);
});
