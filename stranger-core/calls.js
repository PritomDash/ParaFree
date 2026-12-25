// Stranger — friend voice calls: the shared rules (used unchanged by the Cloudflare FriendDO and the Oracle hub).
// Calls are peer-to-peer WebRTC audio (DTLS-SRTP); the server only relays signalling and never sees or records audio.
// Consent is the only gate: calls are OFF per friend until BOTH people turn on "Allow calls" for each other.
// Storage is a tiny key/value interface: get(k) → string|null, set(k, v|null) — per person (FriendDO kv / hub kv(owner)).

export const CALL = {
  ringMs: 30000,            // ringing stops after 30 s (missed)
  connectMs: 10000,         // no direct connection within 10 s → "try Wi-Fi" (public STUN only, no TURN)
  attemptsPerHour: 30,      // invisible bot guard: more ring attempts than this from one person per hour are ignored
  askEveryMs: 24 * 3600 * 1000,   // "📞 Can we call?" — one ask per friend per 24 h
  sdpMax: 12000,            // an SDP offer/answer (characters)
  iceMax: 1000,             // one ICE candidate (characters)
};
// public STUN servers only — never a TURN relay (no media ever passes through anyone's server)
export const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];

const J = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (_) { return d; } };

/** My call permission row for a friend: { mine: I allow them, theirs: they allow me } (theirs is what they told us). */
export function callPerm(get, friend) {
  const r = J(get('call:' + friend), {});
  return { mine: !!r.mine && get('callsOn') !== '0', theirs: !!r.theirs };
}
export function setMine(get, set, friend, on) {
  const r = J(get('call:' + friend), {});
  r.mine = !!on;
  set('call:' + friend, r.mine || r.theirs ? JSON.stringify(r) : null);
}
export function setTheirs(get, set, friend, on) {
  const r = J(get('call:' + friend), {});
  r.theirs = !!on;
  set('call:' + friend, r.mine || r.theirs ? JSON.stringify(r) : null);
}
/** Blocking / unfriending removes call permission both ways. */
export function dropPerm(set, friend) { set('call:' + friend, null); }
export const bothAllow = (get, friend) => { const p = callPerm(get, friend); return p.mine && p.theirs; };

/** "Quiet hours": { on, from, to } in the person's local hours + tz = their UTC offset in minutes (Date#getTimezoneOffset). */
export function cleanQuiet(q) {
  if (!q || typeof q !== 'object') return null;
  const h = (x) => (Number.isInteger(x) && x >= 0 && x <= 23 ? x : null);
  const from = h(q.from), to = h(q.to), tz = Number.isInteger(q.tz) && Math.abs(q.tz) <= 840 ? q.tz : 0;
  if (from === null || to === null) return null;
  return { on: q.on === true, from, to, tz };
}
export function inQuiet(get, now = Date.now()) {
  const q = cleanQuiet(J(get('quiet'), null));
  if (!q || !q.on || q.from === q.to) return false;
  const hour = new Date(now - q.tz * 60000).getUTCHours();
  return q.from < q.to ? hour >= q.from && hour < q.to : hour >= q.from || hour < q.to;   // e.g. 23 → 7 wraps midnight
}

/** The invisible bot guard: true = this ring attempt counts and is allowed. */
export function attemptOk(get, set, now = Date.now()) {
  const hour = Math.floor(now / 3600000), r = J(get('callAttempts'), { h: hour, n: 0 });
  if (r.h !== hour) { r.h = hour; r.n = 0; }
  r.n += 1;
  set('callAttempts', JSON.stringify(r));
  return r.n <= CALL.attemptsPerHour;
}
/** "Can we call?" — at most one per friend per 24 h. */
export function askOk(get, set, friend, now = Date.now()) {
  const at = Number(get('callAsk:' + friend) || 0);
  if (now - at < CALL.askEveryMs) return false;
  set('callAsk:' + friend, String(now));
  return true;
}

/** A call id from the client: short and plain. */
export const okCallId = (c) => typeof c === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(c);
/** WebRTC signalling payload: an SDP (offer/answer) or one ICE candidate — size-capped, strings only. */
export function cleanSignal(m) {
  const out = {};
  if (m.sdp && typeof m.sdp === 'object' && (m.sdp.type === 'offer' || m.sdp.type === 'answer') && typeof m.sdp.sdp === 'string' && m.sdp.sdp.length <= CALL.sdpMax) out.sdp = { type: m.sdp.type, sdp: m.sdp.sdp };
  if (m.ice && typeof m.ice === 'object' && typeof m.ice.candidate === 'string' && m.ice.candidate.length <= CALL.iceMax)
    out.ice = { candidate: m.ice.candidate, sdpMid: typeof m.ice.sdpMid === 'string' ? m.ice.sdpMid.slice(0, 40) : null, sdpMLineIndex: Number.isInteger(m.ice.sdpMLineIndex) ? m.ice.sdpMLineIndex : null };
  return out.sdp || out.ice ? out : null;
}
export const END_REASONS = ['hangup', 'declined', 'missed', 'busy', 'failed', 'off'];

/** Everything the "friends" frame tells a device about calls: per-friend permission, the master switch, quiet hours. */
export function callState(get, friends) {
  const perms = {};
  for (const f of friends) { const p = callPerm(get, f); if (p.mine || p.theirs) perms[f] = p; }
  return { calls: perms, callsOn: get('callsOn') !== '0', quiet: cleanQuiet(J(get('quiet'), null)) };
}
