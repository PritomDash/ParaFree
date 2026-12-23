// Stranger — rate limits and flood protection (pure; the backends keep the state per socket / device / IP).

/** Token bucket: `capacity` tokens, refilled at `perSec`. take() → true when allowed. */
export class Bucket {
  constructor(capacity, perSec, now = Date.now()) { this.cap = capacity; this.rate = perSec; this.tokens = capacity; this.at = now; }
  take(n = 1, now = Date.now()) {
    this.tokens = Math.min(this.cap, this.tokens + ((now - this.at) / 1000) * this.rate);
    this.at = now;
    if (this.tokens < n) return false;
    this.tokens -= n;
    return true;
  }
  toJSON() { return { cap: this.cap, rate: this.rate, tokens: this.tokens, at: this.at }; }
  static from(o, now = Date.now()) { const b = new Bucket(o.cap, o.rate, now); b.tokens = o.tokens; b.at = o.at; return b; }
}

export const NEW_DEVICE_MS = 10 * 60 * 1000;   // a device seen for the first time in the last 10 minutes is "new"
export const NEW_DEVICE_WAIT_MS = 10 * 1000;   // …and must wait 10 s after first connecting before its first message
export const FLOOD_MUTE_MS = 30 * 1000;

/** Message limits for a socket: new devices get a smaller bucket. */
export function messageBucket(isNew, now = Date.now()) {
  return isNew ? new Bucket(3, 0.5, now) : new Bucket(6, 1, now);
}

/**
 * Decide whether a socket may send a message now.
 * state: { bucket, mutedUntil, firstSeen } (mutated). → null (ok) or 'slow_down' | 'muted' | 'new_device'
 */
export function allowMessage(state, now = Date.now()) {
  if (state.mutedUntil && now < state.mutedUntil) return 'muted';
  if (state.firstSeen != null && now - state.firstSeen < NEW_DEVICE_WAIT_MS) return 'new_device';
  if (!state.bucket.take(1, now)) {
    state.strikes = (state.strikes || 0) + 1;
    if (state.strikes >= 3) { state.mutedUntil = now + FLOOD_MUTE_MS; state.strikes = 0; return 'muted'; }   // flooding
    return 'slow_down';
  }
  return null;
}

/** Fixed-window counter keyed by a string (per IP / per device connects). */
export class Window {
  constructor(max, ms) { this.max = max; this.ms = ms; this.map = new Map(); }
  hit(key, now = Date.now()) {
    let e = this.map.get(key);
    if (!e || now - e.start >= this.ms) { e = { start: now, n: 0 }; this.map.set(key, e); }
    e.n++;
    if (this.map.size > 5000) for (const [k, v] of this.map) { if (now - v.start >= this.ms) this.map.delete(k); if (this.map.size <= 4000) break; }
    return e.n <= this.max;
  }
}
