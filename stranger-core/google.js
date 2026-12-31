// "Continue with Google" — OPTIONAL, only to keep one Guess Me link across browsers, the installed app and a new phone.
// The page gets a Google ID token (Google Identity Services, the public client id); the server checks it here and keeps
// only an HMAC of Google's account number ("sub") → the device id of the account. No email, no name, no picture is
// stored. No client secret is needed (ID tokens are checked against Google's public keys). Shared by the worker and the hub.
// Off until GOOGLE_CLIENT_ID is set (the worker's /config then tells the pages).

export const GOOGLE = {
  iss: ['accounts.google.com', 'https://accounts.google.com'],
  certs: 'https://www.googleapis.com/oauth2/v3/certs',
  keysMs: 6 * 3600 * 1000,   // Google's keys, cached (they rotate every few days)
  skewS: 300,                // clock skew allowed on exp / iat
};

const b64url = (s) => {
  const t = String(s).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '==='.slice((t.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const jsonOf = (s) => JSON.parse(new TextDecoder().decode(b64url(s)));

/** the claims of a verified token that we accept: our client id, Google as issuer, not expired, a sub */
export function claimsOk(p, aud, nowS) {
  if (!p || typeof p !== 'object' || !aud) return false;
  if (!GOOGLE.iss.includes(p.iss)) return false;
  if (Array.isArray(p.aud) ? !p.aud.includes(aud) : p.aud !== aud) return false;
  if (typeof p.exp !== 'number' || p.exp + GOOGLE.skewS < nowS) return false;
  if (typeof p.iat === 'number' && p.iat - GOOGLE.skewS > nowS) return false;
  return typeof p.sub === 'string' && /^[0-9A-Za-z_-]{1,255}$/.test(p.sub);
}

/** check a Google ID token (RS256) → its sub, or null. getKeys() → Google's JWKS { keys: [...] } (cached by the caller) */
export async function verifyIdToken(token, aud, getKeys, nowS = Math.floor(Date.now() / 1000)) {
  try {
    if (typeof token !== 'string' || token.length > 4096) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const head = jsonOf(parts[0]), body = jsonOf(parts[1]);
    if (head.alg !== 'RS256' || typeof head.kid !== 'string') return null;
    const jwks = await getKeys();
    const jwk = jwks && Array.isArray(jwks.keys) ? jwks.keys.find((k) => k.kid === head.kid && k.kty === 'RSA') : null;
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
    return ok && claimsOk(body, aud, nowS) ? body.sub : null;
  } catch (_) { return null; }
}

/** a cached fetch of Google's public keys (one per isolate / process) */
export function googleKeys(fetchFn = fetch) {
  let memo = null, at = 0;
  return async () => {
    if (memo && Date.now() - at < GOOGLE.keysMs) return memo;
    const r = await fetchFn(GOOGLE.certs);
    if (!r.ok) return memo;
    memo = await r.json(); at = Date.now();
    return memo;
  };
}

/** what a Google sign-in does, given who is signed in here and who the Google account points to:
 *  'save'   — no account on record for this Google: this one is saved under it
 *  'same'   — already this one
 *  'switch' — this browser takes the Google account (nothing worth keeping here)
 *  'choose' — BOTH accounts have a link in use: the person picks which to keep (the other's messages move into it) */
export function googleAction(mapped, here, info) {
  if (!mapped) return 'save';
  if (mapped === here) return 'same';
  const used = (a) => !!(a && a.link && (Number(a.amsg) || 0) + (Number(a.lco) || 0) > 0);
  return used(info) ? 'choose' : 'switch';
}
