// Stranger overflow server — the same protocol v1 as the Cloudflare worker (stranger-worker/PROTOCOL.md), in one
// process: matchmaking pools, 1-to-1 chats, topic rooms (sharded at 1,500), private groups, friend relay.
// Transport-free: a socket is { send(text), close(code, reason), meta } — server.js adapts uWebSockets.js to it and
// the tests use fake sockets. Rules (filters, limits, matching, moderation) come from the shared stranger-core.
import { PROTO, LIMITS, TOPIC_ROOMS, REGIONS, frame, parseClient, cleanNick, cleanInterests, roomLabel } from '../../stranger-core/protocol.js';
import { checkMessage, remember, abuseReason } from '../../stranger-core/filters.js';
import { contactMatch, CONTACT_REASONS, CONTACT_RULES } from '../../stranger-core/contact-filter.js';
import { allowMessage, messageBucket, Bucket, Window, NEW_DEVICE_MS } from '../../stranger-core/limits.js';
import { pickPartner, sweep, matchShard } from '../../stranger-core/matching.js';
import { publicKey, friendKey, ipHash, chatToken, validDevice, randomId, refKey, isRefKey, pairGameId, googleKey } from '../../stranger-core/identity.js';
import { verifyIdToken, googleKeys, googleAction } from '../../stranger-core/google.js';
import { parseMaskId, validLinkCode, handleShape } from '../../stranger-core/masks.js';
import { checkAmsg, okMsgId, okSealed, reportText } from '../../stranger-core/amsg.js';
import { KNOCK, okKnockId, parseLinkMask, knockGate, knockDeclined, knockHourOk, visitorLeft, acceptAway } from '../../stranger-core/knock.js';
import { pushEmpty, pushKind, pushData, cleanSub } from '../../stranger-core/push.js';
import { AGAIN_WINDOW_MS, RATE_AFTER_MS } from '../../stranger-core/moderation.js';
import { HUMAN, TURNSTILE_TEST, issueTicket, verifyTicket, verifyTurnstile, automationReason, machineRhythm, noteSend } from '../../stranger-core/human.js';
import { CALL, callPerm, setMine, setTheirs, dropPerm, bothAllow, inQuiet, attemptOk, askOk, okCallId, cleanSignal, cleanQuiet, callState, END_REASONS } from '../../stranger-core/calls.js';
import { ConfessEngine, bdMsOfDay } from '../../stranger-core/confess.js';
import { GROUP, bdDayStart, inQuietHours, mentionsIn, TEMPLATES, cleanTitle, cleanEmoji, checkGroupText, inferTags, uniqueSlug, nameKey, pickMerges } from '../../stranger-core/groups.js';
import { GameHost, GAMES } from '../../stranger-core/games.js';
import { LC, cleanLcMsg, lcAlias, lcAliasIndex, okRep, pushFor, GM_NUDGE, linkSetting, okLcPk, LC_REKEY_PER_DAY } from '../../stranger-core/linkchat.js';
import { awardsFor } from '../../stranger-core/gamepoints.js';
import { keepLocal, newMoveCode, cleanMoveCode, okMoveCode, MOVE, okLookup, okClaim, okChunk, NICK, okNickKey, cleanNickname, mergeNicks } from '../../stranger-core/account.js';
import { createHash, timingSafeEqual } from 'node:crypto';

const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const safeEqual = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && a.length > 0 && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export class Hub {
  /** @param {{ secret: string, adminToken?: string, store: any, vapid?: any, extraTerms?: string[], now?: () => number }} o */
  constructor(o) {
    this.o = o; this.store = o.store; this.now = o.now || Date.now;
    { const db = o.store.db; this.confess = new ConfessEngine({ all: (sq, ...a) => db.prepare(sq).all(...a), run: (sq, ...a) => { db.prepare(sq).run(...a); } }); }   // মাঝরাতের কনফেশন (same engine as the worker)
    this.cOffset = 0; this.cnow = () => this.now() + this.cOffset;   // the confession clock (tests may move it: STRANGER_TEST_CLOCK)
    this.confessTimer = setInterval(() => {   // the opt-in 12:00 AM "🌙 কনফেশন এখন খোলা" reminder (worker: ConfessionDO alarm)
      const m = bdMsOfDay(this.cnow());
      if (false && m < 60000) for (const ow of this.confess.takeReminders())   // Confess is retired: no reminders
       this.pushTo(ow, { k: 'confess' }, 1800, 'high').catch?.(() => {});
    }, 20000);
    this.confessTimer.unref?.();
    this.pools = new Map();     // shard → Set<sock>
    this.inviteTimes = new Map();   // device → group invite times (10 an hour)
    this.chats = new Map();     // id → { members, socks: Map<device, sock>, ended, history, adds: Set, common, timer }
    this.rooms = new Map();     // "r:<room>#<n>" | "g:<id>" → { socks: Set, history, typing: Map, meta? }
    this.dir = new Map();       // Groups 2.0 directory (same rules as the worker's DirectoryDO): id → row
    this.dirCreates = [];       // { dev, iph, at } (5 groups per device a day)
    this.dirReports = new Map();  // id → Map<dev, at>
    this.friendSocks = new Map(); // friendKey → Set<sock>
    this.doors = new Map();       // owner's friend key → { socks: Set<sock>, book } (visitors waiting at an anonymous link)
    this.deviceKnocks = new Window(KNOCK.perDevice10Min, 600000);
    this.again = new Map();       // chat id → Set<sock> ("Talk again": both within 60 s)
    this.ipConnects = new Window(o.ipConnectsPerMin || 60, 60000);   // like the worker: 60 new sockets per IP per minute
    this.ipApi = new Window(600, 60000);   // same as the worker: Bangladeshi mobile networks put many people behind ONE address (CGNAT)
    this.deviceMatches = new Window(HUMAN.matchesPer10Min, 600000);
    this.deviceJoins = new Window(30, 600000);   // group chat joins per device in 10 minutes   // Part E: > 20 matches per device in 10 min → refused
    this.turnstile = o.turnstile || { enabled: false };              // { enabled, siteKey, secret, preview, testSecret, verify? }
    this.timer = setInterval(() => this.sweepAll(), 1000);
    // Part 5C: the one "make your own Guess Me link" reminder for link visitors (worker: FriendDO alarm)
    this.nudgeTimer = setInterval(() => { for (const ow of this.store.gmNudgeDue(this.now())) this.gmNudgeFire(ow); }, 60000);
    this.nudgeTimer.unref?.();
    this.lcTimer = setInterval(() => { for (const id of this.store.lcOld(this.now() - LC.keepMs)) this.lcRemove(id, ''); }, 3600000);   // 90 days quiet → gone (worker: LinkChatDO alarm)
    this.lcTimer.unref?.();
    this.timer.unref?.();
    this.typingTimer = setInterval(() => this.flushRooms(), LIMITS.typingEveryMs);
    this.typingTimer.unref?.();
  }
  stop() { clearInterval(this.timer); clearInterval(this.typingTimer); clearInterval(this.nudgeTimer); clearInterval(this.lcTimer); for (const c of this.chats.values()) clearTimeout(c.timer); }

  online() {
    let match = 0, chat = 0, room = 0, group = 0; const rooms = {};
    for (const s of this.pools.values()) match += s.size;
    for (const c of this.chats.values()) chat += c.socks.size;
    for (const [name, r] of this.rooms) {
      if (name.startsWith('g:')) group += r.socks.size;
      else { room += r.socks.size; const n = name.slice(2).split('#')[0]; rooms[n] = (rooms[n] || 0) + r.socks.size; }
    }
    return { total: match + chat + room + group, match, chat, room, group, rooms };
  }

  // ── identity + checks (the worker's identify()) ──
  // nick = Mask ID ("SilentTiger#4821"), emoji = avatar id, hue = colour index (same as the worker)
  async identify(device, ip, lang = 'en') {
    if (!validDevice(device)) return { deny: ['error', { code: 'bad_device' }] };
    const s = this.o.secret;
    const [pub, friend, iph] = await Promise.all([publicKey(s, device), friendKey(s, device), ipHash(s, ip)]);
    const c = this.store.check(device, iph, lang === 'bn' ? 'bn' : 'en');
    if (c.banned) return { deny: ['banned', { until: c.until }] };
    const m = c.mask;
    return { who: { device, pub, friend, iph, firstSeen: c.firstSeen, nick: m.id, emoji: m.avatar, hue: m.color }, mask: m, botFlag: !!c.botFlag };
  }
  say(sock, t, data = {}, code = 4000) { try { sock.send(frame(t, data)); sock.close(code, t); } catch (_) {} }

  /** A new WebSocket for `path` with query `q` (URLSearchParams). Returns after the socket is set up or refused. */
  async open(path, q, ip, sock) {
    if (q.get('age') !== '18') return this.say(sock, 'rules_required');
    if (!this.ipConnects.hit(ip)) return this.say(sock, 'error', { code: 'slow_down' });
    const { who, deny } = await this.identify(q.get('device') || '', ip, q.get('lang') || 'en');
    if (deny) return this.say(sock, deny[0], deny[1], deny[0] === 'banned' ? 4003 : 4000);
    // Part E: every socket needs this device's human ticket (the worker answers 403; here the socket is already open)
    if (this.turnstile.enabled && !(await verifyTicket(this.o.secret, who.device, q.get('ticket') || ''))) return this.say(sock, 'error', { code: 'human_required' }, 4401);
    if (path === '/ws/match' && !q.get('again') && !q.get('knock') && !q.get('answer') && !this.deviceMatches.hit(who.device)) return this.say(sock, 'error', { code: 'slow_down' });
    if ((path.startsWith('/ws/room/') || path.startsWith('/ws/group/')) && q.get('resume') !== '1' && !this.deviceJoins.hit(who.device)) return this.say(sock, 'error', { code: 'slow_down' });
    sock.meta = { who, kind: '', key: '', st: null, pk: /^[A-Za-z0-9_-]{80,100}$/.test(q.get('pk') || '') ? q.get('pk') : '' };   // this search's public key (end-to-end encryption)
    let m;
    if (path === '/ws/match' && q.get('again')) return this.openAgain(sock, who, q.get('again'), q.get('token') || '');
    if (path === '/ws/match' && q.get('cknock')) return this.openKnock(sock, who, '', q.get('kid') || '', q.get('cknock'));
    if (path === '/ws/match' && q.get('rknock')) return this.openKnock(sock, who, '', q.get('kid') || '', '', q.get('rknock'));
    if (path === '/ws/match' && q.get('knock')) return this.openKnock(sock, who, q.get('knock'), q.get('kid') || '');
    if (path === '/ws/match' && q.get('answer')) return this.answerKnock(sock, who, q.get('answer'));
    if (path === '/ws/match') return this.openMatch(sock, who, q);
    if ((m = path.match(/^\/ws\/chat\/([a-z0-9]{8,32})$/))) return this.openChat(sock, who, m[1], q.get('token') || '');
    if ((m = path.match(/^\/ws\/room\/([a-z]+)$/))) return this.openRoom(sock, who, m[1]);
    if ((m = path.match(/^\/ws\/group\/([a-z0-9]{8,32})$/)) && this.dirMerged()[m[1]]) return this.say(sock, 'group_merged', this.dirMerged()[m[1]]);
    if ((m = path.match(/^\/ws\/group\/([a-z0-9]{8,32})$/))) return this.openGroup(sock, who, m[1], q.get('owner'), q.get('code') || '', (q.get('ref') || '').slice(0, 40));
    if (path === '/ws/friend') return this.openFriend(sock, who);
    if ((m = path.match(/^\/ws\/lchat\/([a-z0-9]{24})$/))) return this.openLink(sock, who, m[1], q.get('rep') || '');
    if ((m = path.match(/^\/ws\/fgame\/([a-f0-9]{24})$/))) return this.openFriendGame(sock, who, m[1], q.get('token') || '');
    return this.say(sock, 'error', { code: 'not_found' });
  }

  limits(sock) {
    if (!sock.meta.st) {
      const isNew = this.now() - sock.meta.who.firstSeen < NEW_DEVICE_MS;
      sock.meta.st = { bucket: messageBucket(isNew, this.now()), recent: [], firstSeen: isNew ? sock.meta.who.firstSeen : undefined, lastSent: 0, lastTyping: 0,
        req: new Bucket(5, 5 / 3600) };
    }
    return sock.meta.st;
  }

  // ── matchmaking ──
  openMatch(sock, who, q) {
    const region = REGIONS.includes(q.get('region')) ? q.get('region') : 'world';
    const interests = cleanInterests((q.get('interests') || '').split(','));
    const shard = matchShard(region, interests, 1);   // one pool per region: overflow never splits the pool
    Object.assign(sock.meta, { kind: 'match', key: shard, interests, since: this.now(), blocked: [], last: q.get('last') || undefined, ready: false });
    if (!this.pools.has(shard)) this.pools.set(shard, new Set());
    this.pools.get(shard).add(sock);
    sock.send(frame('queued', { interests, region }));
  }
  /** "Talk again": the two people of an ended chat, both within 60 s → a new chat. */
  async openAgain(sock, who, chat, token) {
    if (!/^[a-z0-9]{8,32}$/.test(chat) || !safeEqual(await chatToken(this.o.secret, chat, who.device), token)) return this.say(sock, 'error', { code: 'bad_token' });
    Object.assign(sock.meta, { kind: 'again', key: chat, since: this.now() });
    if (!this.again.has(chat)) this.again.set(chat, new Set());
    const set = this.again.get(chat);
    for (const o of [...set]) if (o.meta.who.device === who.device) { set.delete(o); o.close(1000, 'replaced'); }
    sock.send(frame('again_waiting', { ms: AGAIN_WINDOW_MS }));
    const other = [...set].find((o) => o.meta.who.device !== who.device);
    if (other) { this.again.delete(chat); return this.pair(sock, other, [], true); }
    set.add(sock);
    const t = setTimeout(() => { if (set.has(sock)) { set.delete(sock); if (!set.size) this.again.delete(chat); sock.send(frame('again_timeout')); sock.close(1000, 'timeout'); } }, AGAIN_WINDOW_MS);
    t.unref?.();
  }
  // ── "My anonymous link": visitors wait at one person's door (same rules as the worker's MatchmakerDO "knock:") ──
  linkOn(owner) { return this.store.kv(owner, 'link') === '1'; }
  liveOwner(owner) { return (owner && this.store.kv(owner, 'merged_into')) || owner; }   // (worker: liveOwner) a merged account's visitors reach the kept one
  /** (worker: FriendBox.linkLive) a link the old bug switched off comes back on for a visitor — no deliberate off, a real owner */
  linkLive(owner) {
    if (this.linkOn(owner)) return true;
    if (this.store.kv(owner, 'link_off') || !(this.store.kv(owner, 'link_made') === '1' || this.store.linkHistory(owner))) return false;
    this.store.setKv(owner, 'link', '1'); this.store.setKv(owner, 'link_made', '1'); this.store.setKv(owner, 'link_restored', String(Date.now()));
    return true;
  }
  gmNudgeArm(owner) { if (!this.store.kv(owner, 'gm_nudge') && !this.linkOn(owner)) this.store.setKv(owner, 'gm_nudge', String(this.now() + GM_NUDGE.afterMs)); }
  /** one person, two accounts (same as the worker's mergeAccounts): messages copied in, the link keeps working, nothing deleted */
  mergeAccounts(wf, lf, li) {
    if (li.amsg) this.store.amsgCopy(lf, wf);
    if (li.link && !li.off && !this.linkOn(wf)) { this.store.setKv(wf, 'link', '1'); this.store.setKv(wf, 'link_made', '1'); }
    this.store.setKv(lf, 'merged_into', wf);
  }
  gmNudgeFire(owner) { this.store.setKv(owner, 'gm_nudge', 'done'); if (!this.linkOn(owner)) this.pushTo(owner, { k: 'gmnudge' }, 86400, 'low').catch(() => {}); }
  // the open requests (door.pend): kept when the visitor's page closes (stranger-core/knock.js; the worker's MatchmakerDO "pend")
  door(owner) { if (!this.doors.has(owner)) this.doors.set(owner, { socks: new Set(), book: {}, pend: new Map(), done: new Map() }); return this.doors.get(owner); }
  knocks(owner) { const d = this.doors.get(owner); return d ? [...d.pend.values()].map((e) => this.knockItem(e)) : []; }
  knockItem(e) { return { id: e.kid, pub: e.mem.pub, emoji: e.mem.emoji, hue: e.mem.hue, at: e.since, ...(e.src ? { src: e.src } : {}), ...(e.about ? { about: e.about } : {}), ...(e.away ? { away: true, push: !!e.push } : {}) }; }
  endKnock(sock, t, data = {}) { const o = sock.meta.key; this.doors.get(o)?.socks.delete(sock); sock.meta.kind = 'knocked'; this.say(sock, t, data, 1000); }
  knockGone(owner, id, missed = false) {
    const d = this.doors.get(owner), had = !!(d && d.pend.has(id)) || missed;
    if (d) { const e = d.pend.get(id); if (e) clearTimeout(e.timer); d.pend.delete(id); }
    this.toFriend(owner, 'knock_gone', missed ? { id, missed: true } : { id });
    if (!missed || !had || !this.linkOn(owner)) return;
    const list = JSON.parse(this.store.kv(owner, 'notices') || '[]').filter((n) => n.id !== 'km' + id);
    const km = list.filter((n) => n.kind === 'knock_missed'), keep = new Set(km.slice(-19).map((n) => n.id));   // the last 20 missed requests
    this.store.setKv(owner, 'notices', JSON.stringify([...list.filter((n) => n.kind !== 'knock_missed' || keep.has(n.id)), { id: 'km' + id, kind: 'knock_missed', at: this.now() }].slice(-50)));
  }
  /** a request's own clock: a day at most; a visitor who left without notifications → missed after the grace minute */
  knockTimer(owner, e) {
    clearTimeout(e.timer);
    const at = e.missAt && ![...(this.doors.get(owner)?.socks || [])].some((s) => s.meta.kid === e.kid) ? Math.min(e.missAt, e.since + KNOCK.waitMs) : e.since + KNOCK.waitMs;
    e.timer = setTimeout(() => {
      const d = this.doors.get(owner); if (!d || d.pend.get(e.kid) !== e) return;
      for (const s of [...d.socks]) if (s.meta.kid === e.kid) this.endKnock(s, 'knock_timeout');
      this.knockGone(owner, e.kid, true);
    }, Math.max(10, at - this.now()));
    e.timer.unref?.();
  }
  /** the visitor's page closed (cancel = their own "Cancel": gone at once) */
  visitorGone(sock, cancel) {
    const { key: owner, kid } = sock.meta, d = this.doors.get(owner), e = d && d.pend.get(kid);
    d?.socks.delete(sock); sock.meta.kind = 'knocked';
    if (!e || [...d.socks].some((s) => s.meta.kid === kid)) return;
    if (cancel) return this.knockGone(owner, kid);
    const push = Object.keys(this.pushSubs(e.mem.friend)).some((k) => pushFor(k, 'knock_ok'));
    Object.assign(e, visitorLeft(push, this.now()));
    if (e.missAt && this.o.knockGraceMs) e.missAt = e.away + this.o.knockGraceMs;   // (tests only: STRANGER_TEST_CLOCK + STRANGER_KNOCK_GRACE_MS)
    this.knockTimer(owner, e);
    this.toFriend(owner, 'knock', this.knockItem(e));
  }
  async openKnock(sock, who, link, kid, cpost = '', rmsg = '') {
    if (!okKnockId(kid)) return this.say(sock, 'error', { code: 'bad_knock' });
    if (!this.deviceKnocks.hit(who.device)) return this.say(sock, 'error', { code: 'slow_down' });
    let owner = '', about = '';
    if (rmsg) {   // "Reply" on a 💌 message: a chat request back to whoever left it (never who)
      const sender = okMsgId(rmsg) ? this.store.amsgSender(who.friend, rmsg) : null;
      if (!sender || sender === who.friend || this.store.amsgBlocked(sender, who.friend) || this.store.lcBlocked(sender, who.pub)) return this.say(sock, 'knock_off');
      owner = sender;
    } else if (cpost) { return this.say(sock, 'knock_off');   // Confess is retired: no new chats from a confession
    } else if (false) {
      const t = this.confess.messageThread(who.device, cpost);
      if (!t.ok) return t.error === 'slow_down' ? this.say(sock, 'error', { code: 'slow_down' }) : this.say(sock, t.error === 'threads_full' ? 'knock_busy' : 'knock_off');
      owner = t.owner; about = String(t.alias || '').slice(0, 40);
      if (this.store.lcBlocked(owner, who.pub)) return this.say(sock, 'knock_off');
      if (owner === who.friend) return this.say(sock, 'error', { code: 'mask_is_you' });
    } else {
      const id = parseLinkMask(link), device = id ? this.store.resolveMask(id.name, id.num) : null;
      owner = device ? this.liveOwner(await friendKey(this.o.secret, device)) : '';
      if (owner && owner === who.friend) return this.say(sock, 'error', { code: 'mask_is_you' });
      if (!owner || !this.linkLive(owner) || this.store.lcBlocked(owner, who.pub)) return this.say(sock, 'knock_off');   // off or no such Mask: the same answer
      if (!this.knockHour) this.knockHour = new Map();
      const hl = this.knockHour.get(who.device) || [];
      if (!knockHourOk(hl, kid)) return this.say(sock, 'knock_wait', { ms: 3600000 }, 1000);   // 5 new chat requests an hour (same as the worker)
      this.knockHour.set(who.device, hl);
    }
    const door = this.door(owner), now = this.now();
    const saved = door.done.get(kid);   // accepted while this page was away: straight to the saved chat
    if (saved && saved.device === who.device && now - saved.at < KNOCK.doneMs) return this.say(sock, 'knock_saved', { lc: saved.lc }, 1000);
    let since = now;
    for (const o of [...door.socks]) if (o.meta.who.device === who.device) {   // the same visitor again: the newer socket wins, the clock keeps running
      if (o.meta.kid !== kid) this.knockGone(owner, o.meta.kid);
      this.endKnock(o, 'replaced');
    }
    for (const e of [...door.pend.values()]) if (e.kid !== kid && e.mem.device === who.device) this.knockGone(owner, e.kid);   // an older request of theirs (page away)
    const prev = door.pend.get(kid); if (prev) since = prev.since;
    const liveKids = new Set([...door.socks].map((s) => s.meta.kid));
    if (door.socks.size + [...door.pend.keys()].filter((k) => !liveKids.has(k) && k !== kid).length >= KNOCK.maxWaiting) return this.say(sock, 'knock_busy', {}, 1000);   // on the page + away
    const wait = knockGate(door.book, who.pub, kid, now);
    if (wait) return this.say(sock, 'knock_wait', { ms: wait }, 1000);
    const src = rmsg ? 'reply' : cpost ? 'confess' : '';
    Object.assign(sock.meta, { kind: 'knock', key: owner, kid, since, src, about });
    door.socks.add(sock);
    const e = prev || { kid, owner };
    Object.assign(e, { mem: { device: who.device, friend: who.friend, pub: who.pub, nick: who.nick, emoji: who.emoji, hue: who.hue, pk: sock.meta.pk || '' }, since, src, about, away: 0, push: false, missAt: 0 });
    door.pend.set(kid, e); this.knockTimer(owner, e);
    sock.send(frame('knock_waiting', { ms: Math.max(1000, since + KNOCK.waitMs - now) }));
    if (this.toFriend(owner, 'knock', this.knockItem(e))) return;
    if (!src) sock.send(frame('knock_offline', {}));   // the owner isn't in the app (same as the worker): a push; the visitor keeps waiting
    const pushed = JSON.parse(this.store.kv(owner, 'knock_pushed') || '[]');   // one push per request (not one a minute)
    if (pushed.includes(kid)) return;
    this.store.setKv(owner, 'knock_pushed', JSON.stringify([...pushed, kid].slice(-KNOCK.pushedKeep)));
    await this.pushTo(owner, { k: src === 'reply' ? 'reply' : 'knock' }, 86400, 'high');
  }
  /** the owner lets a visitor in (only ever their own door) → a normal match */
  answerKnock(sock, who, kid) {
    const d = this.doors.get(who.friend), ask = [...(d?.socks || [])].find((s) => s.meta.kid === kid), e = d?.pend.get(kid);
    if (ask) { this.knockGone(who.friend, kid); ask.meta.kind = 'knocked'; d.socks.delete(ask); sock.meta.kind = 'knocked'; return this.pair(sock, ask, [], false, true); }
    if (acceptAway(e) === 'saved') {   // the visitor's page is closed but they have notifications: a saved chat now, and a ping
      const id = randomId(12);
      this.lcInit(id, { device: who.device, friend: who.friend, pub: who.pub, nick: who.nick, emoji: who.emoji, hue: who.hue, pk: sock.meta.pk || '' }, e.mem, e.src || '');
      d.done.set(kid, { lc: id, device: e.mem.device, at: this.now() });
      this.knockGone(who.friend, kid);
      this.say(sock, 'knock_saved', { lc: id }, 1000);
      this.pushTo(e.mem.friend, { k: 'knock_ok', f: id, n: String(who.nick || '').slice(0, 40) }, 86400, 'high').catch(() => {});
      return;
    }
    this.knockGone(who.friend, kid, !!e);   // they left without notifications: missed — never an empty chat
    return this.say(sock, 'knock_gone', {}, 1000);
  }
  w(sock) { const m = sock.meta; return { id: m.who.device, key: m.who.pub, interests: m.interests, since: m.since, blocked: m.blocked, last: m.last, sock }; }
  tryMatch(sock) {
    // a searcher not heard from for 35 s is a ghost (left while offline): never matched (same as the worker)
    const now = this.now(), ghosts = [...this.pools.get(sock.meta.key)].filter((s) => s !== sock && now - Math.max(s.meta.heard || 0, s.meta.since || 0) > LIMITS.staleSocketMs - 10000);
    for (const g of ghosts) { this.pools.get(sock.meta.key)?.delete(g); try { g.close(4005, 'stale'); } catch (_) {} }
    const pool = [...this.pools.get(sock.meta.key)].filter((s) => s !== sock && s.meta.ready).map((s) => this.w(s));
    const hit = pickPartner(this.w(sock), pool, this.now());
    if (hit) this.pair(sock, hit.partner.sock, hit.common);
  }
  sweepAll() {
    for (const pool of this.pools.values()) {
      const ready = [...pool].filter((s) => s.meta.ready).map((s) => this.w(s));
      for (const [a, b, common] of sweep(ready, this.now())) this.pair(a.sock, b.sock, common);
    }
  }
  async pair(a, b, common, again = false, knock = false) {
    for (const s of [a, b]) if (s.meta.kind === 'match') this.pools.get(s.meta.key)?.delete(s);
    const id = randomId(12);
    const members = [a.meta.who, b.meta.who];
    const chat = { members, socks: new Map(), ended: false, endedAt: 0, history: [], adds: new Set(), common };
    chat.timer = setTimeout(() => { if (chat.socks.size < 2 && !chat.ended) { this.endChat(id, chat); for (const s of chat.socks.values()) s.send(frame('peer_left')); } }, 20000);
    chat.timer.unref?.();
    this.chats.set(id, chat);
    // a random stranger stays "Stranger" (avatar only) until both tap Add friend
    const peer = (w) => ({ emoji: w.emoji, hue: w.hue, pub: w.pub, friend: w.friend });
    let lc = '';   // a link / 💌-reply / confession chat is also saved for both sides (worker: LinkChatDO)
    if (knock) {
      const mem = (s) => ({ device: s.meta.who.device, friend: s.meta.who.friend, pub: s.meta.who.pub, nick: s.meta.who.nick, emoji: s.meta.who.emoji, hue: s.meta.who.hue, pk: s.meta.pk || '' });
      this.lcInit(id, mem(a), mem(b), b.meta.src || a.meta.src || ''); lc = id;
    }
    for (const [me, other] of [[a, b], [b, a]]) {
      const token = await chatToken(this.o.secret, id, me.meta.who.device);
      try { me.send(frame('matched', { chat: id, token, peer: peer(other.meta.who), common, again, ...(knock ? { knock: true, ...(me.meta.src || other.meta.src ? { src: me.meta.src || other.meta.src } : {}) } : {}), peerPk: other.meta.pk || '', ...(lc ? { lc } : {}) })); me.meta.kind = 'matched'; me.close(1000, 'matched'); } catch (_) {}
    }
  }

  // ── saved link chats (stranger-core/linkchat.js; the worker's LinkChatDO + FriendDO lconv) ──
  lcOwnerShown(m) { return m.src ? { alias: lcAliasIndex(m.id + 'o'), emoji: m.o.emoji, hue: m.o.hue } : { nick: m.o.nick || '', emoji: m.o.emoji, hue: m.o.hue }; }
  lcConv(owner, id) { const r = this.store.lconvRow(owner, id); this.toFriend(owner, 'lconv', r || { id, gone: true }); }
  lcInit(id, o, v, src) {
    const now = this.now(), meta = { id, o, v, src };
    this.store.lcCreate(id, meta, now);
    this.store.lconvAdd(o.friend, { id, role: 'o', peer: { alias: lcAliasIndex(id), emoji: v.emoji, hue: v.hue }, src, at: now });
    this.store.lconvAdd(v.friend, { id, role: 'v', peer: this.lcOwnerShown(meta), src, at: now });
    this.gmNudgeArm(v.friend);
    this.lcConv(o.friend, id); this.lcConv(v.friend, id);
  }
  // the open sockets of one link chat: side → (rep → socket). Each app on each phone (rep) is its own "device" (Part 5D).
  lcSocks(id) { if (!this.lchats) this.lchats = new Map(); let s = this.lchats.get(id); if (!s) this.lchats.set(id, (s = { o: new Map(), v: new Map() })); return s; }
  lcAll(id, side) { return [...this.lcSocks(id)[side].values()]; }
  openLink(sock, who, id, rep0 = '') {
    const m = this.store.lcMeta(id);
    const side = m && (m.o.device === who.device ? 'o' : m.v.device === who.device ? 'v' : null);
    if (!side) { sock.send(frame('lgone', { why: 'deleted' })); return sock.close(4000, 'gone'); }
    if (side === 'v' && !this.store.ownerActive(m.o.device)) { sock.send(frame('lgone', { why: 'released' })); sock.close(4000, 'gone'); return this.lcRemove(id, ''); }   // a released name: closed for good
    const rep = okRep(rep0) ? rep0 : 'legacy-' + side;
    const socks = this.lcSocks(id), other = side === 'o' ? 'v' : 'o';
    const old = socks[side].get(rep); if (old && old !== sock) { socks[side].delete(rep); try { old.close(4001, 'replaced'); } catch (_) {} }
    Object.assign(sock.meta, { kind: 'lchat', key: id, side, rep });
    socks[side].set(rep, sock);
    this.store.lcRegister(id, side, rep, this.now());
    const hist = this.store.lcPending(id, side, rep, LC.histSend).map((r) => ({ seq: r.seq, id: r.id, mine: r.side === side, e: r.e, n: r.n, s: r.s, at: r.at }));
    const peer = side === 'o' ? { alias: lcAliasIndex(id), emoji: m.v.emoji, hue: m.v.hue } : this.lcOwnerShown(m);
    sock.send(frame('lc_open', { id, role: side, src: m.src, peer, myPk: m[side].pk, peerPk: m[other].pk, hist, peerRead: m['read_' + other] || 0, peerHere: socks[other].size > 0 }));
    for (const k of socks[other].values()) k.send(frame('lpresence', { here: true }));
    this.lcMarkRead(id, side);
  }
  /** same as the worker (LinkChatDO.rekey): a side's new PUBLIC key; every open app of both sides is told */
  lcRekey(id, side, pk, from) {
    const m = this.store.lcMeta(id); if (!m || !okLcPk(pk)) return { ok: false, error: 'bad' };
    if (m[side].pk === pk) return { ok: true, same: true };
    if (!this.lcRk) this.lcRk = new Map();
    const day = Math.floor(this.now() / 86400000), k = id + side, c = this.lcRk.get(k) || {}, n = c.d === day ? c.n : 0;
    if (n >= LC_REKEY_PER_DAY) return { ok: false, error: 'slow_down' };
    this.lcRk.set(k, { d: day, n: n + 1 });
    this.store.lcSetPk(id, side, pk);
    const socks = this.lcSocks(id), other = side === 'o' ? 'v' : 'o';
    for (const k2 of socks[side].values()) if (k2 !== from) k2.send(frame('lrekey', { myPk: pk }));
    for (const k2 of socks[other].values()) k2.send(frame('lrekey', { peerPk: pk }));
    return { ok: true };
  }
  lcMarkRead(id, side) {
    const m = this.store.lcMeta(id); if (!m) return;
    const top = this.store.lcTop(id);
    this.store.lcSetRead(id, side, top);
    this.store.lconvRead(m[side].friend, id); this.lcConv(m[side].friend, id);
    for (const k of this.lcAll(id, side === 'o' ? 'v' : 'o')) k.send(frame('lread', { seq: top }));
  }
  async lcMessage(sock, msg) {
    const id = sock.meta.key, side = sock.meta.side, m = this.store.lcMeta(id);
    if (!m) return;
    const other = side === 'o' ? 'v' : 'o', socks = this.lcSocks(id);
    if (msg.t === 'lmsg') {
      const now = this.now();
      if (msg.hp) { try { sock.close(1000, 'bye'); } catch (_) {} return; }   // the hidden honeypot was filled
      const st = this.limits(sock);
      if (machineRhythm(noteSend(st.times || (st.times = []), now))) { sock.send(frame('challenge', { why: 'rhythm' })); try { sock.close(4401, 'challenge'); } catch (_) {} return; }
      const limited = allowMessage(st, now);
      if (limited) return sock.send(frame('lerr', { id: msg.id, code: limited }));
      const c = cleanLcMsg(msg); if (!c) return sock.send(frame('lerr', { id: msg.id, code: 'bad' }));
      if (this.store.lcHas(id, c.id)) return;
      const seq = this.store.lcPut(id, side, c, now, LC.histMax);
      this.store.lcEnqueue(id, seq, side, sock.meta.rep);
      this.store.lcSetRead(id, side, seq);
      sock.send(frame('lack', { id: c.id, seq, at: now }));
      const theirsAll = this.lcAll(id, other), theirs = theirsAll.length ? theirsAll[0] : null;
      for (const k of theirsAll) k.send(frame('lmsg', { ...c, seq, at: now, mine: false }));
      for (const k of this.lcAll(id, side)) if (k !== sock) k.send(frame('lmsg', { ...c, seq, at: now, mine: true }));   // my other app
      this.store.lconvSet(m[side].friend, id, now, 0); this.lcConv(m[side].friend, id);
      this.store.lconvBump(m[other].friend, id, now, theirs ? 0 : 1); this.lcConv(m[other].friend, id);
      if (!theirs && !(this.friendSocks.get(m[other].friend)?.size)) {
        const r = this.store.lconvRow(m[other].friend, id);
        const name = r && r.peer.nick ? String(r.peer.nick).replace(/#\d+$/, '') : lcAlias(other === 'o' ? id : id + 'o', 'bn');
        await this.pushTo(m[other].friend, { k: 'lmsg', n: name, f: id }).catch(() => 'offline');
      }
      return;
    }
    if (msg.t === 'lgot') return this.store.lcAcked(id, side, sock.meta.rep, msg.upto, this.now());   // stored on that device
    if (msg.t === 'lrekey') { const r = this.lcRekey(id, side, String(msg.pk || ''), sock); sock.send(frame('lrekeyed', r)); return; }
    if (msg.t === 'lread') return this.lcMarkRead(id, side);
    if (msg.t === 'ltyping') { for (const k of this.lcAll(id, other)) k.send(frame('ltyping', {})); return; }
    if (msg.t === 'ldelete') return this.lcRemove(id, side, !!msg.block);
    if (msg.t === 'friend_add') {
      if (!this.lcAdds) this.lcAdds = new Map();
      const set = this.lcAdds.get(id) || new Set(); set.add(side); this.lcAdds.set(id, set);
      const a = m[side], b = m[other];
      if (set.has(other)) {
        this.addFriendBoth({ friend: a.friend, nick: a.nick, emoji: a.emoji, hue: a.hue }, { friend: b.friend, nick: b.nick, emoji: b.emoji, hue: b.hue });
        sock.send(frame('friend_added', { friend: b.friend, nick: b.nick, emoji: b.emoji, hue: b.hue }));
        for (const k of this.lcAll(id, other)) k.send(frame('friend_added', { friend: a.friend, nick: a.nick, emoji: a.emoji, hue: a.hue }));
      } else { sock.send(frame('friend_pending')); for (const k of this.lcAll(id, other)) k.send(frame('friend_asked')); }
      return;
    }
    if (msg.t === 'report') {
      const target = m[other], me = m[side];
      const transcript = (Array.isArray(msg.transcript) ? msg.transcript : []).slice(-50).map((x) => ({ from: x.mine ? 'reporter' : 'reported', text: String(x.text ?? '').slice(0, 500), at: Number(x.at) || 0, sentBy: 'reporter device' }));
      const r = this.store.report({ reporter: me.device, target: target.device, targetPub: target.pub, targetIph: '', targetMask: target.nick, context: 'anonymous link chat', reason: String(msg.reason || 'other').slice(0, 20), transcript });
      sock.send(frame('reported', { saved: r.saved }));
      return this.lcRemove(id, side, true);
    }
  }
  lcRemove(id, by, block = false) {
    const m = this.store.lcMeta(id); if (!m) return;
    for (const s of ['o', 'v']) { this.store.lconvDrop(m[s].friend, id); this.toFriend(m[s].friend, 'lconv', { id, gone: true }); }
    if (block && by === 'o') this.store.lcBlock(m.o.friend, m.v.pub);
    this.store.lcDrop(id);
    const socks = this.lcSocks(id);
    for (const s of ['o', 'v']) for (const k of socks[s].values()) { try { k.send(frame('lgone', { why: by ? (s === by ? 'mine' : 'theirs') : 'old' })); k.meta.kind = ''; k.close(1000, 'deleted'); } catch (_) {} }
    this.lchats.delete(id);
  }
  // ── a game between two friends (like the worker's ChatRoomDO "f:<id>"): game frames only ──
  async openFriendGame(sock, who, id, token) {
    if (!safeEqual(await chatToken(this.o.secret, 'f' + id, who.device), token)) return this.say(sock, 'error', { code: 'bad_token' });
    if (!this.fgames) this.fgames = new Map();
    let r = this.fgames.get(id); if (!r) this.fgames.set(id, (r = { socks: new Map() }));
    const old = r.socks.get(who.device); if (old) { r.socks.delete(who.device); old.close(4001, 'replaced'); }
    if (r.socks.size >= 2) return this.say(sock, 'error', { code: 'not_member' });
    Object.assign(sock.meta, { kind: 'fgame', key: id });
    r.socks.set(who.device, sock);
    sock.send(frame('fgame_ready', { you: { pub: who.pub, nick: who.nick } }));
    if (r.games) r.games.tick();
  }
  // ── 1-to-1 chat ──
  async openChat(sock, who, id, token) {
    const expect = await chatToken(this.o.secret, id, who.device);
    if (!safeEqual(expect, token)) return this.say(sock, 'error', { code: 'bad_token' });
    const chat = this.chats.get(id);
    if (!chat || !chat.members.some((m) => m.device === who.device)) return this.say(sock, 'error', { code: 'not_member' });
    if (chat.ended) return this.say(sock, 'error', { code: 'chat_ended' });
    const old = chat.socks.get(who.device);
    if (old) { chat.socks.delete(who.device); old.close(4001, 'replaced'); }   // the same device coming back (resume)
    Object.assign(sock.meta, { kind: 'chat', key: id });
    const peer = chat.members.find((m) => m.device !== who.device);
    const peerHere = chat.socks.has(peer.device);
    chat.socks.set(who.device, sock);
    sock.send(frame('chat_ready', { peerHere, common: chat.common }));
    {   // held messages + the other side's last 90 s (a dropped socket isn't always noticed at once); the app ignores ids it has
      const held = chat.pending || [], ids = new Set(held.map((p) => p.id));
      const recent = chat.history.filter((l) => l.from !== who.pub && l.id && !ids.has(l.id) && this.now() - l.at < 90000).map(({ from, ...rest }) => rest);
      for (const p of [...recent, ...held].sort((a, b) => a.at - b.at)) sock.send(frame('msg', p));
      chat.pending = [];
    }
    for (const [d, s] of chat.socks) if (d !== who.device) s.send(frame('peer_here'));
    if (peerHere) clearTimeout(chat.timer);
  }
  endChat(id, chat) {
    if (chat.ended) return;
    chat.ended = true; chat.endedAt = this.now();
    setTimeout(() => this.chats.delete(id), RATE_AFTER_MS + 60000).unref?.();   // kept only for ratings, then forgotten
  }
  /** For a rating: the other member of an ended 1-to-1 chat (within 15 min), or null. */
  peerOf(id, device) {
    const chat = this.chats.get(id);
    if (!chat || !chat.endedAt || this.now() - chat.endedAt > RATE_AFTER_MS || !chat.members.some((m) => m.device === device)) return null;
    return chat.members.find((m) => m.device !== device) || null;
  }

  // ── rooms + groups ──
  pickShard(room) {
    for (let s = 1; s < 1000; s++) { const r = this.rooms.get(`r:${room}#${s}`); if (!r || r.socks.size < LIMITS.roomShardMax) return s; }
    return 1;
  }
  room(name) { if (!this.rooms.has(name)) this.rooms.set(name, { socks: new Set(), history: [], typing: new Map(), dirty: false }); return this.rooms.get(name); }
  openRoom(sock, who, room) {
    if (!TOPIC_ROOMS.includes(room)) return this.say(sock, 'error', { code: 'no_room' });
    const shard = this.pickShard(room), name = `r:${room}#${shard}`, r = this.room(name);
    this.join(sock, who, name, r, { kind: 'room', room, label: roomLabel(room, shard), shard, owner: false, slowModeMs: 0 });
  }
  // ── private groups (same rules as the worker's ChatRoomDO "g:"): owned by a Mask, members, invites, link code ──
  createGroup(title, who, icon, opts = {}) {
    const id = randomId(9), ownerToken = randomId(16), code = randomId(8), now = this.now();
    const r = this.room('g:' + id);
    const members = new Map();
    if (who) members.set(who.device, { ...this.memberOf(who), joined: now, msgs: 0 });
    const pub = !!opts.pub, slug = opts.slug || '';
    r.meta = { id, owner: sha256(ownerToken), title, closed: false, kicked: new Set(), v2: true, v3: true, pub, vibe: opts.vibe || '', tags: opts.tags || [], slug, muted: new Set(), pinned: null, hidden: false,
      ownerDevice: who ? who.device : '', members, code, canInvite: pub, invites: new Map(), icon: cleanEmoji(icon, '💬'), lastActivity: now, launch: !!opts.launch };
    this.dir.set(id, { id, slug: pub ? slug : 'p-' + id, title, emoji: r.meta.icon, vibe: r.meta.vibe, tags: r.meta.tags, pub, jcode: pub ? null : code, created: now, last: now, backAt: 0, hidden: false, deleted: false });
    return { id, ownerToken, title, icon: r.meta.icon, pub, vibe: r.meta.vibe, tags: r.meta.tags, slug: pub ? slug : 'p-' + id, code };
  }
  // ── the directory (Trending / New / search list; guardrails) ──
  canCreate(dev, iph) {
    const now = this.now(); this.dirCreates = this.dirCreates.filter((c) => now - c.at < 86400000);
    return this.dirCreates.filter((c) => c.dev === dev).length >= GROUP.createsPerDay ? 'too_many_groups' : this.dirCreates.filter((c) => c.iph === iph).length >= GROUP.createsPerIpDay ? 'too_many_groups_network' : null;
  }
  dirRow(d) {
    const r = this.rooms.get('g:' + d.id), now = this.now(), seen = new Map();
    for (const o of (r ? r.socks : [])) if (!seen.has(o.meta.who.pub)) seen.set(o.meta.who.pub, { e: o.meta.who.emoji, h: o.meta.who.hue });
    const lines = this.store.lines('g:' + d.id, 1000);
    const last = Math.max(d.last, lines.length ? lines[lines.length - 1].at : 0);
    const mm = r && r.meta ? [...r.meta.members.values()] : [];
    return { id: d.id, slug: d.slug, title: d.title, emoji: d.emoji, vibe: d.vibe, tags: d.tags, pub: d.pub, created: d.created, last, online: seen.size, msgs1h: lines.filter((l) => now - l.at < 3600000).length,
      members: mm.length, joinsWeek: mm.filter((m) => now - m.joined < 7 * 86400000).length, av: [...seen.values()].slice(0, 5), hidden: d.hidden, deleted: d.deleted,
      resting: d.pub && now - last > GROUP.archiveMs, back: now - (d.backAt || 0) < GROUP.backMs };
  }
  /** Phase 3 (same as DirectoryDO): duplicate public names merge into the biggest group */
  dirMergeDups() {
    const open = [...this.dir.values()].filter((d) => d.pub && !d.hidden && !d.deleted && !d.mergedInto);
    for (const [dup, main] of pickMerges(open.map((d) => ({ id: d.id, title: d.title, members: this.dirRow(d).members, created: d.created })))) this.dir.get(dup).mergedInto = main;
  }
  dirMerged() {
    this.dirMergeDups();
    const out = {};
    for (const d of this.dir.values()) if (d.mergedInto) { const m = this.dir.get(d.mergedInto); if (m) out[d.id] = { id: m.id, slug: m.slug, title: m.title, emoji: m.emoji }; }
    return out;
  }
  dirNameTaken(title) { const k = nameKey(title); const d = [...this.dir.values()].find((x) => x.pub && !x.hidden && !x.deleted && !x.mergedInto && nameKey(x.title) === k); return d ? { id: d.id, slug: d.slug, title: d.title, emoji: d.emoji } : null; }
  dirList() {
    this.dirMergeDups();
    return [...this.dir.values()].filter((d) => d.pub && !d.hidden && !d.deleted && !d.mergedInto).map((d) => this.dirRow(d)).filter((g) => !g.resting)
      .sort((a, b) => (b.online * 3 + b.msgs1h / 4) - (a.online * 3 + a.msgs1h / 4) || b.last - a.last).slice(0, 1000);
  }
  dirTouch(id, now) {   // a message: a resting public group comes back ("🔄 Back online", 24 h)
    const d = this.dir.get(id); if (!d) return;
    if (d.pub && now - this.dirRow(d).last > GROUP.archiveMs) d.backAt = now;
    d.last = now;
  }
  dirReport(id, dev) {
    const now = this.now(), m = this.dirReports.get(id) || new Map();
    for (const [k, at] of m) if (now - at > GROUP.reportWindowMs) m.delete(k);
    m.set(dev, now); this.dirReports.set(id, m);
    const d = this.dir.get(id);
    if (d && !d.hidden && m.size >= GROUP.reportsToHide) this.setGroupHidden(id, true);
  }
  setGroupHidden(id, on) {
    const d = this.dir.get(id); if (!d) return { ok: false };
    d.hidden = !!on; if (!on) this.dirReports.delete(id);
    const r = this.rooms.get('g:' + id);
    if (r && r.meta) { r.meta.hidden = !!on; if (on) for (const o of [...r.socks]) { o.send(frame('group_closed', { reason: 'hidden' })); o.close(1000, 'hidden'); } }
    return { ok: true };
  }
  groupInfo(r, owner, pub) {
    const m = r.meta;
    return { icon: m.icon, members: m.members.size, today: this.activeToday(r), canInvite: owner || m.pub || m.canInvite, membersCanInvite: m.pub || m.canInvite, max: this.maxOf(m), v3: !!m.v3, pub: !!m.pub, vibe: m.vibe || '', tags: m.tags || [],
      slug: m.slug || '', title: m.title, pinned: m.pinned || null, mutedMe: !!(m.muted && m.muted.has(pub)), confessOff: !!m.confessOff, ...(owner && !m.pub && m.v3 ? { code: m.code } : {}),
      brought: this.brought(r), invited: this.invitedTotal(r), wallGoal: GROUP.wallGoal };
  }
  /** unique Masks among the open sockets (same rule as the worker) */
  onlineCount(r) { const s = new Set(); for (const o of r.socks) if (o.meta?.who?.pub) s.add(o.meta.who.pub); return s.size; }
  activeToday(r, now = this.now()) { let n = 0; const since = bdDayStart(now); for (const m of r.meta?.members?.values() || []) if ((m.lastmsg || 0) >= since) n++; return n; }
  maxOf(m) { return m.v3 ? (m.pub ? GROUP.publicMax : GROUP.privateMax) : LIMITS.groupMax; }
  /** one friend request per person, then 7 days (same as the worker) */
  sentOk(from, to) { const k = 'sent:' + to, at = Number(this.store.kv(from, k) || 0); if (at && Date.now() - at < 7 * 86400000) return false; this.store.setKv(from, k, String(Date.now())); return true; }
  memberOf(w) { return { device: w.device, pub: w.pub, friend: w.friend, iph: w.iph, nick: w.nick, emoji: w.emoji, hue: w.hue }; }
  /** real invited joins per inviter pub (the invited person sent 3+ messages here) — same rule as the worker */
  brought(r) { const o = {}; for (const m of r.meta.members.values()) if (m.refby && (m.msgs || 0) >= GROUP.realJoinMsgs) o[m.refby] = (o[m.refby] || 0) + 1; return o; }
  invitedTotal(r) { return Object.values(this.brought(r)).reduce((a, b) => a + b, 0); }
  async openGroup(sock, who, id, ownerToken, code = '', ref = '') {
    const myref = await refKey(this.o.secret, who.device);
    const r = this.rooms.get('g:' + id);
    if (!r || !r.meta) return this.say(sock, 'error', { code: 'no_group' });
    if (r.meta.closed) return this.say(sock, 'error', { code: 'group_closed' });
    if (r.meta.hidden) return this.say(sock, 'error', { code: 'group_unavailable' });
    if (r.meta.kicked.has(who.pub)) return this.say(sock, 'error', { code: 'kicked' });
    const mm = r.meta.members;
    if (!mm.has(who.device)) {
      if (!r.meta.pub && r.meta.v2 && code !== r.meta.code) return this.say(sock, 'error', { code: 'not_member' });
      if (mm.size >= this.maxOf(r.meta)) return this.say(sock, 'error', { code: 'group_full' });
      let refby = null;
      if (isRefKey(ref) && ref !== myref) { const inv = [...mm.values()].find((x) => x.myref === ref); if (inv && inv.device !== who.device && inv.iph !== who.iph) refby = inv.pub; }
      mm.set(who.device, { ...this.memberOf(who), joined: this.now(), myref, refby, msgs: 0 });
    } else Object.assign(mm.get(who.device), { nick: who.nick, emoji: who.emoji, hue: who.hue, iph: who.iph, myref });
    const owner = r.meta.ownerDevice === who.device || (!!ownerToken && sha256(ownerToken) === r.meta.owner);
    this.join(sock, who, 'g:' + id, r, { kind: 'group', room: r.meta.title, label: r.meta.title, shard: 1, owner, slowModeMs: LIMITS.groupSlowModeMs, ...this.groupInfo(r, owner, who.pub), myref });
  }
  inviteHit(device) {
    const now = this.now(), l = (this.inviteTimes.get(device) || []).filter((t) => now - t < 3600000);
    if (l.length >= LIMITS.invitesPerHour) { this.inviteTimes.set(device, l); return false; }
    l.push(now); this.inviteTimes.set(device, l); return true;
  }
  async groupInvite(by, groupId, to) {
    const r = this.rooms.get('g:' + groupId);
    if (!r || !r.meta || r.meta.closed) return { ok: false, error: 'no_group' };
    const me = r.meta.members.get(by.device);
    const owner = r.meta.ownerDevice === by.device;
    if (!me || !(owner || r.meta.canInvite)) return { ok: false, error: 'not_allowed' };
    if (r.meta.members.size >= this.maxOf(r.meta)) return { ok: false, error: 'group_full' };
    if (!this.inviteHit(by.device)) return { ok: false, error: 'invite_limit' };
    let friend = to.friend || '';
    if (to.mask) {
      const id = parseMaskId(to.mask);
      const device = id ? this.store.resolveMask(id.name, id.num) : null;
      if (!device) return { ok: false, error: 'mask_not_found' };
      friend = await friendKey(this.o.secret, device);
    }
    if (!/^[0-9a-f]{24}$/.test(friend)) return { ok: false, error: 'bad_target' };
    if (friend === me.friend) return { ok: false, error: 'mask_is_you' };
    if ([...r.meta.members.values()].some((x) => x.friend === friend)) return { ok: false, error: 'already_member' };
    const id = randomId(8), now = this.now();
    r.meta.invites.set(id, { friend, by: by.device, exp: now + LIMITS.groupInviteMs });
    if (this.store.kv(friend, 'invites') === '0') { r.meta.invites.delete(id); return { ok: true }; }
    await this.notice(friend, { kind: 'group_invite', id, group: groupId, title: r.meta.title, icon: r.meta.icon, count: r.meta.members.size, code: r.meta.code, from: { nick: me.nick, emoji: me.emoji, hue: me.hue }, exp: now + LIMITS.groupInviteMs });
    return { ok: true };
  }
  groupRespond(who, groupId, inviteId, join) {
    const r = this.rooms.get('g:' + groupId);
    if (!r || !r.meta || r.meta.closed) return { ok: false, error: 'no_group' };
    const p = r.meta.invites.get(inviteId);
    if (!p || p.friend !== who.friend || p.exp < this.now()) return { ok: false, error: 'invite_expired' };
    r.meta.invites.delete(inviteId);
    if (!join) return { ok: true, joined: false };
    if (!r.meta.members.has(who.device)) {
      if (r.meta.members.size >= this.maxOf(r.meta)) return { ok: false, error: 'group_full' };
      if (r.meta.kicked.has(who.pub)) return { ok: false, error: 'kicked' };
      r.meta.members.set(who.device, { ...this.memberOf(who), joined: this.now() });
      for (const o of r.socks) o.send(frame('notice', { code: 'member_joined', nick: who.nick }));
    }
    return { ok: true, joined: true, group: groupId, title: r.meta.title, code: r.meta.code };
  }
  removeGroupMember(r, device, why) {
    const mm = r.meta.members; mm.delete(device);
    if (!mm.size && r.meta.v2 && !r.meta.launch) { r.meta.closed = true; const d = this.dir.get(r.meta.id || ''); if (d) d.deleted = true; r.history = []; for (const o of [...r.socks]) { o.send(frame('group_closed', { reason: 'empty' })); o.close(1000, 'closed'); } return; }
    if (r.meta.ownerDevice === device && mm.size) {
      const next = [...mm.values()].sort((a, b) => a.joined - b.joined)[0];
      r.meta.ownerDevice = next.device;
      for (const o of r.socks) if (o.meta.who.device === next.device) { o.meta.owner = true; o.send(frame('you_own')); }
    }
    for (const o of r.socks) o.send(frame('notice', { code: why === 'kicked' ? 'member_kicked' : 'member_left' }));
  }
  join(sock, who, name, r, info) {
    Object.assign(sock.meta, { kind: info.kind, key: name, owner: info.owner });
    r.socks.add(sock);
    sock.send(frame('joined', { ...info, you: { pub: who.pub, nick: who.nick, emoji: who.emoji, hue: who.hue }, history: this.store.lines(name, LIMITS.groupHistoryMax), keepHours: 24, count: this.onlineCount(r) }));
    r.dirty = true;
  }
  flushRooms() {
    const now = this.now();
    for (const [name, r] of this.rooms) {
      for (const [k, v] of r.typing) if (v.until < now) { r.typing.delete(k); r.dirty = true; }
      if (!r.dirty) continue;
      r.dirty = false;
      const names = [...r.typing.values()].map((v) => v.nick).slice(0, 3);
      const f = frame('room_state', { count: this.onlineCount(r), ...(name.startsWith('g:') && r.meta?.members ? { members: r.meta.members.size, today: this.activeToday(r, now) } : {}), typing: names, typingMore: Math.max(0, r.typing.size - 3) });
      for (const s of r.socks) s.send(f);
      if (!r.socks.size) { r.history = []; if (!name.startsWith('g:') || r.meta?.closed) this.rooms.delete(name); }
    }
  }

  // ── friends ──
  openFriend(sock, who) {
    Object.assign(sock.meta, { kind: 'friend', key: who.friend });
    const card = JSON.stringify({ nick: who.nick, emoji: who.emoji, hue: who.hue }), before = this.store.kv(who.friend, 'card');
    this.store.setKv(who.friend, 'card', card);
    if (before && before !== card) {   // a new Mask name / avatar → friends' lists
      const mine = { friend: who.friend, nick: who.nick, emoji: who.emoji, hue: who.hue };
      for (const owner of this.store.friendOwners(who.friend)) { this.store.updateCard(owner, mine); this.toFriend(owner, 'friend_card', mine); }
    }
    if (!this.friendSocks.has(who.friend)) this.friendSocks.set(who.friend, new Set());
    this.friendSocks.get(who.friend).add(sock);
    // one identity everywhere: friends' names/avatars re-read from their own current card (once a day), like the worker
    if (Date.now() - Number(this.store.kv(who.friend, 'cards_at') || 0) > 86400000) {
      this.store.setKv(who.friend, 'cards_at', String(Date.now()));
      for (const f of this.store.friends(who.friend)) { const c = JSON.parse(this.store.kv(f.friend, 'card') || 'null'); if (c && c.nick && (c.nick !== f.nick || c.emoji !== f.emoji || c.hue !== f.hue)) this.store.updateCard(who.friend, { friend: f.friend, ...c }); }
    }
    const notices = JSON.parse(this.store.kv(who.friend, 'notices') || '[]');
    this.store.setKv(who.friend, 'notices', null);
    const friends = this.store.friends(who.friend), kv = this.kvOf(who.friend);
    const ring = JSON.parse(this.store.kv(who.friend, 'ring') || 'null');
    sock.send(frame('friends', { you: { friend: who.friend, nick: who.nick, emoji: who.emoji, hue: who.hue }, friends,
      requests: this.store.requests(who.friend), notices, lconvs: this.store.lconvList(who.friend, LC.listMax), online: this.store.kv(who.friend, 'visible') !== '0', link: this.linkOn(who.friend), linkOff: this.store.kv(who.friend, 'link_off') ? 'toggle' : null, amsgUnread: this.store.amsgUnread(who.friend), knocks: this.linkOn(who.friend) ? this.knocks(who.friend) : [],
      ...callState(kv.get, friends.map((f) => f.friend)), ring: ring && ring.until > Date.now() && this.store.isFriend(who.friend, ring.from) ? { from: ring.from, call: ring.call } : null }));
  }
  /** one person's key/value store as the get/set pair the shared call rules use */
  kvOf(owner) { return { get: (k) => this.store.kv(owner, k), set: (k, v) => this.store.setKv(owner, k, v) }; }
  callFrame(owner, friend) { return ['call_perm', { friend, ...callPerm(this.kvOf(owner).get, friend) }]; }
  /** both sides lose call permission (unfriend / block) and any call between them ends */
  dropCalls(a, b) {
    for (const [x, y] of [[a, b], [b, a]]) { dropPerm(this.kvOf(x).set, y); this.toFriend(x, 'call_end', { from: y, call: '*', reason: 'off' }); this.toFriend(x, ...this.callFrame(x, y)); }
  }
  callPermFrom(owner, from, on) {
    if (!this.store.isFriend(owner, from)) return;
    const kv = this.kvOf(owner); setTheirs(kv.get, kv.set, from, on);
    this.toFriend(owner, ...this.callFrame(owner, from));
    if (!on) this.toFriend(owner, 'call_end', { from, call: '*', reason: 'off' });
  }
  async callRing(owner, from, call) {
    const kv = this.kvOf(owner);
    if (!this.store.isFriend(owner, from) || !bothAllow(kv.get, from)) return 'off';
    if (inQuiet(kv.get, this.now())) { await this.notice(owner, { kind: 'call_missed', from, call }); return 'quiet'; }
    this.store.setKv(owner, 'ring', JSON.stringify({ from, call, until: Date.now() + CALL.ringMs }));
    if (this.toFriend(owner, 'call_incoming', { from, call })) return 'ringing';
    return (await this.pushTo(owner, { k: 'call', n: this.nickOf(owner, from), f: from, c: call }, 30, 'high')) === 'pushed' ? 'pushed' : 'ringing';
  }
  async callRelay(owner, t, d) {
    if (!this.store.isFriend(owner, d.from)) return;
    const ring = JSON.parse(this.store.kv(owner, 'ring') || 'null');
    if ((t === 'call_end' || t === 'call_answer') && ring && ring.call === d.call) this.store.setKv(owner, 'ring', null);
    const live = (this.friendSocks.get(owner)?.size || 0) > 0;
    if (t === 'call_end' && d.reason === 'missed' && !live) { await this.notice(owner, { kind: 'call_missed', from: d.from, call: d.call }); return; }
    this.toFriend(owner, t, d);
  }
  nickOf(owner, f) { const r = this.store.friends(owner).find((x) => x.friend === f); return (r && r.nick) || ''; }
  // one subscription per app (rep) — the Stranger app and guessme.parafree.app on one phone both get told (worker: FriendDO.subs)
  pushSubs(owner) { const m = JSON.parse(this.store.kv(owner, 'pushes') || '{}'); const old = this.store.kv(owner, 'push'); if (old && !m.legacy) m.legacy = JSON.parse(old); return m; }
  async pushTo(owner, data, ttl = 3600, urgency = 'normal') {
    const m = this.pushSubs(owner), keys = Object.keys(m).filter((k) => pushFor(k, data.k));   // (guessme's app: Guess Me pushes only)
    if (!keys.length || !this.o.vapid) return 'offline';
    const res = await Promise.all(keys.map((k) => pushData(m[k], this.o.vapid, data, ttl, urgency).catch(() => 'failed')));
    let changed = false;
    res.forEach((r, i) => { if (r === 'gone') { delete m[keys[i]]; changed = true; } });
    if (changed) { this.store.setKv(owner, 'pushes', JSON.stringify(m)); this.store.setKv(owner, 'push', null); if (!Object.keys(m).length) this.store.setKv(owner, 'push_gone', String(this.now())); }
    return res.includes('sent') ? 'pushed' : 'offline';
  }
  /** group notifications (same rules as the worker): members not in the group hear "N new messages" at most every 2 minutes;
   *  with no tab open, a push at most once an hour per group (never when they muted it) */
  /** same rules as the worker (ChatRoomDO.notifyAway + FriendDO.groupActivity) */
  notifyAway(r, group, me, now, line) {
    const here = new Set([...r.socks].map((s) => s.meta.who.device));
    const lines = this.store.lines('g:' + group, 1000);
    const named = mentionsIn(line && line.text);
    const repliedTo = line && line.re ? ((lines.find((l) => l.id === line.re) || {}).from || '') : '';
    const last = line ? { nick: me.nick, text: line.text ? String(line.text).slice(0, 80) : '', sticker: !!line.sticker, at: now } : undefined;
    for (const m of r.meta.members.values()) {
      if (!m.friend || m.device === me.device || here.has(m.device)) continue;
      const mention = repliedTo && m.pub === repliedTo ? 'reply' : m.nick && named.has(String(m.nick).toLowerCase()) ? 'mention' : '';
      if (!mention && now - (m.notified || 0) < GROUP.notifyEveryMs) continue;
      const since = Math.max(m.notified || 0, m.seen || 0, now - LIMITS.groupKeepMs);
      const n = lines.filter((l) => l.at > since).length || 1;
      m.notified = now;
      this.groupActivity(m.friend, { group, title: r.meta.title, icon: r.meta.icon, n, from: me.nick, last, ...(mention ? { mention } : {}) }, now);
    }
  }
  groupActivity(friend, a, now = Date.now()) {
    if (this.toFriend(friend, 'group_activity', a)) return 'live';
    if (JSON.parse(this.store.kv(friend, 'gmute') || '[]').includes(a.group)) return 'muted';
    const title = String(a.title || '').slice(0, 60), quiet = inQuietHours(now);
    const push = (d, after) => this.pushTo(friend, d).then((x) => { if (x === 'pushed' && after) after(); }).catch(() => {});
    if (a.mention) { push({ k: a.mention === 'reply' ? 'greply' : 'gmention', n: title, f: a.group, c: String(a.from || '').slice(0, 40), ...(quiet ? { s: '1' } : {}) }); return 'mention'; }
    if (quiet) return 'quiet';
    const seen = Number(this.store.kv(friend, 'seen') || 0);
    if (seen && now - seen >= GROUP.reengageAwayMs) {
      if (now - Number(this.store.kv(friend, 'greengage') || 0) < GROUP.reengageAwayMs) return 'throttled';
      this.store.setKv(friend, 'greengage', String(now)); this.store.setKv(friend, 'gpush:' + a.group, String(now));
      push({ k: 'greengage', n: title, f: a.group }); return 'reengaged';
    }
    if (now - Number(this.store.kv(friend, 'gpush:' + a.group) || 0) < GROUP.pushEveryMs) return 'throttled';
    push({ k: 'group', n: title, f: a.group, c: String(Math.max(1, Math.min(999, a.n | 0))) }, () => this.store.setKv(friend, 'gpush:' + a.group, String(now)));
    return 'push';
  }
  toFriend(f, t, data) { const set = this.friendSocks.get(f); if (set) for (const s of set) s.send(frame(t, data)); return set && set.size > 0; }
  async deliver(to, m) {
    if (!this.store.isFriend(to, m.from)) return 'not_friend';
    if (this.toFriend(to, 'friend_msg', m)) return 'delivered';
    return this.pushTo(to, { k: 'msg', n: this.nickOf(to, m.from), f: m.from });
  }
  /** A notice for a person: live if a tab is open, else kept for their next visit (+ an empty push) — like FriendDO.notice */
  async notice(friend, n) {
    const item = { id: randomId(6), at: this.now(), ...n };
    if (this.toFriend(friend, 'notice_item', item)) return 'delivered';
    const list = JSON.parse(this.store.kv(friend, 'notices') || '[]'); list.push(item);
    this.store.setKv(friend, 'notices', JSON.stringify(list.slice(-50)));
    const from = typeof n.from === 'string' ? n.from : '';
    await this.pushTo(friend, { k: n.kind === 'call_missed' ? 'missed' : n.kind === 'call_ask' ? 'call_ask' : 'notice', n: from ? this.nickOf(friend, from) : '', f: from, c: typeof n.call === 'string' ? n.call : '' });
    return 'stored';
  }
  addFriendBoth(a, b) {   // a, b: cards { friend, nick, emoji, hue }
    this.store.addFriend(a.friend, b); this.store.addFriend(b.friend, a);
    this.toFriend(a.friend, 'friend_added', b); this.toFriend(b.friend, 'friend_added', a);
  }

  // ── messages ──
  async message(sock, raw) {
    const p = parseClient(raw);
    if (!p.ok) return sock.send(frame('error', { code: p.code }));
    const m = p.msg, meta = sock.meta;
    if (!meta || !meta.who) return;
    meta.heard = this.now();
    if (m.t === 'ping') return sock.send('{"t":"pong"}');
    if (meta.kind === 'match') {
      if (m.t === 'find') { meta.blocked = m.blocked; meta.ready = true; return this.tryMatch(sock); }
      if (m.t === 'leave' || m.t === 'skip') return sock.close(1000, 'left');
      return;
    }
    if (meta.kind === 'knock' && m.t === 'knock_cancel') { this.say(sock, 'knock_cancelled', {}, 1000); return this.visitorGone(sock, true); }   // the visitor's own Cancel
    if (meta.kind === 'again' || meta.kind === 'knock') return;
    if ((m.t === 'msg' || m.t === 'friend_msg') && m.hp) { try { sock.close(1000, 'bye'); } catch (_) {} return; }   // the honeypot (Part E)
    if (m.t === 'msg' && meta.kind !== 'friend') { const st = this.limits(sock); if (machineRhythm(noteSend(st.times || (st.times = []), this.now()))) { sock.send(frame('challenge', { why: 'rhythm' })); try { sock.close(4401, 'challenge'); } catch (_) {} return; } }
    if (meta.kind === 'chat') return this.chatMessage(sock, m);
    if (meta.kind === 'room' || meta.kind === 'group') return this.roomMessage(sock, m);
    if (meta.kind === 'friend') return this.friendMessage(sock, m);
    if (meta.kind === 'lchat') return this.lcMessage(sock, m);
    if (meta.kind === 'fgame' && m.t === 'game') { const r = this.fgames && this.fgames.get(meta.key); if (r) this.gameFrame(sock, m, r, 'p', () => r.socks.values()); }
  }

  /** games inside a chat (G2): one host per 1-to-1 chat / group, same as the worker's ChatRoomDO */
  gameHost(holder, kind, socks) {
    if (holder.games) return holder.games;
    const list = () => [...socks()].filter((o) => o.meta && o.meta.who);
    const out = (f) => { const { t, ...rest } = f; return frame(t, rest); };
    let timer = null;
    holder.games = new GameHost({ kind, now: () => this.now(),
      send: (pub, f) => { const s = out(f); for (const o of list()) if (o.meta.who.pub === pub) try { o.send(s); } catch (_) {} },
      sendAll: (f, except) => { const s = out(f); for (const o of list()) if (o.meta.who.pub !== except) try { o.send(s); } catch (_) {} },
      online: () => new Set(list().map((o) => o.meta.who.pub)),
      save: () => {}, timer: (ms, fn) => { clearTimeout(timer); timer = ms ? setTimeout(fn, ms) : null; timer?.unref?.(); },
      onResult: (g) => {   // G7 points (same rules as the worker; the test hub lets one network + short games count)
        const res = awardsFor(g, this.cnow(), this.o.testClock ? { minMs: 0, oneNet: true } : {}); if (!res.awards.length) return;
        const outp = this.store.gamePoints(res);
        for (const a of outp) for (const o of list()) if (o.meta.who.pub === a.pub) try { o.send(out({ t: 'gsys', k: 'pts', game: g.kind, pts: a.pts, total: a.total, night: res.night ? 1 : 0, capped: a.capped || '' })); } catch (_) {}
      } });
    return holder.games;
  }
  gameFrame(sock, m, holder, kind, socks) {
    const now = this.now(), s = this.limits(sock);
    const w = s.gwin && now - s.gwin.at < 1000 ? s.gwin : (s.gwin = { at: now, n: 0 });
    if (++w.n > 40) return null;
    const host = this.gameHost(holder, kind, socks), me = sock.meta.who;
    if (m.a === 'report') {   // "Report drawing": the turn's strokes go with the report as the snapshot (like the worker)
      const snap = host.snapshot(); if (!snap || snap.drawer === me.pub || s.greported === host.g.id + ':' + host.g.turn) return null;
      s.greported = host.g.id + ':' + host.g.turn;
      const t = [...socks()].map((o) => o.meta && o.meta.who).find((x) => x && x.pub === snap.drawer); if (!t) return null;
      const res = this.store.report({ reporter: me.device, target: t.device, targetPub: t.pub, targetIph: t.iph, targetMask: t.nick, context: 'game drawing (কী আঁকলাম)', reason: 'drawing',
        transcript: [{ from: 'reported', text: '[drawing snapshot] word: ' + (snap.word || '') + ' · strokes: ' + JSON.stringify(snap.strokes).slice(0, 30000), at: now }] });
      sock.send(frame('reported', { saved: res.saved, game: true }));
      return null;
    }
    return host.handle(me, m);
  }

  checkSend(sock, m) {
    const s = this.limits(sock), now = this.now();
    const limited = allowMessage(s, now);
    if (limited) return limited;
    if (m.text !== undefined) {
      const bad = checkMessage(m.text, { recent: s.recent, now, extraTerms: this.o.extraTerms, contact: sock.meta.kind !== 'group' || !!this.rooms.get(sock.meta.key)?.meta?.pub, strikes: s });
      if (bad) return bad;
      remember(s.recent, m.text, now);
    }
    return null;
  }

  async chatMessage(sock, m) {
    const id = sock.meta.key, chat = this.chats.get(id), me = sock.meta.who;
    if (!chat) return;
    const peer = chat.members.find((x) => x.device !== me.device), peerSock = chat.socks.get(peer.device);
    if (m.t === 'game') { if (!chat.ended) this.gameFrame(sock, m, chat, 'p', () => chat.socks.values()); return; }
    if (m.t === 'msg') {
      if (!peerSock && chat.ended) return sock.send(frame('blocked', { id: m.id, reason: 'peer_gone' }));
      if (m.e === undefined) return sock.send(frame('blocked', { id: m.id, reason: 'encryption_required' }));   // 1-to-1: end-to-end encrypted only
      const bad = this.checkSend(sock, m);
      if (bad) return sock.send(frame('blocked', { id: m.id, reason: bad, ...(CONTACT_REASONS.includes(bad) && m.text ? { match: (contactMatch(m.text) || {}).match, rule: (contactMatch(m.text) || {}).rule } : {}) }));
      const at = this.now(), body = { e: m.e, n: m.n };
      if (m.re) body.re = m.re;
      chat.history.push({ from: me.pub, id: m.id, ...body, at });
      if (chat.history.length > LIMITS.reportTranscriptMax) chat.history.shift();
      if (!peerSock) {   // reconnecting: keep it (max 30) for when they are back (like the worker)
        chat.pending = [...(chat.pending || []).slice(-29), { id: m.id, ...body, at }];
        return sock.send(frame('sent', { id: m.id, at, queued: true }));
      }
      sock.send(frame('sent', { id: m.id, at }));
      return peerSock.send(frame('msg', { id: m.id, ...body, at }));
    }
    if (m.t === 'typing') {
      const s = this.limits(sock), now = this.now();
      if (m.on && now - s.lastTyping < LIMITS.typingEveryMs) return;
      s.lastTyping = m.on ? now : 0;
      return peerSock?.send(frame('typing', { on: m.on }));
    }
    if (m.t === 'react') { if (this.limits(sock).bucket.take(0.5)) peerSock?.send(frame('react', { id: m.id, emoji: m.emoji, ...(m.off ? { off: true } : {}) })); return; }
    if (m.t === 'read') { if (this.limits(sock).bucket.take(0.2)) peerSock?.send(frame('read', { id: m.id })); return; }
    if (m.t === 'friend_add') {
      chat.adds.add(me.pub);
      if (chat.adds.has(peer.pub)) {
        this.addFriendBoth({ friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue }, { friend: peer.friend, nick: peer.nick, emoji: peer.emoji, hue: peer.hue });
        sock.send(frame('friend_added', { friend: peer.friend, nick: peer.nick, emoji: peer.emoji, hue: peer.hue }));
        peerSock?.send(frame('friend_added', { friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue }));
      } else { sock.send(frame('friend_pending')); peerSock?.send(frame('friend_asked')); }
      return;
    }
    if (m.t === 'report') {
      const transcript = (m.transcript || []).map((x) => ({ from: x.mine ? 'reporter' : 'reported', text: x.text, at: x.at, sentBy: 'reporter device' }));   // only what the reporter chose to send
      const r = this.store.report({ reporter: me.device, target: peer.device, targetPub: peer.pub, targetIph: peer.iph, targetMask: peer.nick, context: '1-to-1 chat', reason: m.reason, transcript });
      sock.send(frame('reported', { saved: r.saved }));
      if (r.suspended && peerSock) { peerSock.send(frame('suspended')); peerSock.close(4003, 'suspended'); }
    }
    if (m.t === 'skip' || m.t === 'leave' || m.t === 'block' || m.t === 'report') {
      this.endChat(id, chat);
      peerSock?.send(frame('peer_left', { how: m.t === 'leave' ? 'leave' : m.t }));
      sock.close(1000, 'left');
    }
  }

  async roomMessage(sock, m) {
    const r = this.rooms.get(sock.meta.key), me = sock.meta.who;
    if (!r) return;
    const isGroup = sock.meta.kind === 'group';
    if (m.t === 'game') {
      if ((isGroup && m.a !== 'state' && r.meta.muted && r.meta.muted.has(me.pub))) return;
      const res = this.gameFrame(sock, m, r, 'g', () => r.socks);
      // a wrong guess is an ordinary chat line (same filters, no slow mode for guesses), like the worker
      if (res === 'no' && typeof m.text === 'string' && m.text.trim()) return this.roomMessage(sock, { t: 'msg', text: m.text.trim().slice(0, LIMITS.textMax), id: typeof m.id === 'string' ? m.id.slice(0, 40) : undefined, guess: true });
      return;
    }
    if (m.t === 'msg') {
      const s = this.limits(sock), now = this.now();
      if (isGroup && r.meta.muted && r.meta.muted.has(me.pub)) return sock.send(frame('blocked', { id: m.id, reason: 'muted_by_owner' }));
      if (isGroup && !m.guess && now - s.lastSent < LIMITS.groupSlowModeMs) return sock.send(frame('blocked', { id: m.id, reason: 'slow_mode', waitMs: LIMITS.groupSlowModeMs - (now - s.lastSent) }));
      const bad = this.checkSend(sock, m);
      if (bad) return sock.send(frame('blocked', { id: m.id, reason: bad }));
      if (m.text && r.games && r.games.blocksChat(me.pub, m.text)) return sock.send(frame('blocked', { id: m.id, reason: 'game_word' }));   // the drawer can't type the word
      if (!m.guess) s.lastSent = now;
      const line = { from: me.pub, nick: me.nick, emoji: me.emoji, hue: me.hue, ...(m.sticker ? { sticker: m.sticker } : { text: m.text }), at: now, id: m.id, ...(m.re ? { re: m.re } : {}) };
      r.history.push(line); if (r.history.length > LIMITS.historyMax) r.history.shift();
      if (isGroup) {
        this.dirTouch(sock.meta.key.slice(2), now);
        const mine = r.meta.members.get(me.device);
        this.notifyAway(r, sock.meta.key.slice(2), me, now, line);
        r.dirty = true;   // room_state again (Active today), same as the worker's markDirty
        if (mine) { mine.msgs = (mine.msgs || 0) + 1; mine.lastmsg = now; if (mine.refby && mine.msgs === GROUP.realJoinMsgs) { const f2 = frame('invites', { pub: mine.refby, brought: this.brought(r)[mine.refby] || 0, invited: this.invitedTotal(r), wallGoal: GROUP.wallGoal }); for (const o of r.socks) o.send(f2); } }
      }
      this.store.storeLine(sock.meta.key, line);
      if (r.typing.delete(me.pub)) r.dirty = true;
      sock.send(frame('sent', { id: m.id, at: now }));
      const f = frame('msg', line);
      for (const o of r.socks) if (o !== sock) o.send(f);
      return;
    }
    if (m.t === 'typing') { if (m.on) r.typing.set(me.pub, { nick: me.nick, until: this.now() + 4000 }); else r.typing.delete(me.pub); r.dirty = true; return; }
    if (m.t === 'react') { if (this.limits(sock).bucket.take(0.5)) { const f = frame('react', { id: m.id, emoji: m.emoji, from: me.pub, nick: me.nick, ...(m.off ? { off: true } : {}) }); for (const o of r.socks) if (o !== sock) o.send(f); this.store.react(sock.meta.key, m.id, m.emoji, m.off ? -1 : 1); } return; }
    if (m.t === 'members') { const seen = new Map(); for (const o of r.socks) { const w = o.meta.who; if (!seen.has(w.pub)) seen.set(w.pub, { pub: w.pub, nick: w.nick, emoji: w.emoji, hue: w.hue, online: true }); } if (isGroup && r.meta.members) for (const w of r.meta.members.values()) if (!seen.has(w.pub)) seen.set(w.pub, { pub: w.pub, nick: w.nick, emoji: w.emoji, hue: w.hue, online: false }); if (isGroup) { const b = this.brought(r); for (const [k, v] of seen) if (b[k]) v.brought = b[k]; } return sock.send(frame('members', { list: [...seen.values()].slice(0, 100), ...(isGroup && r.meta.members ? { members: r.meta.members.size, today: this.activeToday(r) } : {}) })); }
    if (isGroup && m.t === 'group_invite') { const res = await this.groupInvite(me, sock.meta.key.slice(2), { friend: typeof m.to === 'string' ? m.to : undefined, mask: typeof m.mask === 'string' ? m.mask : undefined }); return sock.send(res.ok ? frame('invite_sent', {}) : frame('error', { code: res.error })); }
    if (isGroup && (m.t === 'invite_link' || m.t === 'reset_link')) { const owner = sock.meta.owner; if (!(owner || r.meta.canInvite) || (m.t === 'reset_link' && !owner)) return sock.send(frame('error', { code: 'not_allowed' })); if (m.t === 'reset_link') { r.meta.code = randomId(8); const d = this.dir.get(sock.meta.key.slice(2)); if (d && !d.pub) d.jcode = r.meta.code; } return sock.send(frame('invite_link', { group: sock.meta.key.slice(2), code: r.meta.code })); }
    if (isGroup && m.t === 'set_confess') { if (!sock.meta.owner) return sock.send(frame('error', { code: 'not_allowed' })); r.meta.confessOff = m.on !== true; for (const o of r.socks) o.send(frame('group_settings', { confessOff: r.meta.confessOff })); return; }
    if (isGroup && m.t === 'set_invites') { if (!sock.meta.owner) return sock.send(frame('error', { code: 'not_allowed' })); r.meta.canInvite = m.on === true; for (const o of r.socks) o.send(frame('group_settings', { membersCanInvite: r.meta.canInvite })); return; }
    if (isGroup && m.t === 'transfer') { if (!sock.meta.owner) return sock.send(frame('error', { code: 'not_allowed' })); const to = [...r.meta.members.values()].find((x) => x.pub === m.target); if (!to || to.device === me.device) return sock.send(frame('error', { code: 'not_allowed' })); r.meta.ownerDevice = to.device; for (const o of r.socks) { if (o.meta.who.device === to.device) { o.meta.owner = true; o.send(frame('you_own')); } else if (o.meta.who.device === me.device) o.meta.owner = false; o.send(frame('notice', { code: 'owner_changed', nick: to.nick })); } return; }
    if (isGroup && m.t === 'leave_group') { this.removeGroupMember(r, me.device, 'left'); return sock.close(1000, 'left'); }
    if (m.t === 'history') return sock.send(frame('history', { lines: this.store.lines(sock.meta.key, LIMITS.groupHistoryMax, Number(m.before) || this.now()) }));
    if (m.t === 'report' && m.target === 'group') {
      const transcript = r.history.map((l) => ({ from: l.from === me.pub ? 'reporter' : (l.nick || 'member'), text: l.text ?? `[sticker: ${l.sticker}]`, at: l.at }));
      const res = this.store.report({ reporter: me.device, target: 'group:' + sock.meta.key, targetPub: '', targetIph: '', targetMask: 'group', context: (isGroup ? 'private group chat' : 'group chat: ' + sock.meta.key.slice(2)) + ' (the whole group)', reason: m.reason, transcript });
      sock.send(frame('reported', { saved: res.saved, group: true }));
      if (isGroup && r.meta.v3) this.dirReport(sock.meta.key.slice(2), me.pub);
      return;
    }
    if (isGroup && (m.t === 'edit_group' || m.t === 'pin' || m.t === 'mute')) {
      if (!sock.meta.owner) return sock.send(frame('error', { code: 'not_allowed' }));
      const id = sock.meta.key.slice(2), d = this.dir.get(id);
      if (m.t === 'edit_group') {
        const title = typeof m.title === 'string' ? cleanTitle(m.title) : r.meta.title, vibe = typeof m.vibe === 'string' ? cleanTitle(m.vibe, GROUP.vibeMax) : r.meta.vibe || '';
        const bad = checkGroupText(title, this.o.extraTerms) || checkGroupText(vibe, this.o.extraTerms, { allowEmpty: true });
        if (bad) return sock.send(frame('error', { code: 'bad_name', reason: bad }));
        const icon = typeof m.emoji === 'string' ? cleanEmoji(m.emoji, r.meta.icon) : r.meta.icon, tags = inferTags(title, vibe);
        Object.assign(r.meta, { title, icon, vibe, tags }); if (d) Object.assign(d, { title, emoji: icon, vibe, tags });
        for (const o of r.socks) o.send(frame('group_edited', { title, icon, vibe, tags }));
        return;
      }
      if (m.t === 'pin') {
        if (!m.id) { r.meta.pinned = null; for (const o of r.socks) o.send(frame('pinned', { pinned: null })); return; }
        const l = this.store.lines(sock.meta.key, 1000).find((x) => x.id === String(m.id));
        if (!l) return sock.send(frame('error', { code: 'no_message' }));
        r.meta.pinned = { id: l.id, text: l.text ?? null, sticker: l.sticker ?? null, nick: l.nick, at: l.at };
        for (const o of r.socks) o.send(frame('pinned', { pinned: r.meta.pinned }));
        return;
      }
      if (typeof m.target !== 'string' || m.target === me.pub) return sock.send(frame('error', { code: 'not_allowed' }));
      if (m.on !== false) r.meta.muted.add(m.target); else r.meta.muted.delete(m.target);
      for (const o of r.socks) if (o.meta.who.pub === m.target) o.send(frame('muted', { on: m.on !== false }));
      return sock.send(frame('mute_done', { target: m.target, on: m.on !== false }));
    }
    if (m.t === 'report') {
      const target = [...r.socks].find((o) => o.meta.who.pub === m.target);
      if (!target) return sock.send(frame('error', { code: 'report_target_gone' }));
      const t = target.meta.who;
      const transcript = r.history.map((l) => ({ from: l.from === t.pub ? 'reported' : l.from === me.pub ? 'reporter' : (l.nick || 'member'), text: l.text ?? `[sticker: ${l.sticker}]`, at: l.at }));
      const res = this.store.report({ reporter: me.device, target: t.device, targetPub: t.pub, targetIph: t.iph, targetMask: t.nick, context: isGroup ? 'private group chat' : 'group chat: ' + sock.meta.key.slice(2), reason: m.reason, transcript });
      sock.send(frame('reported', { saved: res.saved }));
      if (res.suspended) { target.send(frame('suspended')); target.close(4003, 'suspended'); this.store.purge(t.pub, sock.meta.key); for (const o of r.socks) o.send(frame('purged', { from: t.pub })); }
      return;
    }
    if (m.t === 'leave') return sock.close(1000, 'left');
    if (m.t === 'kick') {
      if (!isGroup || !sock.meta.owner || !m.target || m.target === me.pub) return sock.send(frame('error', { code: 'not_allowed' }));
      r.meta.kicked.add(m.target);
      for (const o of [...r.socks]) if (o.meta.who.pub === m.target) { o.send(frame('kicked')); o.close(4004, 'kicked'); }
      const gone = r.meta.members && [...r.meta.members.values()].find((x) => x.pub === m.target);
      if (gone) this.removeGroupMember(r, gone.device, 'kicked'); else for (const o of r.socks) o.send(frame('notice', { code: 'member_kicked' }));
      return;
    }
    if (m.t === 'close_group') {
      if (!isGroup || !sock.meta.owner) return sock.send(frame('error', { code: 'not_allowed' }));
      r.meta.closed = true; r.history = []; this.store.clearRoom(sock.meta.key);
      const d = this.dir.get(sock.meta.key.slice(2)); if (d) d.deleted = true;
      for (const o of [...r.socks]) { o.send(frame('group_closed')); o.close(1000, 'closed'); }
    }
  }

  async friendMessage(sock, m) {
    const me = sock.meta.who, s = this.limits(sock);
    this.store.setKv(me.friend, 'seen', String(Math.floor(Date.now() / 60000) * 60000));
    if (m.t === 'fgame') {   // 🎮 a game with a friend (like the worker's FriendDO)
      if (!m.to || !this.store.isFriend(me.friend, m.to) || !s.bucket.take(0.5)) return;
      const id = await pairGameId(me.friend, m.to);
      sock.send(frame('fgame_room', { to: m.to, id, token: await chatToken(this.o.secret, 'f' + id, me.device) }));
      const g = typeof m.g === 'string' ? m.g : '';
      if (g && GAMES[g] && !GAMES[g].soon && GAMES[g].where.includes('p')) await this.notice(m.to, { kind: 'fgame', from: me.friend, game: g });
      return;
    }
    if (m.t === 'friend_msg') {
      if (!this.store.isFriend(me.friend, m.to)) return sock.send(frame('blocked', { id: m.id, reason: 'not_friend' }));
      if (!s.bucket.take()) return sock.send(frame('blocked', { id: m.id, reason: 'slow_down' }));
      if (m.e === undefined) return sock.send(frame('blocked', { id: m.id, reason: 'encryption_required' }));   // ciphertext only
      const body = { e: m.e, n: m.n, s: m.s };
      if (m.re) body.re = m.re;
      const status = await this.deliver(m.to, { from: me.friend, ...body, id: m.id, at: this.now() });
      for (const o of this.friendSocks.get(me.friend) || []) if (o !== sock) o.send(frame('friend_echo', { to: m.to, id: m.id, ...body, at: this.now() }));
      return sock.send(frame('friend_sent', { id: m.id, to: m.to, status }));
    }
    if (m.t === 'react') { if (m.to && this.store.isFriend(me.friend, m.to) && s.bucket.take(0.5)) this.toFriend(m.to, 'react', { from: me.friend, id: m.id, emoji: m.emoji, ...(m.off ? { off: true } : {}) }); return; }
    if (m.t === 'read') { if (m.to && this.store.isFriend(me.friend, m.to) && s.bucket.take(0.2)) this.toFriend(m.to, 'read', { from: me.friend, id: m.id }); return; }
    if (m.t === 'friend_req' && m.mask) {   // "Add by Mask ID"
      const id = parseMaskId(m.mask);
      if (!id) return sock.send(frame('error', { code: 'mask_not_found' }));
      if (!s.req.take()) return sock.send(frame('error', { code: 'slow_down' }));
      const device = this.store.resolveMask(id.name, id.num);
      if (!device) return sock.send(frame('error', { code: 'mask_not_found' }));
      const to = await friendKey(this.o.secret, device);
      if (to === me.friend) return sock.send(frame('error', { code: 'mask_is_you' }));
      if (this.store.isFriend(me.friend, to)) return sock.send(frame('error', { code: 'already_friends' }));
      if (!this.sentOk(me.friend, to)) return sock.send(frame('error', { code: 'request_wait' }));
      const card = { friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue };
      if (this.store.kv(to, 'metReq') !== '0') { this.store.addRequest(to, card); if (!this.toFriend(to, 'friend_request', card)) this.pushTo(to, { k: 'req', n: card.nick, f: card.friend }); }
      return sock.send(frame('friend_req_sent', { mask: m.mask }));
    }
    if (m.t === 'friend_req') {
      if (!m.to || m.to === me.friend || this.store.isFriend(me.friend, m.to)) return;
      if (!this.sentOk(me.friend, m.to)) return sock.send(frame('error', { code: 'request_wait' }));
      if (!s.req.take()) return sock.send(frame('error', { code: 'slow_down' }));
      const card = { friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue };
      if (this.store.kv(m.to, 'metReq') !== '0') { this.store.addRequest(m.to, card); if (!this.toFriend(m.to, 'friend_request', card)) this.pushTo(m.to, { k: 'req', n: card.nick, f: card.friend }); }
      return sock.send(frame('friend_req_sent', { to: m.to }));
    }
    if (m.t === 'friend_accept') {
      const r = this.store.takeRequest(me.friend, m.from);
      if (r) this.addFriendBoth({ friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue }, { friend: r.sender, nick: r.nick, emoji: r.emoji, hue: r.hue });
      return;
    }
    if (m.t === 'friend_decline') { this.store.takeRequest(me.friend, m.from); return; }
    if (m.t === 'unfriend' || m.t === 'block') {
      if (m.target) { this.store.dropFriend(me.friend, m.target); this.store.dropFriend(m.target, me.friend); this.dropCalls(me.friend, m.target); }
      return sock.send(frame('unfriended', { friend: m.target }));
    }
    if (m.t === 'presence') {
      if (this.store.kv(me.friend, 'visible') === '0') return sock.send(frame('presence', { online: {}, last: {}, hidden: true }));
      const online = {}, last = {};
      for (const f of m.friends.filter((f) => this.store.isFriend(me.friend, f)).slice(0, 50)) {
        const vis = this.store.kv(f, 'visible') !== '0';
        online[f] = vis && (this.friendSocks.get(f)?.size || 0) > 0;
        last[f] = vis ? (Number(this.store.kv(f, 'seen')) || null) : null;
      }
      return sock.send(frame('presence', { online, last }));
    }
    if (m.t === 'settings') { if (Array.isArray(m.gmute)) this.store.setKv(me.friend, 'gmute', JSON.stringify(m.gmute)); if (typeof m.online === 'boolean') this.store.setKv(me.friend, 'visible', m.online ? '1' : '0'); if (typeof m.invites === 'boolean') this.store.setKv(me.friend, 'invites', m.invites ? '1' : '0'); if (typeof m.metReq === 'boolean') this.store.setKv(me.friend, 'metReq', m.metReq ? '1' : '0');
      const ls = linkSetting(m, this.linkOn(me.friend));   // (a connect never switches a link off: stranger-core/linkchat.js)
      if (ls !== null) {   // "My anonymous link" on / off; off sends everyone waiting away
        m.link = ls; this.store.setKv(me.friend, 'link', ls ? '1' : null); this.store.setKv(me.friend, 'link_off', ls ? null : String(Date.now())); if (ls) this.store.setKv(me.friend, 'link_made', '1');
        if (!m.link) { const d = this.doors.get(me.friend); for (const s of [...(d?.socks || [])]) this.endKnock(s, 'knock_off'); if (d) { for (const e of d.pend.values()) clearTimeout(e.timer); d.pend.clear(); } }
      }
      if (typeof m.idk === 'string' && m.idk !== this.store.kv(me.friend, 'idk')) {
        const had = !!this.store.kv(me.friend, 'idk'); this.store.setKv(me.friend, 'idk', m.idk);
        if (had) for (const owner of this.store.friendOwners(me.friend)) this.toFriend(owner, 'friend_card', { friend: me.friend, nick: me.nick, emoji: me.emoji, hue: me.hue, idk: m.idk });
      }
      if ('quiet' in m) { const q = cleanQuiet(m.quiet); this.store.setKv(me.friend, 'quiet', q ? JSON.stringify(q) : null); }
      if (typeof m.calls === 'boolean' && (this.store.kv(me.friend, 'callsOn') !== '0') !== m.calls) {
        this.store.setKv(me.friend, 'callsOn', m.calls ? '1' : '0');
        for (const f of this.store.friends(me.friend)) {
          if (!JSON.parse(this.store.kv(me.friend, 'call:' + f.friend) || '{}').mine) continue;
          this.callPermFrom(f.friend, me.friend, m.calls);
          this.toFriend(me.friend, ...this.callFrame(me.friend, f.friend));
          if (!m.calls) this.toFriend(me.friend, 'call_end', { from: f.friend, call: '*', reason: 'off' });
        }
      }
      return; }
    if (m.t === 'knock_decline') {   // "not now" to a visitor of my anonymous link
      const door = this.doors.get(me.friend), ask = okKnockId(m.id) && [...(door?.socks || [])].find((s) => s.meta.kid === m.id), e = okKnockId(m.id) && door?.pend.get(m.id);
      if (ask || e) knockDeclined(door.book, ask ? ask.meta.who.pub : e.mem.pub, this.now());
      if (ask) this.endKnock(ask, 'knock_no');
      return this.knockGone(me.friend, String(m.id).slice(0, 24));
    }
    // ── friend voice calls: consent + signalling relay only (like FriendDO) ──
    if (m.t === 'call_allow') {
      if (!this.store.isFriend(me.friend, m.to)) return;
      const kv = this.kvOf(me.friend); setMine(kv.get, kv.set, m.to, m.on);
      const on = callPerm(kv.get, m.to).mine;
      this.callPermFrom(m.to, me.friend, on);
      this.toFriend(me.friend, ...this.callFrame(me.friend, m.to));
      if (!on) this.toFriend(me.friend, 'call_end', { from: m.to, call: '*', reason: 'off' });
      return;
    }
    if (m.t === 'call_ask') {
      if (!this.store.isFriend(me.friend, m.to)) return;
      const kv = this.kvOf(me.friend);
      if (!askOk(kv.get, kv.set, m.to, this.now())) return sock.send(frame('error', { code: 'call_ask_wait' }));
      await this.notice(m.to, { kind: 'call_ask', from: me.friend });
      return sock.send(frame('call_ask_sent', { to: m.to }));
    }
    if (m.t === 'call_ring') {
      if (!this.store.isFriend(me.friend, m.to) || !okCallId(m.call)) return;
      const kv = this.kvOf(me.friend);
      if (!bothAllow(kv.get, m.to)) return sock.send(frame('call_end', { from: m.to, call: m.call, reason: 'off' }));
      if (!attemptOk(kv.get, kv.set, this.now())) return;
      const r = await this.callRing(m.to, me.friend, m.call);
      if (r === 'off') return sock.send(frame('call_end', { from: m.to, call: m.call, reason: 'off' }));
      for (const o of this.friendSocks.get(me.friend) || []) if (o !== sock) o.send(frame('call_busy_here', { to: m.to, call: m.call }));
      return sock.send(frame('call_ringing', { to: m.to, call: m.call, push: r === 'pushed' }));
    }
    if (m.t === 'keys') {
      const keys = {};
      for (const f of m.friends.filter((f) => this.store.isFriend(me.friend, f)).slice(0, 50)) keys[f] = this.store.kv(f, 'idk') || null;
      return sock.send(frame('keys', { keys }));
    }
    if (m.t === 'call_report') {
      if (!this.store.isFriend(me.friend, m.to)) return;
      const reason = ['spam', 'harassment', 'sexual', 'hate', 'minor', 'scam', 'other'].includes(m.reason) ? m.reason : 'other';
      const list = JSON.parse(this.store.kv('global', 'call_reports') || '[]');
      if (!list.some((r) => r.reporter === me.friend && r.target === m.to && r.at > Date.now() - 600000)) list.unshift({ id: randomId(6), at: Date.now(), reporter: me.friend, target: m.to, reason });
      this.store.setKv('global', 'call_reports', JSON.stringify(list.slice(0, 200)));
      return sock.send(frame('call_reported', { to: m.to }));
    }
    if (m.t === 'call_answer' || m.t === 'call_signal' || m.t === 'call_end') {
      if (!this.store.isFriend(me.friend, m.to) || !okCallId(m.call)) return;
      const data = { from: me.friend, call: m.call };
      if (m.t === 'call_answer') { data.accept = m.accept === true; this.store.setKv(me.friend, 'ring', null); for (const o of this.friendSocks.get(me.friend) || []) if (o !== sock) o.send(frame('call_end', { from: m.to, call: m.call, reason: 'elsewhere' })); }
      if (m.t === 'call_signal') { const sig = cleanSignal(m); if (!sig) return; Object.assign(data, sig); }
      if (m.t === 'call_end') { data.reason = END_REASONS.includes(m.reason) ? m.reason : 'hangup'; this.store.setKv(me.friend, 'ring', null); }
      await this.callRelay(m.to, m.t, data);
      return;
    }
    if (m.t === 'group_respond') { if (typeof m.group !== 'string' || typeof m.id !== 'string') return; return sock.send(frame('group_answer', { group: m.group, id: m.id, ...this.groupRespond(me, m.group, m.id, m.join === true) })); }
    if (m.t === 'invite') { const code = randomId(8); this.store.addInvite(me.friend, code); return sock.send(frame('invite', { friend: me.friend, code })); }
  }

  close(sock) {
    const meta = sock.meta;
    if (!meta || !meta.kind) return;
    if (meta.kind === 'match') this.pools.get(meta.key)?.delete(sock);
    else if (meta.kind === 'knock') this.visitorGone(sock, false);   // the visitor's page closed: kept, or missed after the grace minute
    else if (meta.kind === 'again') { const set = this.again.get(meta.key); if (set) { set.delete(sock); if (!set.size) this.again.delete(meta.key); } }
    else if (meta.kind === 'chat') {
      const chat = this.chats.get(meta.key);
      if (chat && chat.socks.get(meta.who.device) === sock) {
        chat.socks.delete(meta.who.device);
        if (chat.games) chat.games.tick();
        // a dropped socket doesn't end the chat: "reconnecting…" for the other side, 60 s to come back (like the worker)
        if (!chat.ended) {
          for (const s of chat.socks.values()) s.send(frame('peer_away', { graceMs: LIMITS.resumeGraceMs }));
          clearTimeout(chat.timer);
          chat.timer = setTimeout(() => { if (chat.socks.size < 2 && !chat.ended) { this.endChat(meta.key, chat); for (const s of chat.socks.values()) s.send(frame('peer_left')); } }, LIMITS.resumeGraceMs);
          chat.timer.unref?.();
        }
      }
    } else if (meta.kind === 'room' || meta.kind === 'group') {
      const r = this.rooms.get(meta.key);
      if (r) { r.socks.delete(sock); if (r.games) r.games.tick(); r.typing.delete(meta.who.pub); r.dirty = true; const mm = r.meta && r.meta.members && r.meta.members.get(meta.who.device); if (mm && ![...r.socks].some((o) => o.meta.who.device === meta.who.device)) mm.seen = this.now(); }
    } else if (meta.kind === 'friend') this.friendSocks.get(meta.key)?.delete(sock);
    else if (meta.kind === 'lchat') { const socks = this.lchats?.get(meta.key); if (socks && socks[meta.side]?.get(meta.rep) === sock) { socks[meta.side].delete(meta.rep); if (!socks[meta.side].size) for (const k of socks[meta.side === 'o' ? 'v' : 'o'].values()) k.send(frame('lpresence', { here: false })); } }
    else if (meta.kind === 'fgame') { const r = this.fgames && this.fgames.get(meta.key); if (r && r.socks.get(meta.who.device) === sock) { r.socks.delete(meta.who.device); if (r.games) r.games.tick(); } }
    meta.kind = '';
  }

  // ── HTTP (same paths and answers as the worker) → { status, body } ──
  async http(method, path, q, body, headers, ip, host) {
    if (path === '/health') return { status: 200, body: { ok: true, proto: PROTO, backend: 'oracle', usagePct: 0, roomsOpen: true, newSessions: true, online: this.online().total, at: this.now() } };
    if (path === '/hit') return { status: 200, body: { ok: true } };   // page events: counted on the Cloudflare worker only (admin stats)
    if (path === '/config' || path === '/stats') {
      const o = this.online();
      return { status: 200, body: { proto: PROTO, backend: 'oracle', ws: `wss://${host}`, online: o.total, rooms: TOPIC_ROOMS.map((r) => ({ room: r, online: o.rooms[r] || 0 })),
        regions: REGIONS, roomsOpen: true, full: false, overflow: false, vapid: this.o.vapid?.VAPID_PUBLIC_KEY || null, turnstile: this.turnstile.enabled ? this.turnstile.siteKey || null : null, google: this.o.google || null } };
    }
    if (path === '/confess-info' && method === 'GET') {   // same as the worker
      const p = this.confess.publicPost(String(q.get('id') || '').slice(0, 20));
      return p ? { status: 200, body: { ok: true, post: p } } : { status: 404, body: { ok: false, error: 'gone' } };
    }
    if (path === '/mask-info' && method === 'GET') {   // same as the worker
      const hh = String(q.get('h') || '').toLowerCase(), code = String(q.get('code') || '').toLowerCase(), idp = parseMaskId(String(q.get('id') || '').replace(/-(\d{4})$/, '#$1'));
      const card = handleShape(hh) ? this.store.maskByHandle(hh) : validLinkCode(code) ? this.store.maskByCode(code) : idp ? this.store.maskPublic(idp.name, idp.num) : null;
      const out = card ? { id: card.id, avatar: card.avatar, color: card.color, code: card.code, handle: card.handle || card.code } : null;
      return out ? { status: 200, body: { ok: true, card: out } } : { status: 404, body: { ok: false, error: 'mask_not_found' } };
    }
    if (path === '/group-info' && method === 'GET') {
      const slug = String(q.get('slug') || '').toLowerCase(), code = String(q.get('code') || '');
      let d = [...this.dir.values()].find((x) => (slug ? x.slug === slug : !!code && x.jcode === code));
      if (d && d.pub) { this.dirMergeDups(); if (d.mergedInto) d = this.dir.get(d.mergedInto); }   // a merged duplicate's link shows the main group
      const row = d ? this.dirRow(d) : null;
      const open = row && !row.hidden && !row.deleted && (slug ? row.pub : !row.pub);
      const card = (x) => ({ id: x.id, slug: x.slug, title: x.title, emoji: x.emoji, vibe: x.vibe, tags: x.tags, members: x.members, online: x.online, joinsWeek: x.joinsWeek, last: x.last, created: x.created });
      const tags = row ? row.tags : [];
      const all = this.dirList().filter((x) => !row || x.id !== row.id);
      const similar = [...all.filter((x) => x.tags.some((t) => tags.includes(t))), ...all].filter((x, i, a) => a.indexOf(x) === i).slice(0, 4).map(card);
      return open ? { status: 200, body: { ok: true, group: { ...card(row), pub: row.pub, resting: row.resting, back: row.back, ...(code ? { code } : {}) }, similar } } : { status: 404, body: { ok: false, gone: true, similar } };
    }
    if (path === '/filter-feedback' && method === 'POST') {   // same as the worker: rule + masked match only
      if (!this.ipApi.hit(ip)) return { status: 429, body: { ok: false, error: 'slow_down' } };
      const rule = String(body.rule || ''), match = String(body.match || '').slice(0, 40).replace(/\d/g, '#');
      if (!CONTACT_RULES.includes(rule) || !match) return { status: 400, body: { ok: false, error: 'bad_feedback' } };
      const fb = JSON.parse(this.store.kv('global', 'filter_fb') || '{}'), k = rule + '|' + match;
      fb[k] = { rule, match, n: ((fb[k] && fb[k].n) || 0) + 1, last: this.now() };
      this.store.setKv('global', 'filter_fb', JSON.stringify(fb));
      return { status: 200, body: { ok: true } };
    }
    if (path === '/groups-sitemap' && method === 'GET') return { status: 200, body: { ok: true, groups: this.dirList().map((g) => ({ slug: g.slug, last: g.last })) } };
    if (path === '/groups' && method === 'GET') {
      return { status: 200, body: { ok: true, at: this.now(), groups: this.dirList().map(({ pub, hidden, deleted, resting, back, mergedInto, ...g }) => ({ ...g, ...(back ? { back: true } : {}) })), merged: this.dirMerged() } };
    }
    if (path.startsWith('/api/')) {
      if (method !== 'POST') return { status: 405, body: { ok: false, error: 'POST only' } };
      if (!this.ipApi.hit(ip)) return { status: 429, body: { ok: false, error: 'slow_down' } };
      if (String(body.age) !== '18') return { status: 403, body: { ok: false, error: 'rules_required' } };
      const { who, deny, mask, botFlag } = await this.identify(String(body.device || ''), ip, body.lang === 'bn' ? 'bn' : 'en');
      if (deny) return { status: 403, body: { ok: false, error: 'not_allowed' } };
      if (path === '/api/human') {   // Part E (same answers as the worker)
        const T = this.turnstile, ttl = botFlag ? HUMAN.flaggedTicketMs : HUMAN.ticketMs;
        const give = async () => ({ status: 200, body: { ok: true, ticket: await issueTicket(this.o.secret, who.device, Date.now(), ttl), exp: Date.now() + ttl } });
        if (!T.enabled) return give();
        if (T.testSecret && typeof body.test === 'string' && safeEqual(body.test, T.testSecret)) return give();
        const why = automationReason(body.sig), token = typeof body.token === 'string' ? body.token : '';
        const ok = T.verify ? T.verify(token) : await verifyTurnstile(body.preview === true && T.preview ? TURNSTILE_TEST.secret : T.secret || '', token, ip);
        if (ok === null && !why) { const exp = Date.now() + HUMAN.outageTicketMs; return { status: 200, body: { ok: true, ticket: await issueTicket(this.o.secret, who.device, Date.now(), HUMAN.outageTicketMs), exp } }; }
        if (!ok) return { status: 403, body: { ok: false, error: why ? 'challenge_hard' : 'challenge' } };
        if (why === 'webdriver' || why === 'headless') return { status: 403, body: { ok: false, error: 'automation' } };
        if (why === 'no_interaction') return { status: 403, body: { ok: false, error: 'challenge_hard' } };
        return give();
      }
      if (path === '/api/mask') return { status: 200, body: { ok: true, mask } };
      if (path === '/api/id/merge') {   // same as the worker (stranger-core/account.js)
        const other = String(body.other || '');
        if (!/^[A-Za-z0-9_-]{16,64}$/.test(other) || other === who.device) return { status: 400, body: { ok: false, error: 'bad' } };
        if (!this.store.knownDevice(other)) return { status: 200, body: { ok: true, keep: who.device } };
        const ofr = await friendKey(this.o.secret, other);
        const info = (f, d) => ({ ...this.store.accountInfo(f), link: this.linkOn(f), off: !!this.store.kv(f, 'link_off'), merged: !!this.store.kv(f, 'merged_into'), named: this.store.named(d) });
        const used = (a) => !!(a && a.link && !a.merged && (Number(a.amsg) || 0) + (Number(a.lco) || 0) > 0);
        if (body.check === true) { const a = info(who.friend, who.device), b = info(ofr, other); return { status: 200, body: { ok: true, both: used(a) && used(b), here: { amsg: a.amsg, lco: a.lco }, other: { amsg: b.amsg, lco: b.lco } } }; }
        const ia = info(who.friend, who.device), ib = info(ofr, other), local = body.keep === 'this' ? true : body.keep === 'other' ? false : keepLocal(ia, ib);
        const [wf, lf, li, keep] = local ? [who.friend, ofr, ib, who.device] : [ofr, who.friend, ia, other];
        this.mergeAccounts(wf, lf, li);
        return { status: 200, body: { ok: true, keep } };
      }
      if (path === '/api/id/google') {   // same as the worker ("Continue with Google": an HMAC of Google's account number → the device)
        const gk = (k) => 'gid:' + k;
        if (body.status === true) return { status: 200, body: { ok: true, on: !!this.o.google, saved: !!this.o.google && !!this.store.kv('gidrev:' + who.device, 'k') } };
        if (!this.o.google) return { status: 503, body: { ok: false, error: 'off' } };
        this.gKeys = this.gKeys || (this.o.googleJwks ? async () => this.o.googleJwks : googleKeys());
        const sub = await verifyIdToken(String(body.credential || ''), this.o.google, this.gKeys, Math.floor(this.now() / 1000));
        if (!sub) return { status: 401, body: { ok: false, error: 'bad_token' } };
        const k = await googleKey(this.o.secret, sub);
        const set = (dev) => { const old = this.store.kv(gk(k), 'device'); if (old) this.store.setKv('gidrev:' + old, 'k', null); this.store.setKv(gk(k), 'device', dev); this.store.setKv('gidrev:' + dev, 'k', k); };
        let mapped = this.store.kv(gk(k), 'device') || null;
        const info = (f, d) => ({ ...this.store.accountInfo(f), link: this.linkOn(f), off: !!this.store.kv(f, 'link_off'), merged: !!this.store.kv(f, 'merged_into'), named: this.store.named(d) });
        const ofr = mapped && mapped !== who.device ? await friendKey(this.o.secret, mapped) : '';
        const ib = ofr ? info(ofr, mapped) : null;
        if (ib && ib.merged) mapped = null;
        const ia = info(who.friend, who.device), act = googleAction(mapped, who.device, ia);
        if (act === 'save' || act === 'same') { set(who.device); return { status: 200, body: { ok: true, act, device: who.device } }; }
        if (act === 'switch') { if (ia.link || ia.amsg) this.mergeAccounts(ofr, who.friend, ia); return { status: 200, body: { ok: true, act, device: mapped } }; }
        if (body.keep !== 'this' && body.keep !== 'google') return { status: 200, body: { ok: true, act: 'choose', here: { amsg: ia.amsg, lco: ia.lco }, google: { amsg: ib.amsg, lco: ib.lco } } };
        if (body.keep === 'this') { this.mergeAccounts(who.friend, ofr, ib); set(who.device); } else this.mergeAccounts(ofr, who.friend, ia);
        return { status: 200, body: { ok: true, act: 'merged', device: body.keep === 'this' ? who.device : mapped } };
      }
      if (path === '/api/id/move/start') {
        this.moves = this.moves || new Map(); const now = this.now();
        for (const [c, v] of this.moves) if (v.exp < now || v.device === who.device) this.moves.delete(c);
        const code = newMoveCode(); this.moves.set(code, { device: who.device, exp: now + MOVE.ttlMs });
        return { status: 200, body: { ok: true, code, exp: now + MOVE.ttlMs } };
      }
      if (path === '/api/id/move/put' || path === '/api/id/move/status' || path === '/api/id/move/get' || path === '/api/id/move/done') {   // same as the worker
        const lookup = String(body.lookup || ''); this.mv = this.mv || new Map();
        if (!okLookup(lookup)) return { status: 400, body: { ok: false, error: 'bad' } };
        const now = this.now(); for (const [k, v] of this.mv) if (v.exp < now) this.mv.delete(k);
        let b = this.mv.get(lookup);
        if (path === '/api/id/move/put') {
          const idx = Number(body.idx), total = Number(body.total), data = String(body.data || '');
          if (!Number.isInteger(total) || total < 1 || total > MOVE.chunksMax || !Number.isInteger(idx) || idx < 0 || idx >= total || !okChunk(data)) return { status: 400, body: { ok: false, error: 'bad' } };
          if (!b) { b = { device: who.device, total, exp: now + MOVE.ttlMs, claim: null, chunks: new Map() }; this.mv.set(lookup, b); }
          else if (b.device !== who.device || b.total !== total || b.claim) return { status: 409, body: { ok: false, error: 'taken' } };
          b.chunks.set(idx, data);
          return { status: 200, body: { ok: true, have: [...b.chunks.keys()].sort((x, y) => x - y) } };
        }
        if (path === '/api/id/move/status') return b && b.device === who.device ? { status: 200, body: { ok: true, total: b.total, have: [...b.chunks.keys()].sort((x, y) => x - y), exp: b.exp, claimed: !!b.claim } } : { status: 404, body: { ok: false, error: 'gone' } };
        const claim = String(body.claim || '');
        if (claim && !okClaim(claim)) return { status: 400, body: { ok: false, error: 'bad' } };
        if (path === '/api/id/move/get') {
          if (!b || (b.claim && b.claim !== claim)) return { status: 404, body: { ok: false, error: 'bad_code' } };
          if (b.chunks.size < b.total) return { status: 202, body: { ok: false, error: 'not_ready', have: b.chunks.size, total: b.total } };
          if (!b.claim) b.claim = createHash('sha256').update(lookup + Math.random() + now).digest('hex').slice(0, 32);
          const d = b.chunks.get(Number(body.idx));
          return d ? { status: 200, body: { ok: true, total: b.total, claim: b.claim, data: d } } : { status: 404, body: { ok: false, error: 'bad' } };
        }
        if (b && ((b.claim && b.claim === claim) || b.device === who.device)) { this.mv.delete(lookup); return { status: 200, body: { ok: true } }; }
        return { status: 200, body: { ok: false } };
      }
      if (path === '/api/lchat/rekey') {   // same as the worker
        const id = String(body.id || ''), m = /^[a-z0-9]{24}$/.test(id) ? this.store.lcMeta(id) : null;
        const side = m && (m.o.device === who.device ? 'o' : m.v.device === who.device ? 'v' : null);
        if (!side) return { status: 400, body: { ok: false, error: 'gone' } };
        const r = this.lcRekey(id, side, String(body.pk || ''), null); return { status: r.ok ? 200 : 400, body: r };
      }
      if (path === '/api/id/move/claim') {
        const code = cleanMoveCode(body.code); this.moves = this.moves || new Map();
        if (!okMoveCode(code)) return { status: 400, body: { ok: false, error: 'bad_code' } };
        const v = this.moves.get(code); this.moves.delete(code);
        if (!v || v.exp < this.now()) return { status: 404, body: { ok: false, error: 'bad_code' } };
        return { status: 200, body: { ok: true, device: v.device } };
      }
      if (path === '/api/games/board') return { status: 200, body: { ok: true, ...this.store.gameBoard(who.device, this.cnow()) } };
      if (path === '/api/amsg/key') return { status: 200, body: this.store.inboxAdd(who.friend, String(body.pub || '')) };
      if (path === '/api/amsg/send' || path === '/api/amsg/to') {   // same as the worker
        const link = String(body.link || ''), code = link.toLowerCase();
        const card = handleShape(code) ? this.store.maskByHandle(code) : null, idp = card || parseLinkMask(link);
        const dev = idp ? this.store.resolveMask(idp.name, idp.num) : null, owner = dev ? this.liveOwner(await friendKey(this.o.secret, dev)) : '';
        if (owner && owner === who.friend) return { status: 400, body: { ok: false, error: 'mask_is_you' } };
        if (!owner || !this.linkLive(owner)) return { status: 404, body: { ok: false, error: 'off' } };
        if (path === '/api/amsg/to') return { status: 200, body: { ok: true, keys: this.store.inboxKeys(owner).map((k) => k.pub) } };
        const sealed = body.e !== undefined;   // end-to-end encrypted: filtered on the sender's device
        if (sealed && !okSealed(body.e)) return { status: 400, body: { ok: false, error: 'bad' } };
        const c = sealed ? { ok: true, text: '', selfharm: false } : checkAmsg(body.text);
        if (!c.ok) return { status: 400, body: { ok: false, error: c.error } };
        const lim = this.store.amsgGateMine(who.friend, owner);
        if (lim) return { status: 429, body: { ok: false, error: lim } };
        if (this.store.amsgAdd(owner, { id: randomId(9).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16).padEnd(10, '0'), text: c.text, ...(sealed ? { e: body.e } : {}), sender: who.friend, selfharm: c.selfharm, dev: who.device, iph: who.iph })
          && !this.toFriend(owner, 'amsg', { unread: this.store.amsgUnread(owner) })) await this.pushTo(owner, { k: 'amsg' }, 86400);
        this.gmNudgeArm(who.friend);
        return { status: 200, body: { ok: true, selfharm: c.selfharm } };
      }
      if (path === '/api/lchat/pull' || path === '/api/lchat/ack') {   // 👀 Guess Me storage: background sync (worker: LinkChatDO.pull / ack)
        const id = String(body.id || ''), rep = String(body.rep || ''), m = /^[a-z0-9]{24}$/.test(id) ? this.store.lcMeta(id) : null;
        const side = m && (m.o.device === who.device ? 'o' : m.v.device === who.device ? 'v' : null);
        if (!side || !okRep(rep)) return { status: 404, body: { ok: false, error: 'gone' } };
        if (path === '/api/lchat/ack') { this.store.lcAcked(id, side, rep, Number(body.upto) || 0, this.now()); return { status: 200, body: { ok: true, left: this.store.lcStored(id) } }; }
        this.store.lcRegister(id, side, rep, this.now());
        const other = side === 'o' ? 'v' : 'o';
        return { status: 200, body: { ok: true, id, role: side, myPk: m[side].pk, peerPk: m[other].pk, hist: this.store.lcPending(id, side, rep, LC.histSend).map((r) => ({ seq: r.seq, id: r.id, mine: r.side === side, e: r.e, n: r.n, s: r.s, at: r.at })) } };
      }
      if (path === '/api/nicks') {   // ✏️ private nicknames — same rules as the worker
        const m = mergeNicks(JSON.parse(this.store.kv(who.friend, 'nicks') || '{}'), {});
        if (body.op !== 'set') return { status: 200, body: { ok: true, nicks: m } };
        const key = String(body.key || ''), n = cleanNickname(body.name);
        if (!okNickKey(key) || n === null) return { status: 400, body: { ok: false, error: 'bad' } };
        if (n && abuseReason(n, this.o.extraTerms)) return { status: 400, body: { ok: false, error: 'abuse' } };
        if (!m[key] && Object.keys(m).length >= NICK.keys) return { status: 200, body: { ok: false, error: 'full' } };
        const at = Math.min(Number(body.at) || this.now(), this.now());
        if (!m[key] || at > m[key].at) m[key] = { n, at };
        this.store.setKv(who.friend, 'nicks', JSON.stringify(m));
        return { status: 200, body: { ok: true, nick: m[key] } };
      }
      if (path === '/api/amsg/list') return { status: 200, body: this.store.amsgList(who.friend) };
      if (path === '/api/amsg/act') {
        const r = this.store.amsgAct(who.friend, String(body.id || ''), String(body.action || ''), typeof body.e === 'string' ? body.e : '');
        if (r.ok && r.report) { this.store.report({ reporter: who.device, target: r.report.dev || 'amsg', targetPub: '', targetIph: r.report.iph || '', targetMask: 'anonymous message', context: 'anonymous link message', reason: 'other', transcript: [{ from: 'them', text: r.report.sealed ? reportText(body.text) : r.report.text, at: r.report.at }] }); delete r.report; }
        return { status: r.ok ? 200 : 400, body: r };
      }
      if (path === '/api/mask/peek') {
        const p = parseMaskId(String(body.mask || '')), code = String(body.code || '').toLowerCase();
        const card = validLinkCode(code) ? this.store.maskByCode(code) : p ? this.store.maskPublic(p.name, p.num) : null;
        return card ? { status: 200, body: { ok: true, card } } : { status: 404, body: { ok: false, error: 'mask_not_found' } };
      }
      if (path === '/api/mask/handle') {   // same as the worker
        const r = this.store.setHandle(who.device, String(body.handle || '').slice(0, 40), this.o.extraTerms, body.check === true, Number(body.seed) || 0);
        if (r.ok && !body.check) this.forget?.(who.device);
        return { status: r.ok ? 200 : 400, body: r };
      }
      if (path === '/api/link/own') { this.store.count('own_link_' + (['link', 'sent', 'chat_end', 'declined', 'timeout', 'nudge'].includes(body.from) ? body.from : 'link')); return { status: 200, body: { ok: true } }; }
      if (path === '/api/mask/update') {
        const ch = {};
        if (typeof body.name === 'string') ch.name = body.name;
        if (typeof body.avatar === 'string') ch.avatar = body.avatar;
        if (body.color !== undefined) ch.color = Number(body.color);
        if (typeof body.bio === 'string') ch.bio = body.bio;
        const r = this.store.updateMask(who.device, ch, this.o.extraTerms);
        return { status: r.ok ? 200 : 400, body: r };
      }
      if (path === '/api/group') {   // Groups 2.0 (same rules as the worker)
        const tpl = TEMPLATES.find((x) => x.id === body.template);
        const title = cleanTitle(body.title) || (tpl ? tpl.title : '');
        const vibe = cleanTitle(typeof body.vibe === 'string' ? body.vibe : '', GROUP.vibeMax);
        const bad = checkGroupText(title, this.o.extraTerms) || checkGroupText(vibe, this.o.extraTerms, { allowEmpty: true });
        if (bad) return { status: 400, body: { ok: false, error: 'bad_name', reason: bad } };
        const no = this.canCreate(who.pub, who.iph);
        if (no) return { status: 429, body: { ok: false, error: no } };
        if (body.pub === true) { const same = this.dirNameTaken(title); if (same) return { status: 409, body: { ok: false, error: 'name_taken', group: same } }; }   // one public group per name
        this.dirCreates.push({ dev: who.pub, iph: who.iph, at: this.now() });
        const pub = body.pub === true, tags = inferTags(title, vibe, tpl && tpl.id);
        const slug = pub ? uniqueSlug(title, (x) => [...this.dir.values()].some((d) => d.slug === x)) : '';
        return { status: 200, body: { ok: true, ...this.createGroup(title, who, cleanEmoji(body.icon, tpl ? tpl.emoji : '💬'), { pub, vibe, tags, slug }) } };
      }
      if (path === '/api/group/invite') {
        const group = String(body.group || '');
        if (!/^[a-z0-9]{6,32}$/.test(group)) return { status: 400, body: { ok: false, error: 'no_group' } };
        let friend = typeof body.to === 'string' ? body.to : undefined;
        if (body.chat) {   // the stranger of my 1-to-1 chat
          const chat = String(body.chat);
          if (!/^[a-z0-9]{8,32}$/.test(chat) || !safeEqual(await chatToken(this.o.secret, chat, who.device), String(body.token || ''))) return { status: 403, body: { ok: false, error: 'bad_token' } };
          const c = this.chats.get(chat);
          friend = c && c.members.some((x) => x.device === who.device) ? c.members.find((x) => x.device !== who.device)?.friend : undefined;
          if (!friend) return { status: 400, body: { ok: false, error: 'bad_target' } };
        }
        const res = await this.groupInvite(who, group, { friend, mask: typeof body.mask === 'string' ? body.mask.slice(0, 40) : undefined });
        return { status: res.ok ? 200 : 400, body: res };
      }
      if (path === '/api/friend/redeem') {
        const to = String(body.to || ''), code = String(body.code || '');
        if (!/^[0-9a-f]{24}$/.test(to) || !code || to === who.friend || !this.store.takeInvite(to, code)) return { status: 410, body: { ok: false, error: 'invite_expired' } };
        const card = JSON.parse(this.store.kv(to, 'card') || '{}');
        const them = { friend: to, nick: card.nick || 'Friend', emoji: card.emoji || 'smile', hue: card.hue || 0 };
        this.addFriendBoth({ friend: who.friend, nick: who.nick, emoji: who.emoji, hue: who.hue }, them);
        return { status: 200, body: { ok: true, friend: them } };
      }
      if (path === '/api/rate') {
        const chat = String(body.chat || '');
        if (!/^[a-z0-9]{8,32}$/.test(chat) || !safeEqual(await chatToken(this.o.secret, chat, who.device), String(body.token || ''))) return { status: 403, body: { ok: false, error: 'bad_token' } };
        const peer = this.peerOf(chat, who.device);
        if (!peer) return { status: 410, body: { ok: false, error: 'too_late' } };
        const r = this.store.rate({ rater: who.device, chat, target: peer.device, targetPub: peer.pub, targetIph: peer.iph, up: !!body.up });
        return { status: r.ok ? 200 : 409, body: { ok: !!r.ok, error: r.error } };
      }
      if (path.startsWith('/api/confess')) return { status: 410, body: { ok: false, error: 'retired' } };   // Confess is retired (worker: the same)
      if (false && path.startsWith('/api/confess')) {
        const c = this.confess, dev = who.device, op = path.slice('/api/confess'.length) || '/wall', now = this.cnow();
        let r;
        if (op === '/wall') r = c.wall(dev, now, Math.random, body.peek === true);
        else if (op === '/summary') r = { ...c.summary(now), activity: c.activity(dev).total };
        else if (op === '/post') r = c.post(dev, who.iph, body, now, who.friend, { nick: who.nick, emoji: who.emoji, hue: who.hue });
        else if (op === '/clike') r = c.likeComment(dev, String(body.id || ''), now);
        else if (op === '/react') r = c.react(dev, String(body.id || ''), String(body.kind || ''), now);
        else if (op === '/comments') r = c.comments(dev, String(body.id || ''));
        else if (op === '/comment') r = c.comment(dev, String(body.id || ''), body, now);
        else if (op === '/report') r = c.report(dev, String(body.target || ''), String(body.reason || ''), now);
        else if (op === '/remind') r = c.remind(who.friend, body.on !== false, now);
        else return { status: 404, body: { ok: false, error: 'not_found' } };
        return { status: r.ok ? 200 : r.error === 'slow_down' || r.error === 'limit' ? 429 : r.error === 'closed' ? 409 : r.error === 'gone' ? 404 : 400, body: r };
      }
      if (path === '/api/push/test') {   // same as the worker: a real push to my own apps (at most every 20 s)
        const last = Number(this.store.kv(who.friend, 'gmtest_at') || 0);
        if (this.now() - last < 20000) return { status: 429, body: { ok: false, result: 'slow_down' } };
        this.store.setKv(who.friend, 'gmtest_at', String(this.now()));
        const r = await this.pushTo(who.friend, { k: 'gmtest' }, 300, 'high');
        return { status: 200, body: { ok: r === 'pushed', result: r } };
      }
      if (path === '/api/push/subscribe') {
        const sub = body.subscription;
        if (!(sub === null || (sub && typeof sub.endpoint === 'string' && /^https:\/\//.test(sub.endpoint) && sub.endpoint.length < 1000))) return { status: 400, body: { ok: false, error: 'bad_subscription' } };
        const m = this.pushSubs(who.friend), rk = /^[A-Za-z0-9_-]{6,40}$/.test(String(body.rep || '')) ? String(body.rep) : 'legacy';
        delete m.legacy; this.store.setKv(who.friend, 'push', null);
        if (sub) { m[rk] = cleanSub(sub); this.store.setKv(who.friend, 'push_gone', null); } else delete m[rk];
        const ks = Object.keys(m); while (ks.length > 4) delete m[ks.shift()];
        this.store.setKv(who.friend, 'pushes', JSON.stringify(m));
        return { status: 200, body: { ok: true } };
      }
      return { status: 404, body: { ok: false, error: 'not_found' } };
    }
    if (path.startsWith('/admin/')) {
      if (!this.o.adminToken) return { status: 503, body: { ok: false, error: 'ADMIN_TOKEN not set' } };
      const auth = String(headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (!safeEqual(auth, this.o.adminToken)) return { status: 401, body: { ok: false, error: 'unauthorized' } };
      if (path === '/admin/stats') { const days = []; for (let i = 13; i >= 0; i--) days.push({ day: new Date(this.now() - i * 86400000).toISOString().slice(0, 10), ev: {} }); return { status: 200, body: { ok: true, days, totals: {}, online: this.online(), mod: { reports: {}, newDevices: {}, counters: {}, namedLinks: 0, released: 0, devices: 0 } } }; }   // counts live on the worker
      if (path === '/admin/overview') return { status: 200, body: { ok: true, backend: 'oracle', usage: { used: 0, limit: 0, pct: 0, roomsOpen: true, newSessions: true }, online: this.online(), moderation: this.store.counts() } };
      if (path === '/admin/confessions') return { status: 200, body: { ok: true, posts: this.confess.reviewQueue() } };
      if (path === '/admin/confession' && method === 'POST') {
        const r = this.confess.adminAct(String(body.id || ''), String(body.action || ''));
        if (r.ok && r.ban) { this.store.banDirect?.(r.ban.dev, r.ban.iph, '7d', 'confession'); return { status: 200, body: { ok: true, banned: true } }; }
        return { status: 200, body: r };
      }
      if (path === '/admin/confess-clock' && method === 'POST' && this.o.testClock) { this.cOffset = Number(body.offset) || 0; return { status: 200, body: { ok: true, now: this.cnow() } }; }   // local tests only
      if (path === '/admin/call-reports') return { status: 200, body: { ok: true, reports: JSON.parse(this.store.kv('global', 'call_reports') || '[]') } };
      if (path === '/admin/reports') return { status: 200, body: { ok: true, reports: this.store.listReports(q.get('status') || 'open') } };
      if (path === '/admin/bans') return { status: 200, body: { ok: true, bans: this.store.listBans() } };
      if (path === '/admin/filter-feedback') return { status: 200, body: { ok: true, feedback: Object.values(JSON.parse(this.store.kv('global', 'filter_fb') || '{}')).sort((a, b) => b.n - a.n) } };
      if (path === '/admin/groups') return { status: 200, body: { ok: true, groups: [...this.dir.values()].filter((d) => !d.deleted).map((d) => ({ ...this.dirRow(d), reports: (this.dirReports.get(d.id) || new Map()).size })) } };
      if (method === 'POST') {
        if (path === '/admin/ban') {
          const reporters = this.store.reportersOf(Number(body.report));
          const r = this.store.banFromReport(Number(body.report), body.duration === 'permanent' ? 'permanent' : '7d', String(body.reason || 'admin').slice(0, 100));
          if (r.ok) for (const d of reporters) await this.notice(await friendKey(this.o.secret, d), { kind: 'report_action' });
          return { status: 200, body: r };
        }
        if (path === '/admin/unban') return { status: 200, body: this.store.unban(Number(body.ban)) };
        if (path === '/admin/dismiss') return { status: 200, body: this.store.dismiss(Number(body.report)) };
        if (path === '/admin/group-hide') return { status: 200, body: this.setGroupHidden(String(body.id || ''), body.on !== false) };
      }
      return { status: 404, body: { ok: false, error: 'not_found' } };
    }
    return { status: 200, body: { ok: true, service: 'stranger', proto: PROTO, backend: 'oracle' } };
  }
}
