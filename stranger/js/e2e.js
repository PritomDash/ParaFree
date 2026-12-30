// Stranger — end-to-end encryption for 1-to-1 chats (random + friend chats). Browser WebCrypto only — no custom crypto.
// Group chats are NOT end-to-end encrypted (they are filtered on the server).
//
// Random chats: a fresh ECDH P-256 key pair per match per side (public keys travel through the matchmaker);
//   HKDF-SHA256 → one AES-256-GCM key per direction. Every message: a random 96-bit IV and a strictly increasing
//   counter bound into the additional data — a replayed or reordered message fails to open. Keys live only in memory
//   and are dropped when the chat ends.
// Friend chats: each device has a long-term ECDH identity key (kept in IndexedDB; since Dec 2026 made exportable so
//   "Move my account" / a password backup can carry it — only ever inside a bundle encrypted on the phone); the
//   public key is published through the friend server. Every message gets its own key: HKDF over the friends' shared
//   secret with a fresh random salt (sent with the message), plus the same counter rule. A 12-digit safety code lets
//   two friends check that nobody is in the middle.
// The server only ever relays { e: ciphertext, n: counter, s: salt } plus routing metadata.

const subtle = () => (globalThis.crypto && globalThis.crypto.subtle) || null;
export const supported = () => !!(subtle() && globalThis.crypto.getRandomValues && typeof TextEncoder !== 'undefined');
const enc = new TextEncoder(), dec = new TextDecoder();
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
export const b64 = (buf) => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const unb64 = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), (c) => c.charCodeAt(0));
const okPub = (p) => typeof p === 'string' && /^[A-Za-z0-9_-]{80,100}$/.test(p);   // a raw P-256 public key (65 bytes) in base64url

async function hkdfKey(secretBits, salt, info) {
  const base = await subtle().importKey('raw', secretBits, 'HKDF', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode(info) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function shared(privateKey, peerPub) {
  const pk = await subtle().importKey('raw', unb64(peerPub), ECDH, false, []);
  return new Uint8Array(await subtle().deriveBits({ name: 'ECDH', public: pk }, privateKey, 256));
}
/** a counter that only grows, also across reloads (time-based) */
let lastN = 0;
export function nextCounter() { const n = Math.max(Date.now() * 1000, lastN + 1); lastN = n; return n; }
async function seal(key, aad, obj) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, key, enc.encode(JSON.stringify(obj))));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return b64(out);
}
async function open(key, aad, e) {
  const raw = unb64(e);
  if (raw.length < 12 + 16) throw new Error('short');
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12), additionalData: enc.encode(aad) }, key, raw.slice(12));
  return JSON.parse(dec.decode(pt));
}

// ── random chats ──
const live = new Set();   // open random-chat sessions (for "keys are gone after the chat ends" checks: a count only)
export const liveSessions = () => live.size;
/** A fresh key pair for one search/match. → { pub, finish(peerPub, chatId) → session } */
export async function randomKeys() {
  const kp = await subtle().generateKey(ECDH, false, ['deriveBits']);
  const pub = b64(await subtle().exportKey('raw', kp.publicKey));
  return {
    pub,
    async finish(peerPub, chat) {
      if (!okPub(peerPub) || peerPub === pub) throw new Error('bad_peer_key');
      const secret = await shared(kp.privateKey, peerPub);
      const salt = enc.encode('stranger-random|' + chat);
      const out = await hkdfKey(secret, salt, 'v1|' + pub + '>' + peerPub);   // my direction: me → them
      const inn = await hkdfKey(secret, salt, 'v1|' + peerPub + '>' + pub);   // theirs: them → me (their "out")
      secret.fill(0);
      return session(out, inn, 'r|' + chat);
    },
  };
}
function session(out, inn, label) {
  let keys = { out, inn }, lastIn = 0;
  const s = {
    async encrypt(obj) { if (!keys) throw new Error('ended'); const n = nextCounter(); return { e: await seal(keys.out, label + '|' + n, obj), n }; },
    /** → the message object, or null when it fails to open / is replayed / is out of order */
    async decrypt(e, n) {
      if (!keys || !Number.isSafeInteger(n) || n <= lastIn) return null;
      try { const m = await open(keys.inn, label + '|' + n, e); lastIn = n; return m; } catch (_) { return null; }
    },
    end() { keys = null; live.delete(s); },
    get ended() { return !keys; },
  };
  live.add(s);
  return s;
}

// ── friend chats: the device identity key (IndexedDB; the private key can't be exported) ──
const DB = 'stranger_keys', STORE = 'k';
function idb() {
  return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
const idbGet = async (k) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction(STORE).objectStore(STORE).get(k); t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error); }); };
const idbPut = async (k, v) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction(STORE, 'readwrite').objectStore(STORE).put(v, k); t.onsuccess = () => res(); t.onerror = () => rej(t.error); }); };
let identityP = null;
/** → { pub, privateKey } — made once per device; the private key never leaves WebCrypto */
export function identity() {
  if (!identityP) identityP = (async () => {
    let id = await idbGet('identity').catch(() => null);
    if (!id || !id.privateKey || !okPub(id.pub)) {
      const kp = await subtle().generateKey(ECDH, true, ['deriveBits']);
      id = { privateKey: kp.privateKey, pub: b64(await subtle().exportKey('raw', kp.publicKey)) };
      await idbPut('identity', id);
    }
    return id;
  })().catch((e) => { identityP = null; throw e; });
  return identityP;
}
const friendBase = new Map();   // friend pub → shared secret bits (memory only)
async function friendSecret(theirPub) {
  if (!okPub(theirPub)) throw new Error('bad_key');
  if (!friendBase.has(theirPub)) { const me = await identity(); friendBase.set(theirPub, await shared(me.privateKey, theirPub)); }
  return friendBase.get(theirPub);
}
/** encrypt one friend message → { e, n, s } (a fresh key for this message: HKDF with a random salt) */
export async function friendEncrypt(theirPub, obj) {
  const me = await identity(), secret = await friendSecret(theirPub);
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16)), n = nextCounter();
  const key = await hkdfKey(secret, salt, 'f1|' + me.pub + '>' + theirPub);
  return { e: await seal(key, 'f|' + n, obj), n, s: b64(salt) };
}
/** → the message, or null (fails to open, replayed or out of order: n must grow per friend — lastSeen is kept by the caller) */
export async function friendDecrypt(theirPub, m, lastSeen = 0, mine = false) {   // mine: my own message echoed to my other tabs
  if (!Number.isSafeInteger(m.n) || m.n <= lastSeen || typeof m.s !== 'string') return null;
  try {
    const me = await identity(), secret = await friendSecret(theirPub);
    const key = await hkdfKey(secret, unb64(m.s), 'f1|' + (mine ? me.pub + '>' + theirPub : theirPub + '>' + me.pub));
    return await open(key, 'f|' + m.n, m.e);
  } catch (_) { return null; }
}
// ── saved anonymous-link chats: one key pair per conversation, kept on this device (IndexedDB; the private key can't be
// exported). The server stores only ciphertext. Each message: a fresh key (HKDF with a random salt), like friend chats. ──
const idbDel = async (k) => { const db = await idb(); return new Promise((res) => { const t = db.transaction(STORE, 'readwrite').objectStore(STORE).delete(k); t.onsuccess = () => res(); t.onerror = () => res(); }); };
/** a key pair for one link-chat request → { pub, adopt(lcId) (keep it for that conversation), finish() (the old unsaved chat) } */
export async function linkKeys() {
  const kp = await subtle().generateKey(ECDH, true, ['deriveBits']);
  const pub = b64(await subtle().exportKey('raw', kp.publicKey));
  return {
    pub,
    adopt: (lc) => idbPut('lc:' + lc, { privateKey: kp.privateKey, pub }),
    keep: () => idbPut('kp:' + pub, { privateKey: kp.privateKey, pub, at: Date.now() }),   // a link request: kept so a chat accepted after this page closed can use it
    async finish(peerPub, chat) {
      if (!okPub(peerPub) || peerPub === pub) throw new Error('bad_peer_key');
      const secret = await shared(kp.privateKey, peerPub), salt = enc.encode('stranger-random|' + chat);
      const out = await hkdfKey(secret, salt, 'v1|' + pub + '>' + peerPub), inn = await hkdfKey(secret, salt, 'v1|' + peerPub + '>' + pub);
      secret.fill(0);
      return session(out, inn, 'r|' + chat);
    },
  };
}
const lcBase = new Map();   // lc id → { pub, secret } (memory only)
async function lcSecret(lc, peerPub) {
  if (!okPub(peerPub)) throw new Error('bad_key');
  const c = lcBase.get(lc); if (c && c.peer === peerPub) return c;
  const k = await idbGet('lc:' + lc).catch(() => null);
  if (!k || !k.privateKey) throw new Error('no_key');
  const v = { pub: k.pub, peer: peerPub, secret: await shared(k.privateKey, peerPub) };
  lcBase.set(lc, v); return v;
}
/** a chat accepted while my request's page was closed: its key was kept under my public key (linkKeys().keep()) → true if adopted */
export async function adoptPending(lc, myPk) {
  if (!okPub(myPk)) return false;
  const k = await idbGet('kp:' + myPk).catch(() => null);
  if (!k || !k.privateKey) return false;
  await idbPut('lc:' + lc, { privateKey: k.privateKey, pub: k.pub }); await idbDel('kp:' + myPk);
  return true;
}
/** does this device hold the key for that conversation (and is it the one the server knows)? */
export async function linkHasKey(lc, myPk) { const k = await idbGet('lc:' + lc).catch(() => null); return !!(k && k.privateKey && (!myPk || k.pub === myPk)); }
export async function linkEncrypt(lc, peerPub, obj) {
  const k = await lcSecret(lc, peerPub), salt = globalThis.crypto.getRandomValues(new Uint8Array(16)), n = nextCounter();
  const key = await hkdfKey(k.secret, salt, 'l1|' + lc + '|' + k.pub + '>' + peerPub);
  return { e: await seal(key, 'l|' + lc + '|' + n, obj), n, s: b64(salt) };
}
/** → the message, or null. mine: one I sent (from the history / my other tab) */
export async function linkDecrypt(lc, peerPub, m, mine = false) {
  if (!Number.isSafeInteger(m.n) || typeof m.s !== 'string') return null;
  try {
    const k = await lcSecret(lc, peerPub);
    const key = await hkdfKey(k.secret, unb64(m.s), 'l1|' + lc + '|' + (mine ? k.pub + '>' + peerPub : peerPub + '>' + k.pub));
    return await open(key, 'l|' + lc + '|' + m.n, m.e);
  } catch (_) { return null; }
}
/** this device has no key (cleared data / new install) — or not the one the server knows — for a saved link chat: a
 *  new key pair, kept here; the caller publishes the PUBLIC key (the chat goes on; older messages can't be read here) */
export async function linkRekey(lc) {
  const kp = await subtle().generateKey(ECDH, true, ['deriveBits']);
  const pub = b64(await subtle().exportKey('raw', kp.publicKey));
  await idbPut('lc:' + lc, { privateKey: kp.privateKey, pub }); lcBase.delete(lc);
  return pub;
}
// ── keys that travel: "Move my account" and the password backup (always inside a bundle encrypted on the phone) ──
const idbEntries = async () => { const db = await idb(); return new Promise((res) => { const out = []; const c = db.transaction(STORE).objectStore(STORE).openCursor(); c.onsuccess = () => { const k = c.result; if (!k) return res(out); out.push([k.key, k.value]); k.continue(); }; c.onerror = () => res(out); }); };
/** keys made before Dec 2026 can't leave WebCrypto: new ones replace them (link chats: publish(lc, pub); the identity:
 *  its new public key reaches friends on the next settings frame) → { lc: replaced, identity: replaced? } */
export async function upgradeKeys(publish) {
  let lc = 0, ident = false;
  for (const [k, v] of await idbEntries().catch(() => [])) {
    if (!v || !v.privateKey || v.privateKey.extractable) continue;
    if (k === 'identity') { const kp = await subtle().generateKey(ECDH, true, ['deriveBits']); await idbPut('identity', { privateKey: kp.privateKey, pub: b64(await subtle().exportKey('raw', kp.publicKey)) }); identityP = null; friendBase.clear(); ident = true; }
    else if (String(k).startsWith('lc:')) { const id = String(k).slice(3), pub = await linkRekey(id); if (publish) await publish(id, pub).catch(() => {}); lc++; }
  }
  return { lc, identity: ident };
}
/** → { identity: { pub, jwk } | null, lc: { id: { pub, jwk } } } (only exportable keys — run upgradeKeys first) */
export async function exportKeys() {
  const out = { identity: null, lc: {} };
  for (const [k, v] of await idbEntries().catch(() => [])) {
    if (!v || !v.privateKey || !v.privateKey.extractable) continue;
    const jwk = await subtle().exportKey('jwk', v.privateKey);
    if (k === 'identity') out.identity = { pub: v.pub, jwk }; else if (String(k).startsWith('lc:')) out.lc[String(k).slice(3)] = { pub: v.pub, jwk };
  }
  return out;
}
/** keys from a bundle → this device (withIdentity: the friend-chat identity too — only when the account itself moves) */
export async function importKeys(keys, withIdentity = true) {
  const imp = (jwk) => subtle().importKey('jwk', jwk, ECDH, true, ['deriveBits']);
  let n = 0;
  if (withIdentity && keys && keys.identity && okPub(keys.identity.pub)) { await idbPut('identity', { privateKey: await imp(keys.identity.jwk), pub: keys.identity.pub }); identityP = null; friendBase.clear(); n++; }
  for (const [id, v] of Object.entries((keys && keys.lc) || {})) {
    if (!/^[a-z0-9]{24}$/.test(id) || !v || !okPub(v.pub)) continue;
    try { await idbPut('lc:' + id, { privateKey: await imp(v.jwk), pub: v.pub }); lcBase.delete(id); n++; } catch (_) {}
  }
  return n;
}
export async function linkForget(lc) { lcBase.delete(lc); await idbDel('lc:' + lc).catch(() => {}); }
/** The 12-digit safety code two friends compare (the same on both phones): SHA-256 over both public keys, in order. */
export async function safetyCode(pubA, pubB) {
  const [x, y] = [pubA, pubB].sort();
  const h = new Uint8Array(await subtle().digest('SHA-256', enc.encode('stranger-safety|' + x + '|' + y)));
  let digits = '';
  for (let i = 0; digits.length < 12; i += 2) digits += String(((h[i] << 8) | h[i + 1]) % 1000).padStart(3, '0');
  return digits.slice(0, 12).replace(/(\d{4})(?=\d)/g, '$1 ');
}
