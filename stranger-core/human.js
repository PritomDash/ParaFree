// Stranger — "no bots" (Part E): the human ticket and the automation signals, shared by the worker and the hub.
// Blocks automated clients only. Real people who paste text (even AI-written) or type fast are never punished:
// pasting and typing speed are NOT signals.
//
// Flow: the app runs Cloudflare Turnstile once (Start / Find a stranger / joining a public group) → POST /api/human →
// the server verifies the token with Cloudflare, then issues a short-lived signed ticket bound to this device
// (HMAC, 12 h). Every WebSocket must carry a valid ticket (when TURNSTILE_ENABLED); after expiry the app re-checks
// silently. Scripts that skip the website and talk to the server directly have no ticket → 403.

export const HUMAN = {
  outageTicketMs: 10 * 60 * 1000, // Cloudflare's verify service unreachable: a 10-minute ticket (never block real people for their outage)
  ticketMs: 12 * 3600 * 1000,      // a normal ticket
  flaggedTicketMs: 10 * 60 * 1000, // a device flagged by bot reports: a fresh challenge every 10 minutes
  matchesPer10Min: 20,             // more matches than this from one device in 10 minutes → refused
  rhythmCount: 10,                 // 10+ messages …
  rhythmJitterMs: 80,              // … whose gaps are all within 80 ms of each other = a machine (network jitter included)
  rhythmMinGapMs: 300,             // (only for gaps ≥ 0.3 s: two quick taps are not a rhythm)
  botReports: 3,                   // bot reports from different devices within 24 h → hard challenge; again → 24 h block
};
export const TURNSTILE_TEST = { site: '1x00000000000000000000AA', secret: '1x0000000000000000000000000000000AA' };

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(text))).slice(0, 32);
}
function sameString(a, b) {   // constant-time for equal lengths
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** → "exp.sig" — bound to the device; the secret is the server's HMAC secret (never sent anywhere). */
export async function issueTicket(secret, device, now = Date.now(), ttl = HUMAN.ticketMs) {
  const exp = now + ttl;
  return exp + '.' + (await hmac(secret, 'human|' + device + '|' + exp));
}
export async function verifyTicket(secret, device, ticket, now = Date.now()) {
  if (typeof ticket !== 'string' || ticket.length > 80) return false;
  const [expS, sig] = ticket.split('.');
  const exp = Number(expS);
  if (!Number.isFinite(exp) || exp < now || exp > now + HUMAN.ticketMs + 60000 || !sig) return false;
  return sameString(sig, await hmac(secret, 'human|' + device + '|' + exp));
}

/** Automation hints the app reports with its Turnstile token: navigator.webdriver, headless browser hints, no real
 *  interaction (no tap / key / focus) at all. → a reason string or null. Pasting is never one of them. */
export function automationReason(sig) {
  if (!sig || typeof sig !== 'object') return null;
  if (sig.wd === true) return 'webdriver';
  if (sig.hl === true) return 'headless';
  if (sig.it === false) return 'no_interaction';
  return null;
}

/** Messages sent at identical intervals (a script on a timer): true when the last `rhythmCount` gaps barely vary. */
export function machineRhythm(times) {
  const n = HUMAN.rhythmCount;
  if (!Array.isArray(times) || times.length < n + 1) return false;
  const last = times.slice(-(n + 1)), gaps = [];
  for (let i = 1; i < last.length; i++) gaps.push(last[i] - last[i - 1]);
  if (gaps.some((g) => g < HUMAN.rhythmMinGapMs)) return false;
  return Math.max(...gaps) - Math.min(...gaps) <= HUMAN.rhythmJitterMs;
}
/** keep the last few send times for machineRhythm */
export function noteSend(times, now = Date.now()) { times.push(now); while (times.length > HUMAN.rhythmCount + 1) times.shift(); return times; }

/** Cloudflare Turnstile server-side verification → true | false, or null when Cloudflare's verify service can't be
 *  reached (then the server gives a short ticket rather than locking real people out). */
export async function verifyTurnstile(secret, token, ip) {
  if (!secret || typeof token !== 'string' || !token || token.length > 2048) return false;
  try {
    const body = new FormData();
    body.append('secret', secret); body.append('response', token);
    if (ip) body.append('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    if (r.status >= 500) return null;
    const j = await r.json();
    return j && j.success === true;
  } catch (_) { return null; }
}
