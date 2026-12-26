// Part E — no bots: the human ticket on every socket, Turnstile verification, automation signals, honeypot, rhythm,
// match floods and bot reports. (Turnstile itself is replaced by a stub here — no network in tests.)
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { env, SELF, runInDurableObject } from 'cloudflare:test';
import { connect, pair, dev, sleep } from './helpers';
import { _test } from '../src/index';
import { issueTicket, verifyTicket, machineRhythm, automationReason } from '../../stranger-core/human.js';

const D = Array.from({ length: 10 }, (_, i) => dev('human' + i));
const api = (path: string, body: any) => SELF.fetch('https://w.test' + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://stranger.parafree.app' }, body: JSON.stringify({ age: 18, ...body }) });
beforeAll(async () => {
  const stub = env.MODERATION.get(env.MODERATION.idFromName('global'));
  await (runInDurableObject as any)(stub, async (inst: any) => { for (const d of D) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d, Date.now() - 3600 * 1000); });
});
afterAll(() => _test.turnstile(null));

describe('human tickets (core)', () => {
  it('bound to the device, expire, tamper-proof', async () => {
    const t = await issueTicket('s', 'dev-a');
    expect(await verifyTicket('s', 'dev-a', t)).toBe(true);
    expect(await verifyTicket('s', 'dev-b', t)).toBe(false);
    expect(await verifyTicket('other', 'dev-a', t)).toBe(false);
    expect(await verifyTicket('s', 'dev-a', t.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')))).toBe(false);
    expect(await verifyTicket('s', 'dev-a', await issueTicket('s', 'dev-a', Date.now() - 13 * 3600 * 1000))).toBe(false);
  });
  it('signals: webdriver / headless / no interaction; pasting is not a signal', () => {
    expect(automationReason({ wd: true })).toBe('webdriver');
    expect(automationReason({ hl: true })).toBe('headless');
    expect(automationReason({ it: false })).toBe('no_interaction');
    expect(automationReason({ wd: false, hl: false, it: true, pasted: true })).toBe(null);
  });
  it('machine rhythm: 10+ identical gaps; human gaps (or fast bursts) are fine', () => {
    const bot = Array.from({ length: 11 }, (_, i) => i * 1000);
    expect(machineRhythm(bot)).toBe(true);
    const human = [0, 900, 2600, 3100, 5200, 6000, 8300, 8800, 10400, 12900, 13500];
    expect(machineRhythm(human)).toBe(false);
    expect(machineRhythm(Array.from({ length: 11 }, (_, i) => i * 100))).toBe(false);   // very fast typing / pasting: not a rhythm
  });
});

describe('Turnstile on', () => {
  beforeAll(() => _test.turnstile(true, (token) => token === 'good-token'));
  // refused ON the socket with "human_required" + close 4401 (not final: the app fetches a fresh ticket and reconnects —
  // an HTTP 403 can't be read by a browser and left apps retrying an expired ticket forever)
  const refusedFor = async (url: string) => {
    const r = await SELF.fetch(url, { headers: { upgrade: 'websocket', origin: 'https://stranger.parafree.app' } });
    const ws = r.webSocket!; const got: any[] = []; let code = 0;
    ws.addEventListener('message', (e) => got.push(JSON.parse(e.data as string))); const closed = new Promise<void>((res) => ws.addEventListener('close', (e) => { code = e.code; res(); }));
    ws.accept(); await closed;
    return { frame: got[0], code };
  };
  it('no ticket → every WebSocket is refused (human_required, 4401); a valid ticket → works', async () => {
    for (const p of ['/ws/match', '/ws/room/everyone', '/ws/friend']) {
      const r = await refusedFor('https://w.test' + p + '?device=' + D[0] + '&age=18');
      expect(r.frame).toMatchObject({ t: 'error', code: 'human_required' });
      expect(r.code).toBe(4401);
    }
    const res = await api('/api/human', { device: D[0], token: 'good-token', sig: { wd: false, hl: false, it: true } });
    const j: any = await res.json();
    expect(j.ok).toBe(true);
    const F = await connect('/ws/friend', { device: D[0], ticket: j.ticket });
    expect((await F.next('friends')).t).toBe('friends');
    // someone else's ticket doesn't work
    const r2 = await refusedFor('https://w.test/ws/friend?device=' + D[1] + '&age=18&ticket=' + encodeURIComponent(j.ticket));
    expect(r2.frame).toMatchObject({ code: 'human_required' });
  });
  it('a bad token → challenge; navigator.webdriver → refused even with a good token; no interaction → hard challenge', async () => {
    expect(await (await api('/api/human', { device: D[1], token: 'bad', sig: { it: true } })).json()).toMatchObject({ ok: false, error: 'challenge' });
    expect(await (await api('/api/human', { device: D[1], token: 'good-token', sig: { wd: true, it: true } })).json()).toMatchObject({ ok: false, error: 'automation' });
    expect(await (await api('/api/human', { device: D[1], token: 'good-token', sig: { it: false } })).json()).toMatchObject({ ok: false, error: 'challenge_hard' });
    expect(await (await api('/api/human', { device: D[1], token: 'good-token', sig: { it: true } })).json()).toMatchObject({ ok: true });
  });
});

describe('Cloudflare verify service unreachable', () => {
  beforeAll(() => _test.turnstile(true, () => null));
  afterAll(() => _test.turnstile(true, (token) => token === 'good-token'));
  it('real people get a short (10 min) ticket instead of being locked out; automation still doesn’t', async () => {
    const j: any = await (await api('/api/human', { device: D[8], token: 'any', sig: { it: true } })).json();
    expect(j.ok).toBe(true);
    expect(j.exp - Date.now()).toBeLessThanOrEqual(10 * 60 * 1000 + 1000);
    expect(await (await api('/api/human', { device: D[9], token: 'any', sig: { wd: true, it: true } })).json()).toMatchObject({ ok: false });
  });
});

describe('Turnstile off (default)', () => {
  beforeAll(() => _test.turnstile(false));
  it('sockets work without a ticket; a long pasted message from a normal user is sent fine', async () => {
    const { ca, cb } = await pair(D[2], D[3]);
    const long = 'Here is what I think about the match yesterday, honestly. '.repeat(8).trim();
    ca.send({ t: 'msg', text: long, id: 'paste1' });
    expect((await cb.next('msg')).text).toBe(long);
  });
  it('the honeypot field filled → the session is silently dropped (nothing relayed)', async () => {
    const { ca, cb } = await pair(D[4], D[5]);
    ca.send({ t: 'msg', text: 'hello', id: 'hp1', hp: 1 });
    expect(await ca.closed).toBe(1000);
    await sleep(200);
    expect(cb.frames.some((f: any) => f.t === 'msg')).toBe(false);
  });
  it('a machine-like rhythm → challenge', async () => {
    const { ca } = await pair(D[6], D[7]);
    for (let i = 0; i < 12; i++) { ca.send({ t: 'msg', text: 'line ' + i, id: 'rh' + i }); await sleep(320); }
    expect((await ca.next('challenge')).why).toBe('rhythm');
  }, 30000);
});
