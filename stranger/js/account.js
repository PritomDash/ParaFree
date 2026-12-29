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
export const MOVE = { ttlMs: 10 * 60 * 1000, len: 8, abc: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' };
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
