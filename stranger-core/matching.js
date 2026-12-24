// Stranger — matching rules (pure). Interest match first; after LIMITS.randomAfterMs anyone in the same pool.
// Never the same device, never someone either side blocked. The stranger you just met is avoided while anyone else
// is there; after LIMITS.repeatAfterMs of waiting with no one else, you can meet them again (never a blocked person).
import { LIMITS } from './protocol.js';

/**
 * @typedef {{ id: string, key: string, interests: string[], since: number, blocked: string[], last?: string }} Waiting
 * id = connection id, key = the person's public key (HMAC of the device id), blocked = public keys they blocked,
 * last = the public key of their previous stranger.
 */

function compatible(a, b, repeatOk = false) {
  if (a.id === b.id || a.key === b.key) return false;
  if (a.blocked.includes(b.key) || b.blocked.includes(a.key)) return false;
  if (!repeatOk && (a.last === b.key || b.last === a.key)) return false;
  return true;
}
const common = (a, b) => a.interests.filter((t) => b.interests.includes(t));

/**
 * Best partner for `me` in `pool` (other waiting people), or null.
 * With shared interests: the one sharing the most (then the longest waiting). Without: only once one of the two has
 * waited randomAfterMs (or neither has interests), the longest waiting compatible person.
 * @param {Waiting} me @param {Waiting[]} pool @param {number} now
 * @returns {{ partner: Waiting, common: string[] } | null}
 */
export function pickPartner(me, pool, now = Date.now()) {
  const fresh = pickFresh(me, pool, now);
  if (fresh) return fresh;
  // only people we just met are there: after repeatAfterMs of waiting (either side), meet them again
  let any = null;
  for (const p of pool) {
    if (me.last !== p.key && p.last !== me.key) continue;   // this pass is only for the person we just met
    if (!compatible(me, p, true)) continue;
    if (now - me.since < LIMITS.repeatAfterMs && now - p.since < LIMITS.repeatAfterMs) continue;
    if (!any || p.since < any.since) any = p;
  }
  return any ? { partner: any, common: common(me, any) } : null;
}
function pickFresh(me, pool, now) {
  let best = null, bestScore = 0;
  for (const p of pool) {
    if (!compatible(me, p)) continue;
    const c = common(me, p);
    if (c.length > bestScore || (c.length === bestScore && c.length > 0 && best && p.since < best.since)) { best = p; bestScore = c.length; }
  }
  if (best && bestScore > 0) return { partner: best, common: common(me, best) };
  const open = (w) => !w.interests.length || now - w.since >= LIMITS.randomAfterMs;
  let any = null;
  for (const p of pool) {
    if (!compatible(me, p)) continue;
    if (!(open(me) && open(p))) continue;
    if (!any || p.since < any.since) any = p;
  }
  return any ? { partner: any, common: [] } : null;
}

/** All pairs that can be made right now (the alarm's sweep): oldest first. */
export function sweep(pool, now = Date.now()) {
  const left = [...pool].sort((a, b) => a.since - b.since), pairs = [];
  while (left.length > 1) {
    const me = left.shift();
    const hit = pickPartner(me, left, now);
    if (hit) { pairs.push([me, hit.partner, hit.common]); left.splice(left.indexOf(hit.partner), 1); }
  }
  return pairs;
}

/** Which matchmaker shard a search goes to: region + interest bucket (buckets = 1 keeps one pool per region). */
export function matchShard(region, interests, buckets = 1) {
  if (buckets <= 1 || !interests.length) return `${region}:0`;
  let h = 0;
  for (const ch of [...interests].sort()[0]) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return `${region}:${h % buckets}`;
}
