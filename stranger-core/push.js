// Web push WITHOUT a payload: the push service only gets "something happened", so the notification the service worker
// shows can only ever say "New message" — never who wrote or what. Signed with VAPID (ES256 JWT, WebCrypto).
const b64u = (buf) => {
  const s = btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : new Uint8Array(buf))));
  return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const enc = new TextEncoder();
let keyP = null, keyFor = "";

async function vapidKey(jwk) {
  if (!keyP || keyFor !== jwk) { keyFor = jwk; keyP = crypto.subtle.importKey('jwk', JSON.parse(jwk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']); }
  return keyP;
}

export async function vapidAuth(endpoint, privateJwk, publicKey, subject) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await vapidKey(privateJwk), enc.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${publicKey}`;
}

/** → 'sent' | 'gone' (subscription expired: forget it) | 'failed' | 'off' (push not configured) */
export async function pushEmpty(sub, env) {
  if (!env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC_KEY || !sub || !/^https:\/\//.test(sub.endpoint)) return 'off';
  try {
    const res = await fetch(sub.endpoint, { method: 'POST', headers: {
      TTL: '86400', Urgency: 'normal', 'Content-Length': '0',
      Authorization: await vapidAuth(sub.endpoint, env.VAPID_PRIVATE_JWK, env.VAPID_PUBLIC_KEY, env.VAPID_SUBJECT || 'mailto:hello@parafree.app'),
    } });
    if (res.status === 404 || res.status === 410) return 'gone';
    return res.ok ? 'sent' : 'failed';
  } catch (_) { return 'failed'; }
}

// ── An encrypted push that says only WHAT kind of thing happened (e.g. { k: 'call' } → "Incoming call"), never who.
// RFC 8291 (aes128gcm) with WebCrypto: the push service sees ciphertext only. Needs the subscription's p256dh + auth keys;
// without them it falls back to the empty push.
const ub64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const cat = (...a) => { const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of a) { out.set(x, o); o += x.length; } return out; };
async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}
/** → the aes128gcm body for one record (exported for tests). */
export async function encryptPayload(p256dh, auth, plaintext, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const uaPublic = ub64(p256dh), authSecret = ub64(auth);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(authSecret, ecdh, cat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(enc.encode(plaintext), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);   // record size 4096
  return cat(salt, rs, new Uint8Array([asPublic.length]), asPublic, ct);
}
/** A push that can say who: { k: kind, n: Mask name, f: friend address, c: call id } — encrypted (RFC 8291), so only the
 *  person's own browser can read it. Never message text (friend chats are end-to-end encrypted anyway).
 *  → 'sent' | 'gone' | 'failed' | 'off'. Without the subscription's keys it falls back to the empty push. */
export async function pushData(sub, env, data, ttl = 3600, urgency = 'normal') {
  if (!sub || !sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') return pushEmpty(sub, env);
  if (!env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC_KEY || !/^https:\/\//.test(sub.endpoint)) return 'off';
  try {
    const clean = {}; for (const k of ['k', 'n', 'f', 'c']) if (typeof data[k] === 'string') clean[k] = data[k].slice(0, 60);
    const body = await encryptPayload(sub.keys.p256dh, sub.keys.auth, JSON.stringify(clean));
    const res = await fetch(sub.endpoint, { method: 'POST', body, headers: {
      TTL: String(ttl), Urgency: urgency, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
      Authorization: await vapidAuth(sub.endpoint, env.VAPID_PRIVATE_JWK, env.VAPID_PUBLIC_KEY, env.VAPID_SUBJECT || 'mailto:hello@parafree.app'),
    } });
    if (res.status === 404 || res.status === 410) return 'gone';
    return res.ok ? 'sent' : 'failed';
  } catch (_) { return 'failed'; }
}
/** → 'sent' | 'gone' | 'failed' | 'off' — like pushEmpty, but the notification can say e.g. "Incoming call". */
export async function pushKind(sub, env, kind, ttl = 60) {
  if (!sub || !sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') return pushEmpty(sub, env);
  if (!env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC_KEY || !/^https:\/\//.test(sub.endpoint)) return 'off';
  try {
    const body = await encryptPayload(sub.keys.p256dh, sub.keys.auth, JSON.stringify({ k: kind }));
    const res = await fetch(sub.endpoint, { method: 'POST', body, headers: {
      TTL: String(ttl), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
      Authorization: await vapidAuth(sub.endpoint, env.VAPID_PRIVATE_JWK, env.VAPID_PUBLIC_KEY, env.VAPID_SUBJECT || 'mailto:hello@parafree.app'),
    } });
    if (res.status === 404 || res.status === 410) return 'gone';
    return res.ok ? 'sent' : 'failed';
  } catch (_) { return 'failed'; }
}
/** The subscription we keep: the endpoint, plus the two public encryption keys when the browser gave them. */
export function cleanSub(sub) {
  if (!sub || typeof sub.endpoint !== 'string') return null;
  const k = sub.keys, b = (x, n) => typeof x === 'string' && /^[A-Za-z0-9_-]+=*$/.test(x) && x.length <= n;
  return k && b(k.p256dh, 120) && b(k.auth, 40) ? { endpoint: sub.endpoint, keys: { p256dh: k.p256dh, auth: k.auth } } : { endpoint: sub.endpoint };
}
