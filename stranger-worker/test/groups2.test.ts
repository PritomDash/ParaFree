// Groups 2.0 Part 1: public + private groups made by anyone, the directory (Trending / New / search list), guardrails,
// owner tools, resting public groups, hide after 3 reports + admin restore.
import { describe, it, expect, beforeAll } from 'vitest';
import { env, SELF, runInDurableObject } from 'cloudflare:test';
import { connect, dev, sleep } from './helpers';
import { _test } from '../src/index';

// devices seen an hour ago (no new-device 10 s wait)
const OLD = ['g2-own', 'g2-mem', 'g2-pf', 'g2-rest', 'g3-own', 'g3-inv', 'g3-twin', 'g3-self', 'gn-a', 'gn-b', 'gm-own', 'gm-a', 'gm-b', 'gp-a', 'gp-b', 'gp-c'].map(dev);
beforeAll(async () => {
  await (runInDurableObject as any)(env.MODERATION.get(env.MODERATION.idFromName('global')), async (inst: any) => {
    for (const d of OLD) inst.sql.exec('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)', d, Date.now() - 3600 * 1000);
  });
  _test.reset();
});

const api = (path: string, body: any, ip = '203.0.113.120') => SELF.fetch('https://stranger.test' + path, { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify({ age: 18, ...body }) });
const make = async (device: string, body: any, ip?: string) => (await (await api('/api/group', { device, ...body }, ip)).json()) as any;
const list = async () => ((await (await SELF.fetch('https://stranger.test/groups')).json()) as any).groups as any[];
const dirStub = () => env.DIRECTORY.get(env.DIRECTORY.idFromName('global')) as any;
const admin = (path: string, body?: any) => SELF.fetch('https://stranger.test' + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + (env as any).ADMIN_TOKEN }, body: body ? JSON.stringify(body) : undefined });

describe('Groups 2.0: create + join', () => {
  it('a public group: unique slug, tags from the name, anyone joins without a code, it shows in /groups; a private one never does', async () => {
    const a = await make(dev('g2-a'), { title: 'ক্রিকেট আড্ডা', icon: '🏏', pub: true }, '203.0.113.121');
    expect(a).toMatchObject({ ok: true, pub: true, slug: 'kriket-adda', icon: '🏏' });
    expect(a.tags).toEqual(expect.arrayContaining(['bangla', 'cricket', 'fun']));
    const same = await make(dev('g2-b'), { title: 'ক্রিকেট আড্ডা', pub: true }, '203.0.113.122');
    expect(same).toMatchObject({ ok: false, error: 'name_taken', group: { slug: 'kriket-adda' } });   // Phase 3: one public group per name
    const b = await make(dev('g2-b'), { title: 'ক্রিকেট আড্ডা ২', pub: true }, '203.0.113.122');
    expect(b.slug).toBe('kriket-adda-2');
    const p = await make(dev('g2-c'), { title: 'Secret study', pub: false }, '203.0.113.123');
    expect(p.pub).toBe(false);
    const j = await connect('/ws/group/' + a.id, { device: dev('g2-joiner') });   // no code needed
    const f = await j.next('joined');
    expect(f).toMatchObject({ kind: 'group', pub: true, v3: true, slug: 'kriket-adda', owner: false, canInvite: true });
    const x = await connect('/ws/group/' + p.id, { device: dev('g2-outsider') });   // private: no code → refused
    expect((await x.next('error')).code).toBe('not_member');
    await sleep(200);
    await (runInDurableObject as any)(env.CHATROOM.get(env.CHATROOM.idFromName('g:' + a.id)), async (inst: any) => { inst.lastStats = 0; await inst.pushStats(); });
    const l = await list();
    const ga = l.find((g) => g.id === a.id);
    expect(ga).toMatchObject({ title: 'ক্রিকেট আড্ডা', emoji: '🏏', online: 1, members: 2 });
    expect(ga.av.length).toBe(1);
    expect(l.some((g) => g.id === p.id)).toBe(false);   // private groups never appear in lists or search
    j.ws.close();
  });
  it('name check: abuse / contact details / links are refused (a topic never is); a template fills the name', async () => {
    for (const [title, reason] of [['fuck this', 'language'], ['call 01712345678', 'phone'], ['join t.me/xyz', 'link']]) {
      const r = await api('/api/group', { device: dev('g2-n'), title, pub: true }, '203.0.113.124');
      expect(r.status).toBe(400);
      expect(await r.json()).toMatchObject({ ok: false, error: 'bad_name', reason });
    }
    const t = await make(dev('g2-n'), { template: 'confession', pub: true }, '203.0.113.124');
    expect(t).toMatchObject({ ok: true, title: 'Confession', icon: '🎭' });
    expect(t.tags).toContain('fun');
  });
  it('max 5 groups per device per day', async () => {
    const d = dev('g2-five');
    for (let i = 0; i < 5; i++) expect((await make(d, { title: 'G' + i }, '203.0.113.125')).ok).toBe(true);
    const r = await api('/api/group', { device: d, title: 'G6' }, '203.0.113.125');
    expect(r.status).toBe(429);
    expect(await r.json()).toMatchObject({ error: 'too_many_groups' });
  });
});

describe('Groups 2.0: owner tools', () => {
  it('edit (name, emoji, vibe), pin a message, mute a member, remove, reset the private link (old code stops working)', async () => {
    const owner = dev('g2-own'), mem = dev('g2-mem');
    const g = await make(owner, { title: 'Study night', icon: '📚', pub: false }, '203.0.113.126');
    const O = await connect('/ws/group/' + g.id, { device: owner, owner: g.ownerToken }); const jo = await O.next('joined');
    expect(jo.code).toBe(g.code);
    const M = await connect('/ws/group/' + g.id, { device: mem, code: g.code }); await M.next('joined');
    O.send({ t: 'edit_group', title: 'Exam prep 2026', emoji: '🎓', vibe: 'HSC + admission' });
    expect(await M.next('group_edited')).toMatchObject({ title: 'Exam prep 2026', icon: '🎓', vibe: 'HSC + admission' });
    O.send({ t: 'edit_group', title: 'call 01712345678' });
    expect(await O.next('error')).toMatchObject({ code: 'bad_name', reason: 'phone' });
    await sleep(3100);
    O.send({ t: 'msg', id: 'pinme1', text: 'Rules: be kind' }); await O.next('sent');
    O.send({ t: 'pin', id: 'pinme1' });
    expect((await M.next('pinned')).pinned).toMatchObject({ id: 'pinme1', text: 'Rules: be kind' });
    const mpub = (await M.frames.find((f: any) => f.t === 'joined')).you.pub;
    O.send({ t: 'mute', target: mpub, on: true });
    expect(await M.next('muted')).toMatchObject({ on: true });
    M.send({ t: 'msg', id: 'm-muted', text: 'hello?' });
    expect(await M.next('blocked')).toMatchObject({ reason: 'muted_by_owner' });
    O.send({ t: 'reset_link' });
    const nl = await O.next('invite_link');
    expect(nl.code).not.toBe(g.code);
    const late = await connect('/ws/group/' + g.id, { device: dev('g2-late'), code: g.code });
    expect((await late.next('error')).code).toBe('not_member');
    const dir = await dirStub().get({ code: nl.code });
    expect(dir && dir.id).toBe(g.id);
    expect(await dirStub().get({ code: g.code })).toBe(null);
    O.send({ t: 'kick', target: mpub });
    await M.next('kicked');
    O.ws.close();
  });
  it('public groups filter contact details (private ones may share them)', async () => {
    const g = await make(dev('g2-pf'), { title: 'Open chat', pub: true }, '203.0.113.127');
    const A = await connect('/ws/group/' + g.id, { device: dev('g2-pf') }); await A.next('joined');
    A.send({ t: 'msg', id: 'ph1', text: 'my number 01712345678' });
    expect(await A.next('blocked')).toMatchObject({ reason: 'phone' });
    A.ws.close();
  });
});

describe('Groups 2.0: resting, reports, admin', () => {
  it('a public group with no messages for 7 days rests (off the list), stays usable, and its next message brings it back ("back")', async () => {
    const g = await make(dev('g2-rest'), { title: 'Sleepy group', pub: true }, '203.0.113.128');
    await dirStub().stats(g.id, { online: 0, msgs1h: 0, members: 1, joinsWeek: 1, last: 0, av: [] });
    await (runInDurableObject as any)(dirStub(), (inst: any) => inst.ctx.storage.sql.exec('UPDATE grp SET last = ? WHERE id = ?', Date.now() - 8 * 86400000, g.id));
    expect((await list()).some((x) => x.id === g.id)).toBe(false);
    expect(await dirStub().get({ id: g.id })).toMatchObject({ resting: true });
    const A = await connect('/ws/group/' + g.id, { device: dev('g2-rest') }); await A.next('joined');   // members still use it
    A.send({ t: 'msg', id: 'wake1', text: 'anyone here?' }); await A.next('sent');
    await (runInDurableObject as any)(env.CHATROOM.get(env.CHATROOM.idFromName('g:' + g.id)), async (inst: any) => { inst.lastStats = 0; await inst.pushStats(); });
    await sleep(50);
    expect(await dirStub().get({ id: g.id })).toMatchObject({ resting: false, back: true });
    A.ws.close();
  });
  it('3 reports from different devices in 24 h hide it (members are told, joins refused); the admin restores it', async () => {
    const g = await make(dev('g2-rep'), { title: 'Reported group', pub: true }, '203.0.113.129');
    const socks = [];
    for (let i = 0; i < 3; i++) {
      const s = await connect('/ws/group/' + g.id, { device: dev('g2-r' + i) }); await s.next('joined'); socks.push(s);
    }
    socks[0].send({ t: 'report', target: 'group', reason: 'spam' }); await socks[0].next('reported');
    socks[0].send({ t: 'report', target: 'group', reason: 'spam' }); await socks[0].next('reported');   // the same device twice = one
    expect((await dirStub().get({ id: g.id })).hidden).toBe(false);
    socks[1].send({ t: 'report', target: 'group', reason: 'spam' }); await socks[1].next('reported');
    socks[2].send({ t: 'report', target: 'group', reason: 'hate' });
    expect(await socks[2].next('group_closed')).toMatchObject({ reason: 'hidden' });
    expect((await list()).some((x) => x.id === g.id)).toBe(false);
    const late = await connect('/ws/group/' + g.id, { device: dev('g2-r9') });
    expect((await late.next('error')).code).toBe('group_unavailable');
    const al = ((await (await admin('/admin/groups')).json()) as any).groups.find((x: any) => x.id === g.id);
    expect(al).toMatchObject({ hidden: true, reports: 3 });
    expect(await (await admin('/admin/group-hide', { id: g.id, on: false })).json()).toMatchObject({ ok: true });
    const back = await connect('/ws/group/' + g.id, { device: dev('g2-r9') });
    expect((await back.next('joined')).pub).toBe(true);
    back.ws.close();
  });
});

describe('Groups 2.0 Part 2: link pages data', () => {
  it('/group-info: a public group by slug, a private one only by its current code; gone → 404 + similar; /groups-sitemap lists public, not resting', async () => {
    const pub = await make(dev('g2-link-a'), { title: 'Link test cricket', icon: '🏏', pub: true }, '203.0.113.140');
    const priv = await make(dev('g2-link-b'), { title: 'Link test private', pub: false }, '203.0.113.141');
    const a = (await (await SELF.fetch('https://stranger.test/group-info?slug=' + pub.slug)).json()) as any;
    expect(a).toMatchObject({ ok: true, group: { id: pub.id, title: 'Link test cricket', emoji: '🏏', pub: true, resting: false } });
    expect(a.group.code).toBeUndefined();
    const bySlug = await SELF.fetch('https://stranger.test/group-info?slug=' + priv.slug);   // a private group is never found by slug
    expect(bySlug.status).toBe(404);
    const b = (await (await SELF.fetch('https://stranger.test/group-info?code=' + priv.code)).json()) as any;
    expect(b).toMatchObject({ ok: true, group: { id: priv.id, pub: false, code: priv.code } });
    const none = await SELF.fetch('https://stranger.test/group-info?slug=no-such-group-here');
    expect(none.status).toBe(404);
    expect(((await none.json()) as any).gone).toBe(true);
    const sm = (await (await SELF.fetch('https://stranger.test/groups-sitemap')).json()) as any;
    expect(sm.groups.some((g: any) => g.slug === pub.slug)).toBe(true);
    expect(sm.groups.some((g: any) => g.slug === priv.slug)).toBe(false);
  });
});

describe('Groups 2.0 Part 3: invites', () => {
  it('a join through my ?ref= counts once the person sends 3 messages (badge + goal); same network / not a member / myself never count', { timeout: 30000 }, async () => {
    const g = await make(dev('g3-own'), { title: 'Invite test', pub: true }, '203.0.113.150');
    const O = await connect('/ws/group/' + g.id, { device: dev('g3-own') }, { ip: '198.51.100.1' });
    const jo = await O.next('joined');
    expect(jo.myref).toMatch(/^r[0-9a-f]{12}$/);
    expect(jo).toMatchObject({ invited: 0, wallGoal: 10, brought: {} });
    // a second phone on the owner's own network: never counts (one person with two phones)
    const twin = await connect('/ws/group/' + g.id, { device: dev('g3-twin'), ref: jo.myref }, { ip: '198.51.100.1' }); await twin.next('joined');
    // a real invited person
    const I = await connect('/ws/group/' + g.id, { device: dev('g3-inv'), ref: jo.myref }, { ip: '198.51.100.2' });
    const ji = await I.next('joined');
    expect(ji.myref).not.toBe(jo.myref);
    for (let i = 0; i < 3; i++) { if (i) await sleep(3050); I.send({ t: 'msg', id: 'inv' + i, text: 'hello ' + i }); await I.next('sent'); }
    const inv = await O.next('invites');
    expect(inv).toMatchObject({ pub: jo.you.pub, brought: 1, invited: 1, wallGoal: 10 });
    for (let i = 0; i < 3; i++) { if (i) await sleep(3050); twin.send({ t: 'msg', id: 'tw' + i, text: 'me again ' + i }); await twin.next('sent'); }
    await sleep(200);
    expect(O.frames.filter((f: any) => f.t === 'invites').length).toBe(1);   // the twin's messages credit no one
    // my own invite code on my own join: nothing
    const S = await connect('/ws/group/' + g.id, { device: dev('g3-self'), ref: 'r000000000000' }, { ip: '198.51.100.3' }); await S.next('joined');   // not a member's code
    O.send({ t: 'members' });
    const ml = await O.next('members');
    expect(ml.list.find((m: any) => m.pub === jo.you.pub).brought).toBe(1);
    const again = await connect('/ws/group/' + g.id, { device: dev('g3-own') }, { ip: '198.51.100.1' });
    expect((await again.next('joined')).brought).toEqual({ [jo.you.pub]: 1 });
    for (const x of [O, twin, I, S, again]) x.ws.close();
  });
});

describe('group notifications', () => {
  it('a member who is not in the group hears "N new messages in <group>" on their friend socket — at most every 20 s (the app shows a toast at most every 2 min)', { timeout: 20000 }, async () => {
    const g = await make(dev('gn-a'), { title: 'Notify test', icon: '🔔', pub: true }, '203.0.113.160');
    const A = await connect('/ws/group/' + g.id, { device: dev('gn-a') }); await A.next('joined');
    const B = await connect('/ws/group/' + g.id, { device: dev('gn-b') }); await B.next('joined');
    A.ws.close(); await sleep(200);                                   // A leaves the group screen (still a member)
    const F = await connect('/ws/friend', { device: dev('gn-a') }); await F.next('friends');
    B.send({ t: 'msg', id: 'n1', text: 'anyone here?' }); await B.next('sent');
    expect(await F.next('group_activity', 4000)).toMatchObject({ group: g.id, title: 'Notify test', icon: '🔔', n: 1 });
    await sleep(3100);
    B.send({ t: 'msg', id: 'n2', text: 'hello??' }); await B.next('sent');
    await sleep(500);
    expect(F.frames.filter((f: any) => f.t === 'group_activity').length).toBe(1);   // throttled: one per 20 s
    // a member who IS in the group hears nothing on the friend socket
    const FB = await connect('/ws/friend', { device: dev('gn-b') }); await FB.next('friends');
    A.ws.close();
    const A2 = await connect('/ws/group/' + g.id, { device: dev('gn-a') }); await A2.next('joined');
    await sleep(3100);
    A2.send({ t: 'msg', id: 'n3', text: 'back' }); await A2.next('sent'); await sleep(400);
    expect(FB.frames.some((f: any) => f.t === 'group_activity')).toBe(false);
    await sleep(300);
    for (const x of [F, FB, A2, B]) x.ws.close();
  });
});

describe('Phase 1.4: members = unique people', () => {
  it('re-entering (a second socket from the same phone, a reconnect, two tabs) never adds a member or an "online" person; Active today counts unique writers', { timeout: 20000 }, async () => {
    const g = await make(dev('gm-own'), { title: 'Unique count', pub: true }, '203.0.113.160');
    const O = await connect('/ws/group/' + g.id, { device: dev('gm-own') }); expect((await O.next('joined')).members).toBe(1);
    const A1 = await connect('/ws/group/' + g.id, { device: dev('gm-a') }); expect(await A1.next('joined')).toMatchObject({ members: 2, count: 2, today: 0 });
    for (let i = 0; i < 3; i++) {   // the same phone again and again while its old sockets are still open
      const again = await connect('/ws/group/' + g.id, { device: dev('gm-a'), resume: '1' });
      expect(await again.next('joined')).toMatchObject({ members: 2, count: 2 });
      if (i === 2) { again.send({ t: 'msg', id: 'um1', text: 'hi all' }); await again.next('sent'); again.send({ t: 'msg', id: 'um2', text: 'again' }); }
    }
    await sleep(3200);
    const B = await connect('/ws/group/' + g.id, { device: dev('gm-b') });
    expect(await B.next('joined')).toMatchObject({ members: 3, count: 3, today: 1 });
    const st = await B.next('room_state');
    expect(st).toMatchObject({ count: 3, members: 3, today: 1 });
    for (const x of [O, A1, B]) x.ws.close();
  });
});

describe('Phase 2.3: group pushes', () => {
  it('an @mention or a reply reaches the member at once (even inside the 20 s window); the live frame carries the last message for the Chat list', { timeout: 20000 }, async () => {
    const g = await make(dev('gp-a'), { title: 'Mention test', pub: true }, '203.0.113.170');
    const A = await connect('/ws/group/' + g.id, { device: dev('gp-a') }); const ja = await A.next('joined');
    const B = await connect('/ws/group/' + g.id, { device: dev('gp-b') }); await B.next('joined');
    A.send({ t: 'msg', id: 'pm0', text: 'my message' }); await A.next('sent');
    A.ws.close(); await sleep(200);
    const F = await connect('/ws/friend', { device: dev('gp-a') }); await F.next('friends');
    B.send({ t: 'msg', id: 'pm1', text: 'kemon aso sobai' }); await B.next('sent');
    expect(await F.next('group_activity', 4000)).toMatchObject({ n: 1, last: { text: 'kemon aso sobai' } });
    await sleep(3100);
    B.send({ t: 'msg', id: 'pm2', text: 'hey @' + ja.you.nick + ' tumi?' }); await B.next('sent');
    expect(await F.next('group_activity', 4000)).toMatchObject({ mention: 'mention' });
    await sleep(3100);
    B.send({ t: 'msg', id: 'pm3', text: 'ha', re: 'pm0' }); await B.next('sent');
    expect(await F.next('group_activity', 4000)).toMatchObject({ mention: 'reply' });
    for (const x of [F, B]) x.ws.close();
  });
  it('app closed: batched push at most once per group per 2 h, none in quiet hours (1–8 AM BD); mentions always (silent at night); 2+ days away → one "come back" push per 2 days; muted → nothing', async () => {
    const stub = env.FRIEND.get(env.FRIEND.idFromName('push-rules-test')) as any;
    await (runInDurableObject as any)(stub, async (inst: any) => {
      const sent: any[] = []; inst.pushTo = async (d: any) => { sent.push(d); return 'pushed'; };
      const day = Date.UTC(2026, 11, 28, 6) - 6 * 3600000;          // 06:00 BD = 00:00 UTC … use noon BD below
      const noon = Date.UTC(2026, 11, 28, 6), night = Date.UTC(2026, 11, 27, 21);   // 12:00 BD, 03:00 BD
      inst.setKv('seen', String(noon - 3600000));
      const a = { group: 'gX', title: 'আড্ডা', icon: '💬', n: 5 };
      expect(await inst.groupActivity(a, noon)).toBe('pushed');
      expect(sent.at(-1)).toMatchObject({ k: 'group', n: 'আড্ডা', c: '5' });
      expect(await inst.groupActivity(a, noon + 3600000)).toBe('throttled');           // within 2 h
      expect(await inst.groupActivity(a, noon + 2 * 3600000 + 1)).toBe('pushed');
      expect(await inst.groupActivity({ ...a, group: 'gY' }, night)).toBe('quiet');      // quiet hours
      expect(await inst.groupActivity({ ...a, group: 'gY', mention: 'mention', from: 'Tiger-1' }, night)).toBe('pushed');
      expect(sent.at(-1)).toMatchObject({ k: 'gmention', c: 'Tiger-1', s: '1' });
      inst.setKv('seen', String(noon - 3 * 86400000));                                   // away 3 days
      expect(await inst.groupActivity({ ...a, group: 'gZ' }, noon)).toBe('reengaged');
      expect(sent.at(-1)).toMatchObject({ k: 'greengage' });
      expect(await inst.groupActivity({ ...a, group: 'gW' }, noon + 86400000)).toBe('throttled');   // once per 2 days
      inst.setKv('gmute', JSON.stringify(['gM']));
      expect(await inst.groupActivity({ ...a, group: 'gM', mention: 'reply' }, noon)).toBe('muted');
      expect(day).toBeLessThan(noon);
    });
  });
});
