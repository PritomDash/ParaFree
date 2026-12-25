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
  await (runInDurableObject as any)(stub, async (inst: any) => { for (const n of ['own1', 'own2', 'own3', 'own4', 'own5', 'v1', 'v2', 'v3']) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d(n), Date.now() - 3600000); });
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
    v.ws.close(1000);
    await F.next('knock_gone');
    const late = await connect('/ws/match', { device: d('own3'), answer: kid('thief'), pk: PK });
    expect((await late.next()).t).toBe('knock_gone');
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

  it('at most 10 people wait; an unanswered knock times out; an owner who was away gets one note, no identity', async () => {
    const { F, mask, key } = await owner('own5');
    F.ws.close(1000); await sleep(200);
    const all: Sock[] = [];
    for (let i = 0; i < KNOCK.maxWaiting; i++) { const s = await ask('many' + i, mask, 'many' + i); await s.next('knock_waiting'); all.push(s); }
    const extra = await ask('many10', mask, 'many10');
    expect((await extra.next()).t).toBe('knock_busy');
    const stub: any = env.MATCHMAKER.get(env.MATCHMAKER.idFromName('knock:' + key));
    await (runInDurableObject as any)(stub, async (inst: any) => { for (const x of inst.knocks()) x.ws.serializeAttachment({ ...x.a, since: Date.now() - KNOCK.waitMs }); });
    await (runDurableObjectAlarm as any)(stub);
    for (const s of all) expect((await s.next('knock_timeout')).t).toBe('knock_timeout');
    await sleep(300);
    const back = await connect('/ws/friend', { device: d('own5') });
    const f = await back.next('friends');
    expect(f.link).toBe(true); expect(f.knocks).toEqual([]);
    expect(f.notices.length).toBe(1);
    expect(Object.keys(f.notices[0]).sort()).toEqual(['at', 'id', 'kind']);
    expect(f.notices[0].kind).toBe('knock_missed');
    back.ws.close(); await sleep(200);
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
