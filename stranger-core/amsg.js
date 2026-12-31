// Stranger — "Leave a message" on someone's anonymous link (/m/<code>): the shared rules (worker FriendDO + Oracle hub).
// A visitor who can't chat right now (the owner is offline, busy or doesn't answer in 2 minutes) leaves one anonymous text
// message. It waits in the owner's 💌 Messages for 30 days. The sender is never shown; their friend key is kept only so the
// owner can tap "Reply" (a chat request back to them) and so Block works.
// Since Jan 2027 a message is END-TO-END ENCRYPTED: the sender's browser seals it to the owner's account key(s)
// (stranger/js/e2e.js amsgSeal) and the server stores only that ciphertext. The filters run on the devices (the
// sender is warned before sending; the owner's app hides flagged words). checkAmsg still filters the old app's
// plain-text messages, which the owner's app then encrypts and replaces ('seal').
import { checkMessage } from './filters.js';
import { selfHarm } from './confess.js';

export const AMSG = {
  maxLen: 300,
  keepMs: 30 * 86400000,           // messages are deleted after 30 days
  perLinkDay: 3,                   // one visitor → one link: 3 messages a day
  perHour: 10,                     // one visitor → all links: 10 messages an hour
  inboxMax: 500,                   // the owner's inbox keeps the newest 500
  askTimeoutMs: 2 * 60 * 1000,     // "Ask to chat" not answered in 2 minutes → "Leave a message"
  themes: 8,                       // the poster colour themes (picked at random per message)
  keysMax: 5,                      // an account's inbox public keys (the account key + one per app/device without it)
  eMax: 8000,                      // one sealed message (300 characters + one wrapped key per inbox key)
};

/** a raw P-256 public key (65 bytes, base64url) */
export const okPub = (p) => typeof p === 'string' && /^[A-Za-z0-9_-]{80,100}$/.test(p);
/** a key's short id: part of the public key itself (the X coordinate), so anyone can check it */
export const keyId = (pub) => String(pub).slice(1, 17);
/** add a public key to an account's inbox keys → the new list (newest last; at most keysMax; one entry per key) */
export function addInboxKey(list, pub, now = Date.now()) {
  const l = (Array.isArray(list) ? list : []).filter((k) => k && okPub(k.pub) && k.pub !== pub);
  l.push({ pub, kid: keyId(pub), at: now });
  return l.slice(-AMSG.keysMax);
}
/** a sealed message as the sender's browser made it: { v: 1, epk, ct, w: { kid: wrapped key } } (JSON) → true if well formed */
export function okSealed(e) {
  if (typeof e !== 'string' || e.length < 40 || e.length > AMSG.eMax) return false;
  let o; try { o = JSON.parse(e); } catch (_) { return false; }
  if (!o || o.v !== 1 || !okPub(o.epk) || typeof o.ct !== 'string' || !/^[A-Za-z0-9_-]{40,1800}$/.test(o.ct) || !o.w || typeof o.w !== 'object') return false;
  const w = Object.entries(o.w);
  return w.length >= 1 && w.length <= AMSG.keysMax && w.every(([k, v]) => /^[A-Za-z0-9_-]{16}$/.test(k) && typeof v === 'string' && /^[A-Za-z0-9_-]{40,120}$/.test(v));
}
/** a report's text, as the owner's device sent it (the only time the server sees a message) */
export const reportText = (t) => String(t == null ? '' : t).normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, AMSG.maxLen);

export const okMsgId = (id) => typeof id === 'string' && /^[a-z0-9]{8,24}$/.test(id);

/** → { ok: true, text, selfharm } or { ok: false, error } — the same contact / abuse filters as random chats */
export function checkAmsg(text, extraTerms) {
  const t = String(text == null ? '' : text).normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!t) return { ok: false, error: 'empty' };
  if ([...t].length > AMSG.maxLen) return { ok: false, error: 'too_long' };
  const why = checkMessage(t, { extraTerms });
  if (why) return { ok: false, error: why };
  return { ok: true, text: t, selfharm: selfHarm(t) };
}

/**
 * Rate limits for one sender. `log` = [{ to, at }] (the sender's recent messages, any link). Records when allowed.
 * → null (ok) or 'limit_link' | 'limit_hour'
 */
export function amsgGate(log, to, now = Date.now()) {
  const day = log.filter((x) => now - x.at < 86400000);
  log.length = 0; log.push(...day);
  if (day.filter((x) => x.to === to).length >= AMSG.perLinkDay) return 'limit_link';
  if (day.filter((x) => now - x.at < 3600000).length >= AMSG.perHour) return 'limit_hour';
  log.push({ to, at: now });
  return null;
}
