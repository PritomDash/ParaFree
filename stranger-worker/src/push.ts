// Web push WITHOUT a payload: the push service only gets "something happened", so the notification the service worker
// shows can only ever say "New message" — never who wrote or what. Signed with VAPID (ES256 JWT, WebCrypto).
const b64u = (buf: ArrayBuffer | Uint8Array) => {
  const s = btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : new Uint8Array(buf))));
  return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const enc = new TextEncoder();
let keyP: Promise<CryptoKey> | null = null, keyFor = '';

async function vapidKey(jwk: string) {
  if (!keyP || keyFor !== jwk) { keyFor = jwk; keyP = crypto.subtle.importKey('jwk', JSON.parse(jwk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']); }
  return keyP;
}

export async function vapidAuth(endpoint: string, privateJwk: string, publicKey: string, subject: string) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await vapidKey(privateJwk), enc.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${publicKey}`;
}

/** → 'sent' | 'gone' (subscription expired: forget it) | 'failed' | 'off' (push not configured) */
export async function pushEmpty(sub: { endpoint: string }, env: { VAPID_PRIVATE_JWK?: string; VAPID_PUBLIC_KEY?: string; VAPID_SUBJECT?: string }) {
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
