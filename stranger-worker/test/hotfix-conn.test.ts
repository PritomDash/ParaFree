// Urgent live bugs (Dec 2026): a searcher we haven't heard from for 35 s (a phone that left while offline) is never
// matched; an expired human ticket is refused ON the socket (human_required, 4401, not final) — see human.test.ts.
import { describe, it, expect } from 'vitest';
import { env, runInDurableObject } from 'cloudflare:test';
import { connect, dev, sleep } from './helpers';
import { matchShard } from '../../stranger-core/matching.js';

describe('no ghost matches', () => {
  it('a search socket silent for 35+ s is closed and never matched; a live one still matches', async () => {
    const tag = 'ghosttest' + Math.random().toString(36).slice(2, 6);
    const G = await connect('/ws/match', { device: dev('ghost-a'), region: 'world', interests: tag });
    G.send({ t: 'find', blocked: [] }); await sleep(150);
    const stub: any = env.MATCHMAKER.get(env.MATCHMAKER.idFromName(matchShard('world', [tag], 1)));
    await (runInDurableObject as any)(stub, async (inst: any) => {   // pretend nothing was heard from it for a minute
      for (const w of inst.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (a && a.device === dev('ghost-a')) { a.since = Date.now() - 60000; a.heard = Date.now() - 60000; w.serializeAttachment(a); } }
    });
    const B = await connect('/ws/match', { device: dev('ghost-b'), region: 'world', interests: tag });
    B.send({ t: 'find', blocked: [] });
    expect(await G.closed).toBe(4005);
    await sleep(300);
    expect(B.frames.some((f: any) => f.t === 'matched')).toBe(false);
    const C = await connect('/ws/match', { device: dev('ghost-c'), region: 'world', interests: tag });
    C.send({ t: 'find', blocked: [] });
    expect((await B.next('matched', 4000)).chat).toBe((await C.next('matched', 4000)).chat);
  });
});
