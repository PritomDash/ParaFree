// (the app's copy stranger/js/account.js must stay byte-identical — tests/stranger-identity.test.js checks it)
// ONE identity per device across our sites (guessme.parafree.app, twostrangerbd.parafree.app, parafree.app) — shared by the
// worker, the hub and the app. The device id lives in a Secure HttpOnly cookie on .parafree.app (api/stranger-config.js
// ?id=1) and is the source of truth; each site's localStorage only caches it.

/** which of two accounts on one device is worth keeping when a site holds an older, separate id: the one whose Guess Me
 *  link is in use (messages / link chats), then friends, a chosen name. Nothing is deleted either way. */
export function accountScore(a) {
  if (!a) return 0;
  if (a.merged) return -1;   // already merged into another account: never kept again (no cycles)
  const used = (Number(a.amsg) || 0) + (Number(a.lco) || 0);
  return (a.link && used ? 100000 : 0) + used * 100 + (Number(a.friends) || 0) * 20 + (a.link ? 50 : 0) + (a.named ? 30 : 0);
}
/** a tie keeps the shared (cookie) account */
export const keepLocal = (local, shared) => accountScore(local) > accountScore(shared);

// "Move my account" to another app on the same phone (iPhone Home Screen apps have their own storage) / another device:
// a one-time code, 10 minutes, then gone. No confusable letters (0/O, 1/I/L).
export const MOVE = { ttlMs: 10 * 60 * 1000, len: 8, abc: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  // the move carries everything, end to end: the old app encrypts the bundle with a key derived from the code (PBKDF2);
  // the server keeps only the encrypted chunks under a lookup id ALSO derived from the code (never the code itself)
  chunk: 384 * 1024, chunksMax: 64, iter: 250000, salt: 'parafree-move-v1' };
export const okLookup = (s) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
export const okClaim = (s) => typeof s === 'string' && /^[0-9a-f]{32}$/.test(s);
export const okChunk = (s) => typeof s === 'string' && s.length > 0 && s.length <= MOVE.chunk && /^[A-Za-z0-9_-]+$/.test(s);
export function newMoveCode(rand = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const b = rand(MOVE.len); let s = '';
  for (let i = 0; i < MOVE.len; i++) s += MOVE.abc[b[i] % MOVE.abc.length];
  return s;
}
export const cleanMoveCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
export const okMoveCode = (s) => typeof s === 'string' && s.length === MOVE.len && [...s].every((c) => MOVE.abc.includes(c));

/** what a site does on load: local = this site's cached id, shared = the cookie's id.
 *  → { use, merge, store }: use this id now; merge = ask the server which account to keep; store = write it to the cookie */
export function reconcile(local, shared, ok = (d) => typeof d === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(d)) {
  const L = ok(local) ? local : null, S = ok(shared) ? shared : null;
  if (S && !L) return { use: S, merge: false, store: false };
  if (L && !S) return { use: L, merge: false, store: true };
  if (L && S && L !== S) return { use: S, merge: true, store: false };
  return { use: L || S || null, merge: false, store: false };
}

// ✏️ Private nicknames: a name I give someone I chat with, seen only by me (never sent to them, never changes their anonymous name).
// Keys: 'lc:<link chat id>' (Guess Me chats) or 'p:<their public id>' (Stranger 1-to-1 + friend chats, the same person in both).
// Each entry is { n, at }; n '' = removed. The newest edit wins when the same account's apps merge their copies.
export const NICK = { max: 30, keys: 500 };
export const okNickKey = (k) => typeof k === 'string' && /^(lc:[a-z0-9]{24}|p:[A-Za-z0-9_-]{8,128})$/.test(k);
/** tidy a typed nickname: no control / invisible / direction characters, single spaces; null when longer than NICK.max characters */
export function cleanNickname(s) {
  const t = String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  return [...t].length > NICK.max ? null : t;
}
export function mergeNicks(a, b) {
  const out = {};
  for (const src of [a, b]) for (const [k, v] of Object.entries(src || {})) {
    if (!okNickKey(k) || !v || typeof v.at !== 'number' || typeof v.n !== 'string') continue;
    const n = cleanNickname(v.n); if (n === null) continue;
    if (!out[k] || v.at > out[k].at) out[k] = { n, at: v.at };
  }
  return out;
}

// 🔔 Asking for notifications (Guess Me): a sheet or a pop-up asks at most once a day — never more. The dashboard banner
// that shows the real number of missed live-chat requests is not a pop-up: it stays until notifications are on.
export const NAG = { dayMs: 24 * 3600 * 1000, missedDays: 7 };
export const nagOk = (lastAt, now = Date.now()) => !(Number(lastAt) > 0) || now - Number(lastAt) >= NAG.dayMs || Number(lastAt) > now;
/** the real number of live-chat requests missed in the last week (from the owner's own "missed" notices) */
export const missedCount = (notices, now = Date.now()) => (Array.isArray(notices) ? notices : []).filter((n) => n && n.kind === 'knock_missed' && typeof n.at === 'number' && now - n.at < NAG.missedDays * NAG.dayMs).length;
