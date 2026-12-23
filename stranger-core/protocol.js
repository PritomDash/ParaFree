// Stranger — wire protocol v1 (shared by the Cloudflare worker and the Oracle overflow server).
// Backend-agnostic JSON over WebSocket; see stranger-worker/PROTOCOL.md for the full description.
// Plain ES module with JSDoc so both TypeScript (worker) and Node (overflow server) use it unchanged.

export const PROTO = 1;

export const LIMITS = {
  textMax: 500,          // characters per message
  nickMax: 20,
  interestsMax: 5,
  interestMax: 24,
  historyMax: 50,        // messages kept in memory per room (never written to disk)
  roomShardMax: 1500,    // a topic room opens "#2" above this
  groupMax: 20,          // private group members (stored in the group)
  groupInviteMs: 7 * 24 * 3600 * 1000,      // a group invite expires after 7 days
  groupWarnMs: 25 * 24 * 3600 * 1000,       // no messages for 25 days → "deleted in 5 days unless someone chats"
  groupIdleMs: 30 * 24 * 3600 * 1000,       // no messages for 30 days → the private group is deleted
  invitesPerHour: 10,                        // group invites one Mask may send per hour
  groupSlowModeMs: 3000,
  randomAfterMs: 8000,   // interest match first, any stranger after this
  typingEveryMs: 1500,   // typing events are batched / throttled to this
  reportTranscriptMax: 60,
};

export const REGIONS = ['world', 'bd'];
export const TOPIC_ROOMS = ['everyone', 'study', 'bangladesh', 'tech', 'music', 'movies', 'gaming', 'random'];
export const REPORT_REASONS = ['spam', 'harassment', 'sexual', 'hate', 'minor', 'scam', 'other'];
// Our own sticker pack (inline SVG in the app — only the id travels; there are no uploads of any kind)
export const STICKERS = ['cat-dance', 'cat-dance-2', 'cat-wave', 'cat-love', 'cat-laugh', 'cat-sleepy', 'cat-study', 'cat-party',
  'hi', 'thanks', 'lol', 'gg', 'wow', 'sorry', 'bye', 'tea'];
// Emoji reactions on messages (a fixed set)
export const REACTIONS = ['❤️', '😂', '😮', '😢', '👍', '🙏'];

// Client → server message types and their allowed fields
const CLIENT = {
  find: ['region', 'interests', 'blocked'],
  msg: ['text', 'sticker', 'id', 're', 'th'],    // re = the message this one quotes; th = the thread (parent id) it belongs to
  vote: ['topic', 'side'],                        // Hot Topic: side 'a' | 'b' (one vote per Mask per topic)
  poll: ['q', 'options'],                         // a member's poll: question + 2–4 options (one per hour)
  poll_vote: ['poll', 'option'],
  react: ['id', 'emoji', 'to'],
  typing: ['on'],
  read: ['id', 'to'],
  skip: [],
  leave: [],
  report: ['reason', 'target'],
  block: ['target'],
  friend_add: [],
  friend_accept: ['from'],
  friend_decline: ['from'],
  friend_msg: ['to', 'text', 'sticker', 'id', 're'],
  friend_req: ['to', 'nick', 'mask'],             // mask = "SilentTiger#4821" (Add by Mask ID)
  presence: ['friends'],
  unfriend: ['target'],
  settings: ['online', 'invites', 'blocked'],     // invites = "Allow group invites"; blocked = pubs I blocked (no invites from them)
  invite: [],
  kick: ['target'],
  close_group: [],                                // owner: delete the group now
  leave_group: [],                                // stop being a member (owner leaving → longest-standing member owns it)
  group_settings: ['name', 'avatar', 'color', 'membersCanInvite'],   // owner only
  group_invite: ['mask', 'to', 'group'],          // in a group: mask = "Name#1234" or to = friend address; in a 1-to-1 chat: group = my group id
  invite_link: [],                                // the group's invite link code (owner, or members when allowed)
  reset_link: [],                                 // owner: a new invite link (the old one stops working)
  ping: [],
};

/** Normalised nickname: trimmed, single spaces, no control characters, max 20 chars. Empty → null. */
export function cleanNick(nick) {
  if (typeof nick !== 'string') return null;
  const n = nick.normalize('NFKC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.nickMax);
  return n || null;
}

/** Interest tags: lower-case words, letters/digits/space/-, max 5 × 24 chars, unique. */
export function cleanInterests(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const t = raw.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N} -]/gu, '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.interestMax);
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= LIMITS.interestsMax) break;
  }
  return out;
}

/**
 * Parse one client frame. Returns { ok: true, msg } with only the allowed fields, or { ok: false, code }.
 * @param {string|ArrayBuffer} raw
 */
export function parseClient(raw) {
  if (typeof raw !== 'string') return { ok: false, code: 'text_only' };   // binary frames: never (text only)
  if (raw.length > 4096) return { ok: false, code: 'too_big' };
  let m;
  try { m = JSON.parse(raw); } catch (_) { return { ok: false, code: 'bad_json' }; }
  if (!m || typeof m !== 'object' || typeof m.t !== 'string' || !(m.t in CLIENT)) return { ok: false, code: 'bad_type' };
  const msg = { t: m.t };
  for (const k of CLIENT[m.t]) if (k in m) msg[k] = m[k];
  for (const k of ['re', 'th']) if (k in msg && !(typeof msg[k] === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(msg[k]))) delete msg[k];
  if (msg.t === 'vote' && (typeof msg.topic !== 'string' || (msg.side !== 'a' && msg.side !== 'b'))) return { ok: false, code: 'bad_vote' };
  if (msg.t === 'poll_vote') { if (typeof msg.poll !== 'string' || !Number.isInteger(msg.option)) return { ok: false, code: 'bad_vote' }; msg.poll = msg.poll.slice(0, 40); }
  if (msg.t === 'poll' && (typeof msg.q !== 'string' || !Array.isArray(msg.options) || msg.options.length > 4 || msg.q.length > 400)) return { ok: false, code: 'bad_poll' };
  if ('mask' in msg && (typeof msg.mask !== 'string' || msg.mask.length > 40)) delete msg.mask;
  if ((msg.t === 'msg' || msg.t === 'friend_msg') && 'sticker' in msg) {   // a sticker message: a known id, no text
    if (!STICKERS.includes(msg.sticker)) return { ok: false, code: 'bad_sticker' };
    delete msg.text;
    msg.id = typeof msg.id === 'string' ? msg.id.slice(0, 40) : undefined;
    return { ok: true, msg };
  }
  if (msg.t === 'react') {
    if (!REACTIONS.includes(msg.emoji) || typeof msg.id !== 'string') return { ok: false, code: 'bad_reaction' };
    msg.id = msg.id.slice(0, 40);
    return { ok: true, msg };
  }
  if (msg.t === 'msg' || msg.t === 'friend_msg') {
    if (typeof msg.text !== 'string') return { ok: false, code: 'bad_text' };
    msg.text = msg.text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim();
    if (!msg.text) return { ok: false, code: 'empty' };
    if (msg.text.length > LIMITS.textMax) return { ok: false, code: 'too_long' };
    msg.id = typeof msg.id === 'string' ? msg.id.slice(0, 40) : undefined;
  }
  if (msg.t === 'find') {
    msg.region = REGIONS.includes(msg.region) ? msg.region : 'world';
    msg.interests = cleanInterests(msg.interests);
    msg.blocked = Array.isArray(msg.blocked) ? msg.blocked.filter((x) => typeof x === 'string').slice(0, 500) : [];
  }
  if (msg.t === 'report' && !REPORT_REASONS.includes(msg.reason)) msg.reason = 'other';
  if (msg.t === 'typing') msg.on = !!msg.on;
  if (msg.t === 'settings') {
    if ('online' in msg) msg.online = !!msg.online;
    if ('invites' in msg) msg.invites = !!msg.invites;
    if ('blocked' in msg) msg.blocked = Array.isArray(msg.blocked) ? msg.blocked.filter((x) => typeof x === 'string' && x.length <= 40).slice(0, 500) : [];
  }
  if (msg.t === 'group_settings') {
    if ('name' in msg && typeof msg.name !== 'string') delete msg.name;
    if ('avatar' in msg && typeof msg.avatar !== 'string') delete msg.avatar;
    if ('color' in msg) msg.color = Number(msg.color);
    if ('membersCanInvite' in msg) msg.membersCanInvite = !!msg.membersCanInvite;
  }
  if (msg.t === 'group_invite') for (const k of ['mask', 'to', 'group']) if (k in msg && (typeof msg[k] !== 'string' || msg[k].length > 40)) delete msg[k];
  if (msg.t === 'presence') msg.friends = Array.isArray(msg.friends) ? msg.friends.filter((x) => typeof x === 'string').slice(0, 100) : [];
  return { ok: true, msg };
}

/** A server frame (always carries the protocol version). */
export function frame(t, data = {}) { return JSON.stringify({ v: PROTO, t, ...data }); }

/** The exact heartbeat strings (answered by the platform without waking the room: setWebSocketAutoResponse). */
export const PING = '{"t":"ping"}';
export const PONG = '{"t":"pong"}';

/** "everyone" + shard 2 → "Everyone #2" */
export function roomLabel(room, shard = 1) {
  const name = room.charAt(0).toUpperCase() + room.slice(1);
  return shard > 1 ? `${name} #${shard}` : name;
}
