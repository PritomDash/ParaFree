// Stranger — "Leave a message" on someone's anonymous link (/m/<code>): the shared rules (worker FriendDO + Oracle hub).
// A visitor who can't chat right now (the owner is offline, busy or doesn't answer in 2 minutes) leaves one anonymous text
// message. It waits in the owner's 💌 Messages for 30 days. The sender is never shown; their friend key is kept only so the
// owner can tap "Reply" (a chat request back to them) and so Block works. Text only, same filters as chat.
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
};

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
