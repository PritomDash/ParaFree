// Admin stats (admin.html "Guess Me" / "Stranger" tabs): /hit counts allowed page events, /admin/stats needs the token
// and returns 14 days of counts only (no text, names or IPs).
import { describe, it, expect } from 'vitest';
import { SELF } from 'cloudflare:test';

const A = { authorization: 'Bearer test-admin-token' };
describe('admin stats', () => {
  it('/admin/stats needs the admin token', async () => {
    expect((await SELF.fetch('https://stranger.test/admin/stats')).status).toBe(401);
  });
  it('counts allowed page events, ignores others, and reads back 14 days', async () => {
    for (const k of ['gm_visit', 'gm_visit', 'gm_own_tap', 'install_gm', 'evil_kind'])
      expect((await SELF.fetch('https://stranger.test/hit?k=' + k, { method: 'POST', headers: { 'cf-connecting-ip': '198.51.100.7' } })).status).toBe(204);
    await new Promise((r) => setTimeout(r, 50));
    const d: any = await (await SELF.fetch('https://stranger.test/admin/stats', { headers: A })).json();
    expect(d.ok).toBe(true);
    expect(d.days).toHaveLength(14);
    const today = d.days[13].ev;
    expect(today.gm_visit).toBe(2); expect(today.gm_own_tap).toBe(1); expect(today.install_gm).toBe(1); expect(today.evil_kind).toBeUndefined();
    expect(d.totals.gm_visit).toBe(2);
    expect(d.mod).toHaveProperty('newDevices'); expect(d.mod).toHaveProperty('released');
    expect(JSON.stringify(d)).not.toMatch(/198\.51\.100\.7/);   // no IPs
  });
  it('one network is limited to 30 events a minute', async () => {
    for (let i = 0; i < 40; i++) await SELF.fetch('https://stranger.test/hit?k=install_st', { method: 'POST', headers: { 'cf-connecting-ip': '203.0.113.9' } });
    await new Promise((r) => setTimeout(r, 50));
    const d: any = await (await SELF.fetch('https://stranger.test/admin/stats', { headers: A })).json();
    expect(d.days[13].ev.install_st).toBe(30);
  });
  it('a GET to /hit counts nothing', async () => {
    const r = await SELF.fetch('https://stranger.test/hit?k=gm_visit');
    expect(r.status).not.toBe(204);
  });
});
