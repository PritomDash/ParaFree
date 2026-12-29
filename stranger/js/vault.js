// 📲 "Move my account" + the password backup: EVERYTHING on this device for the account, in one bundle —
// the account id, settings / name / link state, every key (friend identity + each Guess Me chat's key) and the full
// local history (Guess Me chats, friend chats, saved chats). The bundle is encrypted ON THE PHONE (AES-256-GCM, key from
// the one-time code or the backup password via PBKDF2-SHA256). Our server only ever relays the encrypted chunks of a
// move, filed under a lookup id that is ALSO derived from the code — it never sees the code, a key or a message.
import { LS, friendChats, savedChats, switchIdentity, cookieGet, cookieSet } from './store.js';
import { lcAll, lcMerge } from './lcstore.js';
import * as E2E from './e2e.js';
import { MOVE, mergeNicks } from './account.js';

const enc = new TextEncoder(), dec = new TextDecoder(), subtle = () => crypto.subtle;
// what stays with THIS app (its delivery id, caches, install / notification state, the human-check ticket)
const LOCAL_ONLY = /^stranger_(device|rep|config|backend|human|id_switched|installed|install_.*|push_.*|notif_first|cf_.*|mv_.*)$/;

/** everything for the account on this device (run E2E.upgradeKeys first so every key can travel) */
export async function collect() {
  const ls = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('stranger_') && !LOCAL_ONLY.test(k)) ls[k] = localStorage.getItem(k); }
  const [lchats, friendmsgs, saved, keys] = await Promise.all([lcAll(), friendChats.all().catch(() => []), savedChats.all().catch(() => []), E2E.exportKeys().catch(() => ({ identity: null, lc: {} }))]);
  return { kind: 'pf-account', v: 1, at: Date.now(), device: localStorage.getItem('stranger_device'), ls, lchats, friendmsgs, saved, keys };
}

/** a bundle → this device. keep = the account to use here (the server's merge decision; normally the bundle's).
 *  Nothing on this device is deleted: chats are merged by message id. */
export async function apply(b, keep) {
  if (!b || b.kind !== 'pf-account' || typeof b.device !== 'string') throw new Error('bad_bundle');
  const whole = keep === b.device;
  const cur = localStorage.getItem('stranger_device');
  let nicks = null;   // ✏️ private nicknames: merged (newest edit wins), never just replaced
  try { if (typeof (b.ls || {}).stranger_nicks === 'string') nicks = mergeNicks(JSON.parse(localStorage.getItem('stranger_nicks') || '{}'), JSON.parse(b.ls.stranger_nicks)); } catch (_) {}
  if (whole) {
    if (cur !== b.device) switchIdentity(b.device);
    for (const [k, v] of Object.entries(b.ls || {})) if (k.startsWith('stranger_') && !LOCAL_ONLY.test(k) && typeof v === 'string') localStorage.setItem(k, v);
  }
  if (nicks) localStorage.setItem('stranger_nicks', JSON.stringify(nicks));
  await E2E.importKeys(b.keys, whole);   // (another account kept here: only the chat keys come along, never a second identity)
  await lcMerge(b.lchats);
  await friendChats.putAll(Array.isArray(b.friendmsgs) ? b.friendmsgs : [], keep).catch(() => {});
  await savedChats.putAll(Array.isArray(b.saved) ? b.saved : []).catch(() => {});
  let prev = null; try { prev = await cookieGet(); } catch (_) {}
  await cookieSet(keep, prev || undefined);   // the shared cookie follows (one identity per device)
}

// ── bytes ──
async function pipe(bytes, Stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Stream('gzip'))).arrayBuffer()); }
const canZip = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
export async function pack(obj) { const raw = enc.encode(JSON.stringify(obj)); return canZip() ? { z: 1, bytes: await pipe(raw, CompressionStream) } : { z: 0, bytes: raw }; }
export async function unpack(bytes, z) { return JSON.parse(dec.decode(z ? await pipe(bytes, DecompressionStream) : bytes)); }
async function seal(key, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, bytes)); const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out; }
async function open(key, bytes) { return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12))); }
const hex = (a) => Array.from(a, (x) => x.toString(16).padStart(2, '0')).join('');

/** the one-time code → { lookup (what the server files the chunks under), key (never leaves the phones) } */
export async function moveKeys(code) {
  const base = await subtle().importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(MOVE.salt), iterations: MOVE.iter }, base, 512));
  const key = await subtle().importKey('raw', bits.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { lookup: hex(bits.slice(0, 32)), key };
}
/** a bundle → encrypted chunks (base64url strings, each ≤ MOVE.chunk) */
export async function sealChunks(obj, key) {
  const { z, bytes } = await pack(obj), sealed = await seal(key, bytes), s = (z ? 'z' : 'r') + E2E.b64(sealed), out = [];
  for (let i = 0; i < s.length; i += MOVE.chunk) out.push(s.slice(i, i + MOVE.chunk));
  if (out.length > MOVE.chunksMax) throw new Error('too_big');
  return out;
}
export async function openChunks(chunks, key) { const s = chunks.join(''); return unpack(await open(key, E2E.unb64(s.slice(1))), s[0] === 'z'); }

// ── the password backup file ──
const FILE_ITER = 310000;
async function fileKey(password, salt, iter) {
  const base = await subtle().importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function backupFile(obj, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), { z, bytes } = await pack(obj);
  const data = await seal(await fileKey(password, salt, FILE_ITER), bytes);
  return new Blob([JSON.stringify({ kind: 'guessme-backup', v: 2, z, iter: FILE_ITER, salt: E2E.b64(salt), data: E2E.b64(data) })], { type: 'application/json' });
}
export const isBackup = (j) => !!(j && j.kind === 'guessme-backup' && j.v === 2 && typeof j.data === 'string');
/** → the bundle, or throws 'bad_password' */
export async function openBackup(j, password) {
  let bytes;
  try { bytes = await open(await fileKey(password, E2E.unb64(j.salt), Math.min(Number(j.iter) || FILE_ITER, 2000000)), E2E.unb64(j.data)); } catch (_) { throw new Error('bad_password'); }
  return unpack(bytes, j.z);
}
