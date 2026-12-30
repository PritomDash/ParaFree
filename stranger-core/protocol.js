// Stranger — wire protocol v1 (shared by the Cloudflare worker and the Oracle overflow server).
// Backend-agnostic JSON over WebSocket; see stranger-worker/PROTOCOL.md for the full description.
// Plain ES module with JSDoc so both TypeScript (worker) and Node (overflow server) use it unchanged.

export const PROTO = 1;

export const LIMITS = {
  textMax: 500,          // characters per message
  nickMax: 20,
  interestsMax: 5,
  interestMax: 24,
  historyMax: 50,        // 1-to-1: recent lines kept in memory for a report
  groupHistoryMax: 100,  // group chats: messages shown on join (stored in the group, 24 h)
  groupKeepMs: 24 * 3600 * 1000,
  roomShardMax: 1500,    // a topic room opens "#2" above this
  groupMax: 20,          // private group members
  groupInviteMs: 7 * 24 * 3600 * 1000,   // a group invite is valid for 7 days
  groupWarnMs: 25 * 24 * 3600 * 1000,    // a private group with no messages for 25 days: members are warned
  groupIdleMs: 30 * 24 * 3600 * 1000,    // … and at 30 days it is deleted
  invitesPerHour: 10,                    // group invites one person can send per hour
  groupSlowModeMs: 3000,
  randomAfterMs: 8000,
  repeatAfterMs: 10000,   // the stranger you just met again: only when no one else is there, after this long waiting   // interest match first, any stranger after this
  typingEveryMs: 1500,   // typing events are batched / throttled to this
  reportTranscriptMax: 60,
  resumeGraceMs: 60000,  // a dropped 1-to-1 socket (phone locked, app switched, network blip) can come back within 60 s — both sides
  staleSocketMs: 45000,  // no ping heard for this long = a dead socket (an app killed without a goodbye)
};

export const REGIONS = ['world', 'bd'];
export const TOPIC_ROOMS = ['everyone', 'study', 'bangladesh', 'cricket', 'tech', 'music', 'movies', 'gaming', 'latenight', 'random'];
export const REPORT_REASONS = ['spam', 'harassment', 'sexual', 'hate', 'minor', 'scam', 'bot', 'other'];   // bot = "This is a bot 🤖"
// Our own sticker pack (inline SVG in the app — only the id travels; there are no uploads of any kind)
export const STICKERS = ['cat-dance', 'cat-dance-2', 'cat-wave', 'cat-love', 'cat-laugh', 'cat-sleepy', 'cat-study', 'cat-party',
  'hi', 'thanks', 'lol', 'gg', 'wow', 'sorry', 'bye', 'tea'];
// Emoji reactions on messages (a fixed set)
export const REACTIONS = ['❤️', '😂', '😮', '😢', '👍', '🙏'];

// Client → server message types and their allowed fields
const CLIENT = {
  find: ['region', 'interests', 'blocked'],
  msg: ['text', 'sticker', 'id', 're', 'hp', 'e', 'n'],   // e + n = an end-to-end encrypted 1-to-1 message (ciphertext + counter)    // re = the id of the message this one replies to; hp = the hidden honeypot field was filled (a bot)
  react: ['id', 'emoji', 'to', 'off'],          // off = take my reaction back
  typing: ['on'],
  read: ['id', 'to'],
  skip: [],
  leave: [],
  report: ['reason', 'target', 'transcript'],    // transcript = recent messages the reporter chose to send (1-to-1 chats are end-to-end encrypted)
  block: ['target'],
  friend_add: [],
  friend_accept: ['from'],
  friend_decline: ['from'],
  friend_msg: ['to', 'text', 'sticker', 'id', 're', 'hp', 'e', 'n', 's'],   // e + n + s = end-to-end encrypted (s = the per-message salt)
  friend_req: ['to', 'nick', 'mask'],            // mask = "SilentTiger#4821" (Add by Mask ID)
  presence: ['friends'],
  unfriend: ['target'],
  settings: ['online', 'invites', 'metReq', 'calls', 'quiet', 'idk', 'link', 'gmute'],   // gmute = group ids muted on this device (no group pushes for them)   // link = "My anonymous link" is on (off by default)   // idk = this device's public identity key (friend-chat encryption)   // calls = "Allow calls from friends" (master); quiet = quiet hours   // metReq = "Allow friend requests from people I met"             // invites = "Allow group invites"
  invite: [],
  kick: ['target'],
  close_group: [],
  edit_group: ['title', 'emoji', 'vibe'],        // Groups 2.0 owner: name, emoji, one-line description
  pin: ['id'],                                   // owner: pin a message at the top (id null = unpin)
  mute: ['target', 'on'],                        // owner: mute / unmute a member
  history: ['before'],
  members: [],
  group_invite: ['to', 'mask'],                  // invite a friend (friend key) or a Mask ID to this private group
  invite_link: [], reset_link: [],
  set_confess: ['on'],                           // owner: Midnight Confession card / pop-up in this group (on = shown)
  set_invites: ['on'],                           // owner: "Members can invite"
  game: ['a', 'g', 'i', 'text', 'id', 's', 'v'],   // v = a game's own value (a vote, a bid, a card, a token)
  lmsg: ['id', 'e', 'n', 's', 'hp'],                  // a saved link chat (LinkChatDO): end-to-end encrypted only
  lread: ['seq'], ltyping: [], ldelete: ['block'],
  lgot: ['upto'],
  lrekey: ['pk'],                                  // a saved link chat: this device lost its key (cleared data / new install) → its new PUBLIC key (never blocks chatting)                                  // a saved link chat: "stored on this device up to seq" (the server then drops its copy)
  fgame: ['to', 'g'],                            // friend socket: a pass to the game room for me + this friend (g = the game I start: the friend is told)
         // games inside a chat (G1–G3): a = new | join | start | leave | pick | guess | stroke | undo | clear | again | state
  transfer: ['target'],                          // owner: make another member the owner
  leave_group: [],                               // leave a private group for good (switching tabs never does)
  knock_decline: ['id'],                         // friend socket: "not now" to someone waiting at my anonymous link
  knock_cancel: [],                              // a visitor's own "cancel my request" (the request socket)
  group_respond: ['group', 'id', 'join'],        // friend socket: answer a group invite                                    // group chats: who is here (avatar + Mask ID; online first)                            // group chats: older messages (scrolling up), before = a time
  // friend voice calls (friend socket only; signalling relay — audio is peer-to-peer and never reaches a server)
  call_allow: ['to', 'on'],                      // "📞 Allow calls from <friend>"
  call_ask: ['to'],                              // "📞 Can we call?" (one per 24 h)
  call_ring: ['to', 'call'],
  call_answer: ['to', 'call', 'accept'],
  call_signal: ['to', 'call', 'sdp', 'ice'],
  call_end: ['to', 'call', 'reason'],
  call_report: ['to', 'reason'],
  keys: ['friends'],                             // friends' public identity keys (friend-chat encryption)                 // a report about calls → admin queue, metadata only (no audio exists anywhere)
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
  // (a WebRTC offer/answer is a few KB: only call_signal frames may be larger, up to 16 KB)
  if (raw.length > 4096 && !(raw.length <= 16384 && raw.startsWith('{"t":"call_signal"')) && !(raw.length <= 65536 && raw.startsWith('{"t":"report"'))) return { ok: false, code: 'too_big' };   // a report carries the last 50 messages
  let m;
  try { m = JSON.parse(raw); } catch (_) { return { ok: false, code: 'bad_json' }; }
  if (!m || typeof m !== 'object' || typeof m.t !== 'string' || !(m.t in CLIENT)) return { ok: false, code: 'bad_type' };
  const msg = { t: m.t };
  for (const k of CLIENT[m.t]) if (k in m) msg[k] = m[k];
  if ('re' in msg && !(typeof msg.re === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(msg.re))) delete msg.re;
  if ('mask' in msg && (typeof msg.mask !== 'string' || msg.mask.length > 40)) delete msg.mask;
  if ('hp' in msg) msg.hp = !!msg.hp && msg.hp !== '0';
  if ((msg.t === 'msg' || msg.t === 'friend_msg') && 'e' in msg) {   // end-to-end encrypted: opaque to the server
    if (typeof msg.e !== 'string' || !/^[A-Za-z0-9_-]{40,3000}$/.test(msg.e) || !Number.isSafeInteger(msg.n) || msg.n <= 0) return { ok: false, code: 'bad_cipher' };
    if (msg.t === 'friend_msg' && !(typeof msg.s === 'string' && /^[A-Za-z0-9_-]{16,32}$/.test(msg.s))) return { ok: false, code: 'bad_cipher' };
    delete msg.text; delete msg.sticker; if (msg.t === 'msg') delete msg.s;
    msg.id = typeof msg.id === 'string' ? msg.id.slice(0, 40) : undefined;
    return { ok: true, msg };
  }
  if ((msg.t === 'msg' || msg.t === 'friend_msg') && 'sticker' in msg) {   // a sticker message: a known id, no text
    if (!STICKERS.includes(msg.sticker)) return { ok: false, code: 'bad_sticker' };
    delete msg.text;
    msg.id = typeof msg.id === 'string' ? msg.id.slice(0, 40) : undefined;
    return { ok: true, msg };
  }
  if (msg.t === 'react') {
    if (!REACTIONS.includes(msg.emoji) || typeof msg.id !== 'string') return { ok: false, code: 'bad_reaction' };
    msg.id = msg.id.slice(0, 40);
    if (msg.off === true) msg.off = true; else delete msg.off;
    return { ok: true, msg };
  }
  if (msg.t === 'msg' || msg.t === 'friend_msg') {
    if (typeof msg.text !== 'string') return { ok: false, code: 'bad_text' };
    msg.text = msg.text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim();
    msg.text = msg.text.replace(/[\u202a-\u202e\u2066-\u2069]/g, '');   // direction overrides / isolates: they can make text read differently than it is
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
  if (msg.t === 'report') msg.transcript = Array.isArray(msg.transcript) ? msg.transcript.slice(-50).filter((x) => x && typeof x.text === 'string').map((x) => ({ mine: x.mine === true, text: x.text.slice(0, LIMITS.textMax), at: Number(x.at) || 0 })) : [];
  if (msg.t === 'settings' && 'idk' in msg && !(typeof msg.idk === 'string' && /^[A-Za-z0-9_-]{80,100}$/.test(msg.idk))) delete msg.idk;
  if (msg.t === 'settings' && 'gmute' in msg) msg.gmute = Array.isArray(msg.gmute) ? msg.gmute.filter((x) => typeof x === 'string' && /^[a-z0-9]{6,32}$/.test(x)).slice(0, 200) : [];
  if (msg.t === 'keys') msg.friends = Array.isArray(msg.friends) ? msg.friends.filter((x) => typeof x === 'string').slice(0, 100) : [];
  if (msg.t === 'typing') msg.on = !!msg.on;
  if (msg.t === 'settings' && 'online' in msg) msg.online = !!msg.online;
  if (msg.t === 'settings' && 'calls' in msg) msg.calls = !!msg.calls;
  if (msg.t.startsWith('call_') && typeof msg.to !== 'string') return { ok: false, code: 'bad_call' };
  if ('on' in msg && msg.t === 'call_allow') msg.on = msg.on === true;
  if (msg.t === 'call_answer') msg.accept = msg.accept === true;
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
  const name = room === 'latenight' ? 'Late Night' : room.charAt(0).toUpperCase() + room.slice(1);
  return shard > 1 ? `${name} #${shard}` : name;
}
