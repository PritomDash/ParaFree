// "My anonymous link" (/m/<mask>): off by default, a live request the owner accepts or not, limits, nothing stored but
// a "someone came by" note. Runs inside workerd (nothing leaves the machine).
import { describe, it, expect, beforeAll } from 'vitest';
import { env, SELF, runInDurableObject, runDurableObjectAlarm } from 'cloudflare:test';
import { connect, sleep, type Sock } from './helpers';
import { _test } from '../src/index';
import { KNOCK, knockGate, knockDeclined, parseLinkMask, okKnockId } from '../../stranger-core/knock.js';

const d = (n: string) => ('device-knock-' + n + '-xxxxxxxxxxxx').slice(0, 30);
const kid = (n: string) => ('knockid' + n + '0000000').slice(0, 14);
const PK = 'B' + 'a'.repeat(86);
beforeAll(async () => {
  const stub = env.MODERATION.get(env.MODERATION.idFromName('global'));
  await (runInDurableObject as any)(stub, async (inst: any) => { for (const n of ['own1', 'own2', 'own3', 'own4', 'own5', 'own6', 'own7', 'own8', 'v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8']) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d(n), Date.now() - 3600000); });
  _test.reset();
});
const maskOf = async (device: string) => ((await (await SELF.fetch('https://stranger.test/api/mask', { method: 'POST', body: JSON.stringify({ device, age: 18 }) })).json()) as any).mask.id as string;
const link = (id: string) => id.replace('#', '-');
async function owner(n: string, on = true): Promise<{ F: Sock; mask: string; key: string }> {
  const mask = await maskOf(d(n));
  const F = await connect('/ws/friend', { device: d(n) });
  const f = await F.next('friends');
  if (on) { F.send({ t: 'settings', link: true }); await sleep(100); }
  return { F, mask, key: f.you.friend };
}
const ask = (v: string, mask: string, id: string) => connect('/ws/match', { device: d(v), knock: link(mask), kid: kid(id), pk: PK });

describe('rules (shared core)', () => {
  it('link → Mask; ids; one try per 2 minutes, a day after "not now"; a reconnect keeps its place', () => {
    expect(parseLinkMask('SilentTiger-4821')).toEqual({ name: 'SilentTiger', num: 4821 });
    expect(parseLinkMask('নীলবাঘ-1234')).toEqual({ name: 'নীলবাঘ', num: 1234 });
    for (const bad of ['', 'SilentTiger', '../x-1234', 'a b-1234', '<b>-1234', 'x'.repeat(80)]) expect(parseLinkMask(bad)).toBeNull();
    expect(okKnockId('abcdefghij12')).toBe(true); expect(okKnockId('A')).toBe(false);
    const b: any = {};
    expect(knockGate(b, 'p', 'k1', 1000)).toBe(0);
    expect(knockGate(b, 'p', 'k1', 2000)).toBe(0);
    expect(knockGate(b, 'p', 'k2', 2000)).toBeGreaterThan(0);
    expect(knockGate(b, 'q', 'k3', 2000)).toBe(0);
    expect(knockGate(b, 'p', 'k2', 1000 + KNOCK.againMs)).toBe(0);
    knockDeclined(b, 'p', 5000);
    expect(knockGate(b, 'p', 'k2', 5000 + KNOCK.againMs)).toBeGreaterThan(0);
    expect(knockGate(b, 'p', 'k9', 5000 + KNOCK.declinedMs)).toBe(0);
  });
});

describe('the link', () => {
  it('off by default; "off" and "no such Mask" look the same; your own link is refused', async () => {
    const { F, mask } = await owner('own1', false);
    const v = await ask('v1', mask, 'off1');
    expect((await v.next()).t).toBe('knock_off');
    const w = await ask('v1', 'Nobody#1111', 'off2');
    expect((await w.next()).t).toBe('knock_off');
    F.send({ t: 'settings', link: true }); await sleep(100);
    const me = await ask('own1', mask, 'self');
    expect(await me.next()).toMatchObject({ t: 'error', code: 'mask_is_you' });
    F.ws.close(); await sleep(100);
  });

  it('a visitor waits → the owner sees an avatar only → accepts → a normal encrypted chat with Add friend', async () => {
    const { F, mask } = await owner('own2');
    const v = await ask('v1', mask, 'ok1');
    expect((await v.next('knock_waiting')).ms).toBeGreaterThan(KNOCK.waitMs - 5000);
    const k = await F.next('knock');
    expect(k).toMatchObject({ id: kid('ok1') });
    expect(k.nick).toBeUndefined(); expect(k.device).toBeUndefined(); expect(k.friend).toBeUndefined();
    const a = await connect('/ws/match', { device: d('own2'), answer: kid('ok1'), pk: PK });
    const ma = await a.next('matched'), mv = await v.next('matched');
    expect(ma.chat).toBe(mv.chat); expect(ma.knock).toBe(true); expect(mv.peerPk).toBe(PK);
    expect(mv.peer.nick).toBeUndefined();
    await F.next('knock_gone');
    const ca = await connect('/ws/chat/' + ma.chat, { device: d('own2'), token: ma.token }); await ca.next('chat_ready');
    const cv = await connect('/ws/chat/' + mv.chat, { device: d('v1'), token: mv.token }); await cv.next('chat_ready');
    cv.send({ t: 'msg', text: 'hi from your story', id: 'm1' });
    expect((await ca.next('msg')).text).toBe('hi from your story');
    ca.send({ t: 'friend_add' }); cv.send({ t: 'friend_add' });
    expect((await cv.next('friend_added')).nick).toBe(mask);
    for (const x of [F, ca, cv]) x.ws.close(); await sleep(200);
  });

  it('nobody but the owner can answer; an answer to someone who left says so', async () => {
    const { F, mask } = await owner('own3');
    const v = await ask('v2', mask, 'thief');
    await v.next('knock_waiting'); await F.next('knock');
    const thief = await connect('/ws/match', { device: d('v3'), answer: kid('thief'), pk: PK });
    expect((await thief.next()).t).toBe('knock_gone');
    v.ws.close(1000);   // the page closed, no notifications: the owner sees it as away (kept a minute, then missed)
    expect((await F.next('knock')).away).toBe(true);
    const late = await connect('/ws/match', { device: d('own3'), answer: kid('thief'), pk: PK });
    expect((await late.next()).t).toBe('knock_gone');   // accepting someone who left (no notifications) never opens an empty chat
    expect((await F.next('knock_gone')).missed).toBe(true);
    F.ws.close(); await sleep(200);
  });

  it('"not now" → the visitor hears a neutral no and can\'t ask again; turning the link off sends everyone away', async () => {
    const { F, mask } = await owner('own4');
    const v = await ask('v1', mask, 'no1');
    await v.next('knock_waiting'); await F.next('knock');
    F.send({ t: 'knock_decline', id: kid('no1') });
    expect((await v.next('knock_no')).t).toBe('knock_no');
    const again = await ask('v1', mask, 'no2');
    expect((await again.next('knock_wait')).ms).toBeGreaterThan(KNOCK.againMs);
    const w = await ask('v2', mask, 'no3');
    await w.next('knock_waiting');
    const w2 = await ask('v2', mask, 'no3');   // the same visitor reconnects: keeps the place
    await w2.next('knock_waiting');
    F.send({ t: 'settings', link: false });
    expect((await w2.next('knock_off')).t).toBe('knock_off');
    F.ws.close(); await sleep(200);
  });

  it('at most 10 people wait; an unanswered knock times out; an owner who was away gets a missed note for each, no identity', async () => {
    const { F, mask, key } = await owner('own5');
    F.ws.close(1000); await sleep(200);
    const all: Sock[] = [];
    for (let i = 0; i < KNOCK.maxWaiting; i++) { const s = await ask('many' + i, mask, 'many' + i); await s.next('knock_waiting'); all.push(s); }
    const extra = await ask('many10', mask, 'many10');
    expect((await extra.next()).t).toBe('knock_busy');
    const stub: any = env.MATCHMAKER.get(env.MATCHMAKER.idFromName('knock:' + key));
    await (runInDurableObject as any)(stub, async (inst: any) => { const p = await inst.pend(); for (const k of Object.keys(p)) p[k].since = Date.now() - KNOCK.waitMs; await inst.savePend(p); });
    await (runDurableObjectAlarm as any)(stub);
    for (const s of all) expect((await s.next('knock_timeout')).t).toBe('knock_timeout');
    await sleep(300);
    const back = await connect('/ws/friend', { device: d('own5') });
    const f = await back.next('friends');
    expect(f.link).toBe(true); expect(f.knocks).toEqual([]);
    expect(f.notices.length).toBe(KNOCK.maxWaiting);   // every missed request is kept for the owner (Requests tab), still no identity
    for (const n of f.notices) { expect(Object.keys(n).sort()).toEqual(['at', 'id', 'kind']); expect(n.kind).toBe('knock_missed'); }
    back.ws.close(); await sleep(200);
  });

  // Dec 2026: requests no longer vanish when the visitor's page closes (17 requests, 2 accepted)
  const pushOn = async (device: string) => {   // a visitor who turned on notifications (a stored subscription)
    const S = await connect('/ws/friend', { device }); const f = await S.next('friends'); S.ws.close(); await sleep(100);
    await (runInDurableObject as any)(env.FRIEND.get(env.FRIEND.idFromName(f.you.friend)), async (inst: any) => { inst.setKv('pushes', JSON.stringify({ legacy: { endpoint: 'https://push.invalid/sub', keys: { p256dh: 'x', auth: 'y' } } })); });
    return f.you.friend as string;
  };
  it('the visitor cancels → gone for the owner (not missed); a page that closes without notifications → missed after the grace minute', async () => {
    const { F, mask, key } = await owner('own6');
    const v = await ask('v4', mask, 'cancel1'); await v.next('knock_waiting'); await F.next('knock');
    v.send({ t: 'knock_cancel' });
    expect((await v.next('knock_cancelled')).t).toBe('knock_cancelled');
    const g = await F.next('knock_gone'); expect(g.id).toBe(kid('cancel1')); expect(g.missed).toBeUndefined();
    const w = await ask('v5', mask, 'away1'); await w.next('knock_waiting'); await F.next('knock');
    w.ws.close(1000);
    const aw = await F.next('knock'); expect(aw.away).toBe(true); expect(aw.push).toBe(false);
    const stub: any = env.MATCHMAKER.get(env.MATCHMAKER.idFromName('knock:' + key));
    const p0 = await (runInDurableObject as any)(stub, async (inst: any) => inst.pend());
    expect(p0[kid('away1')].missAt - p0[kid('away1')].away).toBe(KNOCK.graceMs);
    await (runInDurableObject as any)(stub, async (inst: any) => { const p = await inst.pend(); p[kid('away1')].missAt = Date.now() - 1; await inst.savePend(p); });
    await (runDurableObjectAlarm as any)(stub);
    expect((await F.next('knock_gone')).missed).toBe(true);
    F.ws.close(); await sleep(200);
    const back = await connect('/ws/friend', { device: d('own6') }); const f = await back.next('friends');
    expect(f.knocks).toEqual([]); expect(f.notices.map((n: any) => n.id)).toEqual(['km' + kid('away1')]);   // the cancelled one isn't "missed"
    back.ws.close(); await sleep(200);
  });
  it('a visitor with notifications leaves → still in the owner\'s list; Accept → a saved chat for both + the visitor is pinged; their page coming back opens that chat', async () => {
    const { F, mask } = await owner('own7');
    const vf = await pushOn(d('v6'));
    const v = await ask('v6', mask, 'saved1'); await v.next('knock_waiting'); await F.next('knock');
    v.ws.close(1000);
    const aw = await F.next('knock'); expect(aw.away).toBe(true); expect(aw.push).toBe(true);
    const A = await connect('/ws/match', { device: d('own7'), answer: kid('saved1'), pk: PK });
    const sv = await A.next('knock_saved'); expect(sv.lc).toMatch(/^[a-z0-9]{24}$/);
    await F.next('knock_gone');
    const lv = await connect('/ws/friend', { device: d('v6') }); const lf = await lv.next('friends');
    expect(lf.lconvs.map((c: any) => c.id)).toContain(sv.lc); expect(lf.you.friend).toBe(vf);   // the visitor's saved chat
    lv.ws.close(); await sleep(100);
    const again = await ask('v6', mask, 'saved1');   // the visitor's page comes back (same request): sent to the chat, not a new request
    expect((await again.next('knock_saved')).lc).toBe(sv.lc);
    const O = await connect('/ws/lchat/' + sv.lc, { device: d('own7'), rep: 'test-o' });
    expect((await O.next('lc_open')).t).toBe('lc_open');
    O.ws.close(); F.ws.close(); await sleep(200);
  });
  it('one push per request for an owner who is away (not one a minute)', async () => {
    const { F, mask, key } = await owner('own8');
    F.ws.close(1000); await sleep(200);
    const a = await ask('v7', mask, 'pp1'); await a.next('knock_waiting');
    const b = await ask('v8', mask, 'pp2'); await b.next('knock_waiting');
    const pushed = await (runInDurableObject as any)(env.FRIEND.get(env.FRIEND.idFromName(key)), async (inst: any) => JSON.parse(inst.kv('knock_pushed') || '[]'));
    expect(pushed).toEqual([kid('pp1'), kid('pp2')]);
    a.ws.close(); b.ws.close(); await sleep(200);
  });

  it('the new group chats exist: cricket and late night', async () => {
    for (const [room, label] of [['cricket', 'Cricket'], ['latenight', 'Late Night']]) {
      const s = await connect('/ws/room/' + room, { device: d('v3') });
      expect((await s.next('joined')).label).toBe(label);
      s.ws.close();
    }
    await sleep(200);
  });
});
