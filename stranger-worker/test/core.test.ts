// Pure rules shared by both backends: filters, matching, limits, moderation, protocol.
import { describe, it, expect } from 'vitest';
import { checkMessage, remember } from '../../stranger-core/filters.js';
import { pickPartner, sweep, matchShard } from '../../stranger-core/matching.js';
import { Bucket, allowMessage, messageBucket } from '../../stranger-core/limits.js';
import { shouldSuspend, usageStage } from '../../stranger-core/moderation.js';
import { parseClient, cleanInterests, roomLabel, LIMITS } from '../../stranger-core/protocol.js';
import { persona, publicKey } from '../../stranger-core/identity.js';

describe('filters', () => {
  const blocked: [string, string][] = [
    ['visit www.example.com', 'link'], ['go to https://x.io/a', 'link'], ['example dot com', 'link'], ['t.me/someone', 'link'],
    ['mail me a.b@gmail.com', 'email'], ['abc at gmail dot com', 'email'],
    ['01712 345 678', 'phone'], ['+880 1712-345678', 'phone'], ['০১৭১২৩৪৫৬৭৮', 'phone'], ['zero one seven one two three four five six seven eight', 'phone'],
    ['@coolguy123 hi', 'handle'], ['add me on insta: cool_guy', 'handle'], ['whatsapp e knock dao', 'handle'], ['my telegram id is x', 'handle'],
    ['f u c k you', 'language'], ['you are a b1tch', 'language'], ['send nudes', 'language'],
    ['tui ekta khanki', 'language'], ['shuorer bachcha', 'language'], ['শালা খানকি', 'language'], ['মাদারচোদ', 'language'],
  ];
  for (const [text, reason] of blocked) it(`blocks "${text}" (${reason})`, () => expect(checkMessage(text)).toBe(reason));
  const fine = ['hello there, how are you?', 'my therapist is nice', 'i love gud food', 'The pod is ready', 'গুদাম বন্ধ', 'kemon acho? ami valo achi',
    'I scored 95 in maths', 'It costs 1,200 taka', 'see you at 7', 'আমি ঢাকায় থাকি', 'it was good good good', 'class at 10 am tomorrow'];
  for (const text of fine) it(`lets "${text}" through`, () => expect(checkMessage(text)).toBeNull());
  it('blocks the same message sent a third time within a minute', () => {
    const rec: any[] = [];
    const verdicts = [0, 1, 2].map(() => { const v = checkMessage('hi there', { recent: rec }); remember(rec, 'hi there'); return v; });
    expect(verdicts).toEqual([null, null, 'repeat']);
  });
  it('extra terms from settings are blocked too', () => expect(checkMessage('that is bananas', { extraTerms: ['bananas'] })).toBe('language'));
});

describe('matching', () => {
  const w = (id: string, interests: string[] = [], since = 0, extra = {}) => ({ id, key: 'k' + id, interests, since, blocked: [], ...extra });
  it('prefers the person with the most shared interests', () => {
    const r = pickPartner(w('a', ['music', 'tech']), [w('b', ['music']), w('c', ['music', 'tech'])], 100);
    expect(r!.partner.id).toBe('c');
    expect(r!.common.sort()).toEqual(['music', 'tech']);
  });
  it('with interests and no overlap: waits, then anyone after 8 s', () => {
    expect(pickPartner(w('a', ['music'], 0), [w('b', ['cricket'], 0)], 1000)).toBeNull();
    expect(pickPartner(w('a', ['music'], 0), [w('b', ['cricket'], 0)], LIMITS.randomAfterMs + 1)!.partner.id).toBe('b');
  });
  it('without interests: anyone straight away', () => expect(pickPartner(w('a'), [w('b')], 0)!.partner.id).toBe('b'));
  it('never someone either side blocked, nor the stranger you just skipped, nor yourself', () => {
    expect(pickPartner(w('a', [], 0, { blocked: ['kb'] }), [w('b')], 0)).toBeNull();
    expect(pickPartner(w('a'), [w('b', [], 0, { blocked: ['ka'] })], 0)).toBeNull();
    expect(pickPartner(w('a', [], 0, { last: 'kb' }), [w('b')], 0)).toBeNull();
    expect(pickPartner(w('a'), [{ ...w('x'), key: 'ka' }], 0)).toBeNull();
  });
  it('the stranger you just met: avoided while anyone else is there; after 10 s alone, you can meet them again (never a blocked person)', () => {
    expect(pickPartner(w('a', [], 0, { last: 'kb' }), [w('b'), w('c')], 0)!.partner.id).toBe('c');
    expect(pickPartner(w('a', [], 0, { last: 'kb' }), [w('b', [], 0, { last: 'ka' }), w('c')], LIMITS.repeatAfterMs + 5)!.partner.id).toBe('c');
    expect(pickPartner(w('a', [], 0, { last: 'kb' }), [w('b', [], 0, { last: 'ka' })], 5000)).toBeNull();
    expect(pickPartner(w('a', [], 0, { last: 'kb' }), [w('b', [], 0, { last: 'ka' })], LIMITS.repeatAfterMs)!.partner.id).toBe('b');
    expect(pickPartner(w('a', [], 0, { last: 'kb', blocked: ['kb'] }), [w('b')], LIMITS.repeatAfterMs + 5)).toBeNull();
    // the repeat pass never skips the interest rules for anyone else (someone with interests still waits 8 s for a stranger without)
    expect(pickPartner(w('a', ['music'], 0), [w('z', [], 0)], LIMITS.repeatAfterMs - 3000 > LIMITS.randomAfterMs ? 1000 : 1000)).toBeNull();
    const two = sweep([w('a', [], 0, { last: 'kb' }), w('b', [], 0, { last: 'ka' })], LIMITS.repeatAfterMs + 1);
    expect(two.map(([x, y]) => x.id + y.id)).toEqual(['ab']);
  });
  it('sweep pairs everyone it can, oldest first', () => {
    const pairs = sweep([w('a', [], 1), w('b', [], 2), w('c', [], 3), w('d', [], 4)], 10);
    expect(pairs.map(([x, y]) => x.id + y.id)).toEqual(['ab', 'cd']);
  });
  it('shards by region; one bucket keeps one pool per region', () => {
    expect(matchShard('bd', ['music'], 1)).toBe('bd:0');
    expect(matchShard('world', [], 4)).toBe('world:0');
    expect(matchShard('world', ['music'], 4)).toMatch(/^world:[0-3]$/);
    expect(matchShard('world', ['music', 'tech'], 4)).toBe(matchShard('world', ['music', 'zzz'], 4));
  });
});

describe('limits and moderation', () => {
  it('a token bucket refills over time', () => {
    const b = new Bucket(2, 1, 0);
    expect([b.take(1, 0), b.take(1, 0), b.take(1, 0), b.take(1, 1000)]).toEqual([true, true, false, true]);
  });
  it('flooding mutes for 30 s; a new device waits 10 s before its first message', () => {
    const s: any = { bucket: messageBucket(false, 0) };
    const res = Array.from({ length: 12 }, () => allowMessage(s, 0));
    expect(res.slice(0, 6).every((r) => r === null)).toBe(true);
    expect(res).toContain('muted');
    expect(allowMessage(s, 29000)).toBe('muted');
    const fresh: any = { bucket: messageBucket(true, 0), firstSeen: 0 };
    expect(allowMessage(fresh, 5000)).toBe('new_device');
    expect(allowMessage(fresh, 11000)).toBeNull();
  });
  it('3 reports from different people within 24 h suspend; the same person 3× does not', () => {
    expect(shouldSuspend([{ reporter: 'a', at: 0 }, { reporter: 'a', at: 1 }, { reporter: 'a', at: 2 }], 10)).toBe(false);
    expect(shouldSuspend([{ reporter: 'a', at: 0 }, { reporter: 'b', at: 1 }, { reporter: 'c', at: 2 }], 10)).toBe(true);
    expect(shouldSuspend([{ reporter: 'a', at: 0 }, { reporter: 'b', at: 1 }, { reporter: 'c', at: 2 }], 25 * 3600 * 1000)).toBe(false);
  });
  it('usage stages: 90 % stops room joins, 95 % stops new sessions', () => {
    expect(usageStage(89999, 100000)).toMatchObject({ roomsOpen: true, newSessions: true });
    expect(usageStage(90000, 100000)).toMatchObject({ roomsOpen: false, newSessions: true });
    expect(usageStage(95000, 100000)).toMatchObject({ roomsOpen: false, newSessions: false });
  });
});

describe('protocol', () => {
  it('only text frames, known types and allowed fields', () => {
    expect(parseClient(new ArrayBuffer(4) as any)).toEqual({ ok: false, code: 'text_only' });
    expect(parseClient('{"t":"image","data":"x"}')).toEqual({ ok: false, code: 'bad_type' });
    expect(parseClient('{"t":"msg","text":"hi","evil":1}')).toEqual({ ok: true, msg: { t: 'msg', text: 'hi', id: undefined } });
    expect(parseClient(JSON.stringify({ t: 'msg', text: 'x'.repeat(501) }))).toEqual({ ok: false, code: 'too_long' });
  });
  it('interests are cleaned and capped at 5', () => expect(cleanInterests(['Music!', 'music', 'Tech', 'a', 'b', 'c', 'd'])).toEqual(['music', 'tech', 'a', 'b', 'c']));
  it('room labels', () => expect([roomLabel('everyone', 1), roomLabel('everyone', 2)]).toEqual(['Everyone', 'Everyone #2']));
  it('personas are stable and keys never contain the device id', async () => {
    const k = await publicKey('s', 'device-abcdef-123456');
    expect(k).toMatch(/^[0-9a-f]{20}$/);
    expect(persona(k)).toEqual(persona(k));
  });
});
