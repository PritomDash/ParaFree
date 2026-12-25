// Friend voice calls: consent from BOTH sides is the only gate; the worker relays signalling only (no audio, ever).
import { describe, it, expect, beforeAll } from 'vitest';
import { env, runInDurableObject } from 'cloudflare:test';
import { connect, pair, dev, sleep } from './helpers';

const D = Array.from({ length: 12 }, (_, i) => dev('call' + i));
beforeAll(async () => {
  const stub = env.MODERATION.get(env.MODERATION.idFromName('global'));
  await (runInDurableObject as any)(stub, async (inst: any) => {
    for (const d of D) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d, Date.now() - 3600 * 1000);
  });
});
async function friends(a: string, b: string) {
  const { ca, cb } = await pair(a, b);
  ca.send({ t: 'friend_add' }); await cb.next('friend_asked'); cb.send({ t: 'friend_add' });
  const fa = await ca.next('friend_added'), fb = await cb.next('friend_added');
  ca.ws.close(); cb.ws.close();
  const A = await connect('/ws/friend', { device: a }), B = await connect('/ws/friend', { device: b });
  await A.next('friends'); await B.next('friends');
  return { A, B, toB: fa.friend as string, toA: fb.friend as string };
}
const nothing = async (s: any, t: string, ms = 300) => { await sleep(ms); return !s.frames.some((f: any) => f.t === t); };

describe('friend calls', () => {
  it('off by default; works only once BOTH allow; signalling is relayed; either side switching off ends it', async () => {
    const { A, B, toB, toA } = await friends(D[0], D[1]);
    A.send({ t: 'call_ring', to: toB, call: 'call000001' });
    expect(await A.next('call_end')).toMatchObject({ reason: 'off' });          // nobody allowed yet
    A.send({ t: 'call_allow', to: toB, on: true });
    expect(await A.next('call_perm')).toMatchObject({ friend: toB, mine: true, theirs: false });
    expect(await B.next('call_perm')).toMatchObject({ friend: toA, mine: false, theirs: true });
    A.send({ t: 'call_ring', to: toB, call: 'call000002' });
    expect(await A.next('call_end')).toMatchObject({ reason: 'off' });          // only one side
    B.send({ t: 'call_allow', to: toA, on: true });
    expect(await B.next('call_perm')).toMatchObject({ mine: true, theirs: true });
    expect(await A.next('call_perm')).toMatchObject({ mine: true, theirs: true });
    A.send({ t: 'call_ring', to: toB, call: 'call000003' });
    expect(await B.next('call_incoming')).toMatchObject({ from: toA, call: 'call000003' });
    await A.next('call_ringing');
    B.send({ t: 'call_answer', to: toA, call: 'call000003', accept: true });
    expect(await A.next('call_answer')).toMatchObject({ from: toB, accept: true });
    const sdp = { type: 'offer', sdp: 'v=0\r\n' + 'a=x\r\n'.repeat(900) };   // a few KB: allowed for call_signal only
    A.send({ t: 'call_signal', to: toB, call: 'call000003', sdp });
    expect((await B.next('call_signal')).sdp.type).toBe('offer');
    A.send({ t: 'call_signal', to: toB, call: 'call000003', ice: { candidate: 'candidate:1 1 udp 1 1.2.3.4 5 typ host', sdpMid: '0', sdpMLineIndex: 0 } });
    expect((await B.next('call_signal')).ice.sdpMid).toBe('0');
    // a big frame of any other type is still refused
    A.send({ t: 'friend_msg', to: toB, text: 'x'.repeat(5000), id: 'big' });
    expect(await A.next('error')).toMatchObject({ code: 'too_big' });
    B.send({ t: 'call_allow', to: toA, on: false });                              // switched off → the call ends for both
    expect(await A.next('call_perm')).toMatchObject({ mine: true, theirs: false });
    expect(A.frames.some((f: any) => f.t === 'call_end' && f.from === toB && f.reason === 'off')).toBe(true);
    A.send({ t: 'call_ring', to: toB, call: 'call000004' });
    expect(await A.next('call_end')).toMatchObject({ reason: 'off' });
    // nothing about calls (audio, SDP) is stored
    const stub = env.FRIEND.get(env.FRIEND.idFromName(toB));
    await (runInDurableObject as any)(stub, async (inst: any) => {
      const all = inst.sql.exec('SELECT * FROM kv').toArray().map((r: any) => JSON.stringify(r)).join(' ');
      expect(all).not.toContain('v=0');
    });
  });
  it('blocking / unfriending removes permission both ways and ends the call', async () => {
    const { A, B, toB, toA } = await friends(D[2], D[3]);
    A.send({ t: 'call_allow', to: toB, on: true }); B.send({ t: 'call_allow', to: toA, on: true });
    await sleep(300);
    A.send({ t: 'call_ring', to: toB, call: 'call000010' }); await B.next('call_incoming');
    B.send({ t: 'block', target: toA });
    expect(await A.next('call_end')).toMatchObject({ from: toB, reason: 'off' });
    expect(await A.next('call_perm')).toMatchObject({ mine: false, theirs: false });
  });
  it('quiet hours: silently declined → "Missed call"; the master switch off → nobody can call', async () => {
    const { A, B, toB, toA } = await friends(D[4], D[5]);
    A.send({ t: 'call_allow', to: toB, on: true }); B.send({ t: 'call_allow', to: toA, on: true });
    await sleep(300);
    const h = new Date().getUTCHours();
    B.send({ t: 'settings', quiet: { on: true, from: h, to: (h + 2) % 24, tz: 0 } });
    await sleep(200);
    A.send({ t: 'call_ring', to: toB, call: 'call000020' });
    await A.next('call_ringing');                                                // looks like a normal ring to the caller
    expect(await B.next('notice_item')).toMatchObject({ kind: 'call_missed', from: toA });
    expect(await nothing(B, 'call_incoming')).toBe(true);
    B.send({ t: 'settings', quiet: { on: false, from: 0, to: 0, tz: 0 }, calls: false });
    expect(await A.next('call_perm')).toMatchObject({ theirs: false });
    A.send({ t: 'call_ring', to: toB, call: 'call000021' });
    expect(await A.next('call_end')).toMatchObject({ reason: 'off' });
  });
  it('"Can we call?" once per 24 h; > 30 ring attempts an hour are ignored', async () => {
    const { A, B, toB, toA } = await friends(D[6], D[7]);
    A.send({ t: 'call_ask', to: toB });
    expect(await B.next('notice_item')).toMatchObject({ kind: 'call_ask', from: toA });
    await A.next('call_ask_sent');
    A.send({ t: 'call_ask', to: toB });
    expect(await A.next('error')).toMatchObject({ code: 'call_ask_wait' });
    A.send({ t: 'call_allow', to: toB, on: true }); B.send({ t: 'call_allow', to: toA, on: true });
    await sleep(300);
    for (let i = 0; i < 30; i++) A.send({ t: 'call_ring', to: toB, call: 'callbot' + String(i).padStart(3, '0') });
    await sleep(1500);
    const before = B.frames.filter((f: any) => f.t === 'call_incoming').length;
    expect(before).toBe(30);
    A.send({ t: 'call_ring', to: toB, call: 'callbot999' });
    await sleep(500);
    expect(B.frames.filter((f: any) => f.t === 'call_incoming').length).toBe(30);
  });
  it('strangers cannot call: no friendship → ignored', async () => {
    const A = await connect('/ws/friend', { device: D[8] }); await A.next('friends');
    A.send({ t: 'call_ring', to: 'abcdefabcdefabcdefabcdef', call: 'call000030' });
    expect(await nothing(A, 'call_ringing', 400)).toBe(true);
  });
  it('Part C + E2EE: friend chats are not contact-filtered (a number reaches the friend); plaintext is refused', async () => {
    const { A, B, toB } = await friends(D[9], D[10]);
    A.send({ t: 'friend_msg', to: toB, text: 'my whatsapp 01712345678', id: 'num1' });
    expect(await B.next('friend_msg')).toMatchObject({ text: 'my whatsapp 01712345678' });
    A.send({ t: 'friend_msg', to: toB, text: 'plain', id: 'bad1', raw: true });   // friend chats are end-to-end encrypted: never plaintext
    expect(await A.next('blocked')).toMatchObject({ id: 'bad1', reason: 'encryption_required' });
  });
});
