// Confess is retired (2026-12-29, Guess Me batch Part 3): the worker takes no new confession posts, comments or
// reactions (410 retired), a confession can't start a chat any more, and the midnight timer no longer runs.
// Old data stays where it is, just not shown.
import { describe, it, expect } from 'vitest';
import { env, SELF, runInDurableObject } from 'cloudflare:test';
import { dev } from './helpers';

const api = (path: string, body: any, ip = '203.0.113.140') => SELF.fetch('https://stranger.test' + path, { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify({ age: 18, ...body }) });
const stub = () => env.CONFESSION.get(env.CONFESSION.idFromName('global'));

describe('Confess retired (worker)', () => {
  it('every /api/confess call answers 410 retired — no new posts, comments, reactions or reminders', async () => {
    const d = dev('cf-retired');
    for (const op of ['/wall', '/summary', '/post', '/comment', '/react', '/remind']) {
      const r = await api('/api/confess' + op, { device: d, tpl: 'rain', size: 22, text: 'হ্যালো', now: true });
      expect(r.status).toBe(410);
      expect(await r.json()).toMatchObject({ ok: false, error: 'retired' });
    }
  });
  it('the midnight alarm is gone and does nothing if it ever fires', async () => {
    await (runInDurableObject as any)(stub(), async (inst: any, state: any) => {
      expect(await state.storage.getAlarm()).toBeNull();
      await inst.alarm();
      expect(await state.storage.getAlarm()).toBeNull();
    });
  });
});
