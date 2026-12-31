// 💌 "Leave a message" on an anonymous link: filtered, rate-limited per sender, kept in the owner's inbox (never who sent
// it), live badge / push, read / delete / block / report, and "Reply" = a chat request back to the sender (src reply).
import { describe, it, expect, beforeAll } from 'vitest';
import { env, SELF, runInDurableObject } from 'cloudflare:test';
import { connect, sleep } from './helpers';
import { _test } from '../src/index';
import { AMSG, checkAmsg, amsgGate, okSealed, addInboxKey, keyId } from '../../stranger-core/amsg.js';

const d = (n: string) => ('device-amsg-' + n + '-xxxxxxxxxxxxxx').slice(0, 30);
const PK = 'B' + 'a'.repeat(86);
beforeAll(async () => {
  const stub = env.MODERATION.get(env.MODERATION.idFromName('global'));
  await (runInDurableObject as any)(stub, async (inst: any) => { for (const n of ['own', 'v1', 'v2', 'off', 'eown', 'ev1']) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d(n), Date.now() - 86400000 * 3); });
  _test.reset();
});
const api = (path: string, body: any) => SELF.fetch('https://stranger.test' + path, { method: 'POST', body: JSON.stringify({ age: 18, ...body }) });
const maskOf = async (device: string) => ((await (await api('/api/mask', { device })).json()) as any).mask;

describe('rules (shared core)', () => {
  it('300 characters, the chat filters, self-harm flagged; 3 a day per link, 10 an hour', () => {
    expect(checkAmsg('  hi there  ')).toEqual({ ok: true, text: 'hi there', selfharm: false });
    expect(checkAmsg('x'.repeat(301)).error).toBe('too_long');
    expect(checkAmsg('').error).toBe('empty');
    expect(checkAmsg('call me 01712345678').ok).toBe(false);
    expect(checkAmsg('insta @someone_here').ok).toBe(false);
    const log: any[] = [], now = Date.now();
    for (let i = 0; i < 3; i++) expect(amsgGate(log, 'a', now + i)).toBe(null);
    expect(amsgGate(log, 'a', now + 5)).toBe('limit_link');
    for (let i = 0; i < 7; i++) expect(amsgGate(log, 'b' + i, now + 10 + i)).toBe(null);
    expect(amsgGate(log, 'c', now + 30)).toBe('limit_hour');
    expect(AMSG.keepMs).toBe(30 * 86400000);
  });
});

describe('leave a message → inbox', () => {
  it('only when the link is on; the owner gets it live with no sender; limits; read / block / report; reply knocks the sender', async () => {
    const m = await maskOf(d('own'));
    const off = await (await api('/api/amsg/send', { device: d('v1'), link: m.code, text: 'hello' })).json() as any;
    expect(off.error).toBe('off');   // link not turned on yet
    const F = await connect('/ws/friend', { device: d('own') });
    const f = await F.next('friends');
    expect(f.amsgUnread).toBe(0);
    F.send({ t: 'settings', link: true }); await sleep(100);
    const bad = await (await api('/api/amsg/send', { device: d('v1'), link: m.code, text: 'whatsapp me 01712345678' })).json() as any;
    expect(bad.ok).toBe(false);
    const r = await (await api('/api/amsg/send', { device: d('v1'), link: m.code, text: 'তুমি খুব ভালো মানুষ' })).json() as any;
    expect(r.ok).toBe(true);
    expect((await F.next('amsg')).unread).toBe(1);
    // by the old name link too
    expect(((await (await api('/api/amsg/send', { device: d('v1'), link: m.id.replace('#', '-'), text: 'second' })).json()) as any).ok).toBe(true);
    expect(((await (await api('/api/amsg/send', { device: d('v1'), link: m.code, text: 'third' })).json()) as any).ok).toBe(true);
    const lim = await api('/api/amsg/send', { device: d('v1'), link: m.code, text: 'fourth' });
    expect(lim.status).toBe(429); expect(((await lim.json()) as any).error).toBe('limit_link');
    const list = await (await api('/api/amsg/list', { device: d('own') })).json() as any;
    expect(list.messages.length).toBe(3); expect(list.unread).toBe(3);
    const msg = list.messages.find((x: any) => x.text === 'তুমি খুব ভালো মানুষ');
    expect(Object.keys(msg).sort()).toEqual(['at', 'id', 'read', 'reply', 'selfharm', 'text', 'theme']);   // never who
    expect(JSON.stringify(list)).not.toContain(d('v1'));
    expect(((await (await api('/api/amsg/act', { device: d('own'), id: msg.id, action: 'read' })).json()) as any).unread).toBe(2);
    expect(((await (await api('/api/amsg/act', { device: d('v2'), id: msg.id, action: 'delete' })).json()) as any).error).toBe('gone');   // only my own inbox
    // Reply → the sender gets a request (src reply) on their friend socket
    const V = await connect('/ws/friend', { device: d('v1') }); await V.next('friends');
    const R = await connect('/ws/match', { device: d('own'), rknock: msg.id, kid: 'replyknock0001', pk: PK });
    await R.next('knock_waiting');
    const k = await V.next('knock');
    expect(k.src).toBe('reply');
    R.ws.close(); await sleep(50);
    // report: gone from the inbox, into moderation
    const other = list.messages.find((x: any) => x.text === 'second');
    expect(((await (await api('/api/amsg/act', { device: d('own'), id: other.id, action: 'report', reason: 'harass' })).json()) as any).ok).toBe(true);
    // block: every message from them goes, and new ones vanish quietly
    const third = list.messages.find((x: any) => x.text === 'third');
    await api('/api/amsg/act', { device: d('own'), id: third.id, action: 'block' });
    expect(((await (await api('/api/amsg/list', { device: d('own') })).json()) as any).messages.length).toBe(0);
    expect(((await (await api('/api/amsg/send', { device: d('v2'), link: m.code, text: 'from v2' })).json()) as any).ok).toBe(true);
    expect(((await (await api('/api/amsg/list', { device: d('own') })).json()) as any).messages.map((x: any) => x.text)).toEqual(['from v2']);
    // my own link: no
    expect(((await (await api('/api/amsg/send', { device: d('own'), link: m.code, text: 'me' })).json()) as any).error).toBe('mask_is_you');
    F.ws.close(); V.ws.close();
  });
});

// 🔒 Jan 2027: end-to-end encrypted messages — the server stores only the sealed blob; filters run on the devices
const pubN = (n: number) => 'B' + String(n).padStart(3, '0') + 'k'.repeat(83);
const sealedFor = (kids: string[], ct = 'c'.repeat(120)) => JSON.stringify({ v: 1, epk: pubN(999), ct, w: Object.fromEntries(kids.map((k) => [k, 'w'.repeat(80)])) });
describe('end-to-end encrypted 💌', () => {
  it('shape check + the account key list (≤ 5, newest kept, one entry per key)', () => {
    expect(okSealed(sealedFor([keyId(pubN(1))]))).toBe(true);
    expect(okSealed('{"text":"hello"}')).toBe(false);
    expect(okSealed(sealedFor([]))).toBe(false);
    expect(okSealed(sealedFor(['a', 'b']))).toBe(false);
    expect(okSealed(sealedFor([keyId(pubN(1))], 'c'.repeat(5000)))).toBe(false);
    let l: any[] = [];
    for (let i = 1; i <= 7; i++) l = addInboxKey(l, pubN(i), i);
    l = addInboxKey(l, pubN(5), 99);
    expect(l.map((k) => k.pub)).toEqual([pubN(3), pubN(4), pubN(6), pubN(7), pubN(5)]);
  });
  it('the owner adds a key → senders get it → a sealed message is stored as is (no text); a plain one is sealed later; report carries the device text', async () => {
    const m = await maskOf(d('eown'));
    const F = await connect('/ws/friend', { device: d('eown') }); await F.next('friends');
    F.send({ t: 'settings', link: true }); await sleep(100);
    expect(((await (await api('/api/amsg/to', { device: d('ev1'), link: m.code })).json()) as any).keys).toEqual([]);
    const plain = await (await api('/api/amsg/send', { device: d('ev1'), link: m.code, text: 'old app message' })).json() as any;   // the old app: filtered here
    expect(plain.ok).toBe(true);
    expect(((await (await api('/api/amsg/key', { device: d('eown'), pub: 'nope' })).json()) as any).ok).toBe(false);
    const k = await (await api('/api/amsg/key', { device: d('eown'), pub: pubN(1) })).json() as any;
    expect(k.keys.map((x: any) => x.pub)).toEqual([pubN(1)]);
    await api('/api/amsg/key', { device: d('eown'), pub: pubN(1) });   // again: no duplicate
    expect(((await (await api('/api/amsg/to', { device: d('ev1'), link: m.code })).json()) as any).keys).toEqual([pubN(1)]);
    expect(((await (await api('/api/amsg/send', { device: d('ev1'), link: m.code, e: '{"v":1}' })).json()) as any).error).toBe('bad');
    const e = sealedFor([keyId(pubN(1))]);
    // (a sealed message isn't filtered here — the server can't read it; the sender's device checked it)
    expect(((await (await api('/api/amsg/send', { device: d('ev1'), link: m.code, e })).json()) as any).ok).toBe(true);
    const list = await (await api('/api/amsg/list', { device: d('eown') })).json() as any;
    expect(list.keys.map((x: any) => x.pub)).toEqual([pubN(1)]);
    const sealed = list.messages.find((x: any) => x.e), old = list.messages.find((x: any) => x.text === 'old app message');
    expect(sealed.e).toBe(e); expect(sealed.text).toBeUndefined();
    // the old plain-text one: the owner's app seals it → the text is gone from the server
    expect(((await (await api('/api/amsg/act', { device: d('eown'), id: old.id, action: 'seal', e: 'x' })).json()) as any).error).toBe('bad');
    expect(((await (await api('/api/amsg/act', { device: d('eown'), id: old.id, action: 'seal', e: sealedFor([keyId(pubN(1))], 'd'.repeat(120)) })).json()) as any).ok).toBe(true);
    const list2 = await (await api('/api/amsg/list', { device: d('eown') })).json() as any;
    expect(list2.messages.every((x: any) => x.e && x.text === undefined)).toBe(true);
    expect(JSON.stringify(list2)).not.toContain('old app message');
    // report: the owner's device sends that one message's text — the only time the server sees it
    expect(((await (await api('/api/amsg/act', { device: d('eown'), id: sealed.id, action: 'report', reason: 'harass', text: 'the decrypted rude words' })).json()) as any).ok).toBe(true);
    await sleep(50);
    const { reports } = await (await SELF.fetch('https://stranger.test/admin/reports', { headers: { authorization: 'Bearer test-admin-token' } })).json() as any;
    const rep = reports.find((r: any) => r.transcript.some((l: any) => l.text === 'the decrypted rude words'));
    expect(rep).toBeTruthy(); expect(rep.transcript[0].sentBy).toBe('reporter device');
    F.ws.close();
  });
});
