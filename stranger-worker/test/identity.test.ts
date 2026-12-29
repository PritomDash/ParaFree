// One identity per device (stranger-core/account.js): merge keeps the account with the used link, copies 💌 messages,
// forwards the other link's visitors; "Move my account" one-time codes.
import { describe, it, expect } from 'vitest';
import { env, SELF, runInDurableObject } from 'cloudflare:test';
import { friendKey } from '../../stranger-core/identity.js';

const d = (n: string) => ('device-idm-' + n + '-xxxxxxxxxxxxxxxxx').slice(0, 30);
const api = async (path: string, body: any) => (await SELF.fetch('https://stranger.test' + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://guessme.parafree.app' }, body: JSON.stringify({ age: 18, ...body }) })).json() as any;
const box = async (dev: string) => env.FRIEND.get(env.FRIEND.idFromName(await friendKey(env.HMAC_SECRET, dev)));
const inBox = async (dev: string, f: (i: any) => any) => (runInDurableObject as any)(await box(dev), f);

describe('one identity per device', () => {
  it('the account with a used link is kept; its messages stay, the other\'s are copied in; nothing deleted', async () => {
    const site = d('site'), shared = d('shared');
    await api('/api/mask', { device: site }); await api('/api/mask', { device: shared });
    await inBox(site, (i: any) => { i.setKv('link', '1'); i.amsgImport([{ id: 'm1', at: Date.now(), text: 'hello', theme: 0, sender: 's1', read: 0, selfharm: 0 }]); });
    await inBox(shared, (i: any) => { i.amsgImport([{ id: 'm2', at: Date.now(), text: 'hi', theme: 0, sender: 's2', read: 0, selfharm: 0 }]); });
    const r = await api('/api/id/merge', { device: site, other: shared });
    expect(r).toEqual({ ok: true, keep: site });
    expect(await inBox(site, (i: any) => i.accountInfo().amsg)).toBe(2);
    expect(await inBox(shared, (i: any) => i.accountInfo().amsg)).toBe(1);   // originals stay
    expect(await inBox(shared, (i: any) => i.mergedInto())).toBe(await friendKey(env.HMAC_SECRET, site));
  });
  it('a tie keeps the shared (cookie) account', async () => {
    const site = d('tie1'), shared = d('tie2');
    await api('/api/mask', { device: site }); await api('/api/mask', { device: shared });
    expect(await api('/api/id/merge', { device: site, other: shared })).toEqual({ ok: true, keep: shared });
  });
  it('the merged account\'s link: its visitors reach the kept account (link on there)', async () => {
    const old = d('old'), keep = d('keep');
    await api('/api/mask', { device: old }); const mk = (await api('/api/mask', { device: keep })).mask;
    await inBox(old, (i: any) => { i.setKv('link', '1'); });
    await inBox(keep, (i: any) => { i.setKv('link', '1'); i.amsgImport([{ id: 'k1', at: Date.now(), text: 'x', theme: 0, sender: 's', read: 0, selfharm: 0 }]); });
    const om = (await api('/api/mask', { device: old })).mask;
    expect((await api('/api/id/merge', { device: old, other: keep })).keep).toBe(keep);
    const sent = await api('/api/amsg/send', { device: d('visitor'), link: om.id.replace('#', '-'), text: 'You are very kind and funny' });
    expect(sent.ok).toBe(true);
    expect(await inBox(keep, (i: any) => i.accountInfo().amsg)).toBe(2);   // arrived at the kept account
    void mk;
  });
  it('a second site asking again never flips it back (the merged-away account always loses)', async () => {
    const a = d('cyc-a'), b = d('cyc-b');
    await api('/api/mask', { device: a }); await api('/api/mask', { device: b });
    await inBox(a, (i: any) => { i.setKv('link', '1'); i.amsgImport([{ id: 'c1', at: Date.now(), text: 'x', theme: 0, sender: 's', read: 0, selfharm: 0 }]); });
    await inBox(b, (i: any) => { for (let k = 0; k < 30; k++) i.sql.exec("INSERT OR IGNORE INTO friends (friend, nick, emoji, hue, since) VALUES (?, 'n', '🙂', 1, 1)", 'f' + k); });
    expect((await api('/api/id/merge', { device: a, other: b })).keep).toBe(a);
    expect((await api('/api/id/merge', { device: b, other: a })).keep).toBe(a);   // b has more friends, but it was merged away
    expect(await inBox(a, (i: any) => i.mergedInto())).toBe(null);
  });
  it('an unknown other id: this one is kept', async () => {
    const site = d('known'); await api('/api/mask', { device: site });
    expect(await api('/api/id/merge', { device: site, other: d('never') })).toEqual({ ok: true, keep: site });
  });
  it('Move my account: a one-time code → the same id on the new app; a second use fails; bad codes refused', async () => {
    const me = d('mover'); await api('/api/mask', { device: me });
    const s = await api('/api/id/move/start', { device: me });
    expect(s.ok).toBe(true); expect(s.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    const c = await api('/api/id/move/claim', { device: d('newapp'), code: s.code.toLowerCase().replace(/(....)/, '$1-') });
    expect(c).toEqual({ ok: true, device: me });
    expect((await api('/api/id/move/claim', { device: d('newapp2'), code: s.code })).ok).toBe(false);
    expect((await api('/api/id/move/claim', { device: d('newapp3'), code: 'ABC' })).error).toBe('bad_code');
  });
});
