// Stranger — "My anonymous link" (stranger.parafree.app/m/SilentTiger-4821): the shared rules (worker + hub).
// Someone opens the link, passes the same 18+ gate and human check as everyone, and WAITS live (a "knock"). The owner is
// told that someone is at the door (never who), and accepts or not. Accepting pairs the two like any random match: a
// normal end-to-end encrypted chat with Add friend, Report and Block. No message can be left, nothing is stored.
// The link is off until its owner turns it on; "off" and "no such Mask" get the same answer.
import { parseMaskId } from './masks.js';

export const KNOCK = {
  waitMs: 24 * 3600 * 1000,        // a request stays open until the owner accepts / declines or the visitor cancels (at most a day)
  graceMs: 60 * 1000,              // the visitor's page closed and they have no notifications: "missed" after this unless they come back
  doneMs: 24 * 3600 * 1000,        // an accepted request remembers its saved chat this long (the visitor's page coming back is sent there)
  maxWaiting: 10,                  // visitors waiting for one person at the same time
  againMs: 2 * 60 * 1000,          // the same visitor may knock on the same door again after this long
  declinedMs: 24 * 3600 * 1000,    // … or after this long when the owner said no
  pushedKeep: 30,                  // request ids remembered as already pushed to the owner (one push per request)
  perDevice10Min: 20,              // knock sockets one device may open in 10 minutes (reconnects included)
  perHour: 5,                      // new chat requests one visitor may send in an hour (any links; a reconnect isn't new)
};

export const okKnockId = (id) => typeof id === 'string' && /^[a-z0-9]{10,24}$/.test(id);

/** The link's last part → { name, num } or null. "#" can't be in a path, so the link writes the Mask ID with "-". */
export function parseLinkMask(s) {
  if (typeof s !== 'string' || s.length > 60) return null;
  return parseMaskId(s.replace(/-(\d{4})$/, '#$1'));
}

/**
 * May this visitor knock now? `book` = { [pub]: { id, until } } for one owner. Records the knock when allowed.
 * A reconnect (same knock id) is always fine. → 0 (yes) or how many ms to wait.
 */
export function knockGate(book, pub, id, now) {
  for (const k of Object.keys(book)) if (book[k].until <= now) delete book[k];
  const b = book[pub];
  if (b && (b.no || b.id !== id)) return b.until - now;
  if (!b) book[pub] = { id, until: now + KNOCK.againMs };
  return 0;
}
/** 5 new chat requests an hour per visitor. `log` = [{ kid, at }] (kept by the caller). A known kid (reconnect) is fine. → true = allowed */
export function knockHourOk(log, kid, now = Date.now()) {
  const keep = log.filter((x) => now - x.at < 3600000); log.length = 0; log.push(...keep);
  if (keep.some((x) => x.kid === kid)) return true;
  if (keep.length >= KNOCK.perHour) return false;
  log.push({ kid, at: now }); return true;
}
/** The owner said no: this visitor can't ask again for a day. */
export function knockDeclined(book, pub, now) { book[pub] = { id: '', until: now + KNOCK.declinedMs, no: true }; }

/**
 * The visitor's page closed while their request was open (Dec 2026: requests no longer vanish with the page).
 * With notifications on they are pinged when the owner accepts, so the request stays; without, it stays for
 * KNOCK.graceMs (a locked phone, an app switch) and then the owner sees it as missed — never an empty chat.
 * → { away, push, missAt } (missAt 0 = never by itself)
 */
export function visitorLeft(hasPush, now) { return { away: now, push: !!hasPush, missAt: hasPush ? 0 : now + KNOCK.graceMs }; }
/** what the owner's "Accept" does with a request whose visitor isn't on the page: 'saved' (a saved chat + a push) or 'gone' (missed) */
export const acceptAway = (p) => (p && p.away && p.push ? 'saved' : 'gone');
