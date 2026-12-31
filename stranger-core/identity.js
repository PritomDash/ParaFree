// Stranger — anonymous identity helpers. The device id (random, made in the browser, kept in localStorage) never leaves
// the server: others only ever see keys derived from it with HMAC and a server secret.
//   publicKey(device)  → what blocks and reports point at (changes nothing about who you are)
//   friendKey(device)  → your friend address (only shared with people you met or invited)
//   ipHash(ip)         → what IP bans store (never the IP itself)

const enc = new TextEncoder();
const keyCache = new Map();

async function hmacKey(secret) {
  if (!keyCache.has(secret)) keyCache.set(secret, await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']));
  return keyCache.get(secret);
}
async function hmac(secret, data, len = 16) {
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(data)));
  let out = '';
  for (let i = 0; i < len; i++) out += sig[i].toString(16).padStart(2, '0');
  return out;
}
export const publicKey = (secret, device) => hmac(secret, 'pub:' + device, 10);
export const friendKey = (secret, device) => hmac(secret, 'friend:' + device, 12);
export const googleKey = (secret, sub) => hmac(secret, 'google:' + sub, 16);   // "Continue with Google": never the Google id itself
export const ipHash = (secret, ip) => hmac(secret, 'ip:' + (ip || ''), 12);
/** this device's invite code for ?ref= ("r" + 12 hex): stable, not linkable to the other keys, never the device id */
export const refKey = async (secret, device) => 'r' + (await hmac(secret, 'ref:' + device, 6));
export const isRefKey = (r) => typeof r === 'string' && /^r[0-9a-f]{12}$/.test(r);
/** A short signed token: proves a matchmaker sent this device to this chat. */
export const chatToken = (secret, chat, device) => hmac(secret, 'chat:' + chat + ':' + device, 12);
/** the game room two friends share: the same id from either side (24 hex) */
export async function pairGameId(a, b) {
  const s = [String(a), String(b)].sort().join('|');
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fgame:' + s)));
  return Array.from(d.slice(0, 12), (x) => x.toString(16).padStart(2, '0')).join('');
}

/** A valid device id: 16–64 chars of [A-Za-z0-9_-] (crypto.randomUUID() in the browser fits). */
export const validDevice = (d) => typeof d === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(d);

const ADJ = ['Sunny', 'Quiet', 'Brave', 'Lucky', 'Gentle', 'Curious', 'Happy', 'Clever', 'Calm', 'Bright', 'Swift', 'Kind',
  'Cosy', 'Merry', 'Witty', 'Bold', 'Chill', 'Jolly', 'Mellow', 'Breezy'];
const ANIMALS = [['Tiger', '🐯'], ['Panda', '🐼'], ['Fox', '🦊'], ['Owl', '🦉'], ['Koala', '🐨'], ['Otter', '🦦'], ['Penguin', '🐧'],
  ['Rabbit', '🐰'], ['Dolphin', '🐬'], ['Falcon', '🦅'], ['Turtle', '🐢'], ['Hedgehog', '🦔'], ['Parrot', '🦜'], ['Deer', '🦌'],
  ['Cat', '🐱'], ['Lion', '🦁'], ['Whale', '🐳'], ['Bee', '🐝'], ['Frog', '🐸'], ['Duck', '🦆']];

/** A generated nickname + avatar from a key (stable for that key): { nick: "Calm Otter", emoji: "🦦", hue: 212 } */
export function persona(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
  const [animal, emoji] = ANIMALS[h % ANIMALS.length];
  return { nick: `${ADJ[(h >>> 8) % ADJ.length]} ${animal}`, emoji, hue: (h >>> 16) % 360 };
}

export function randomId(bytes = 12) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, bytes * 2);
}
