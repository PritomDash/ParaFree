// ✏️ Private nicknames — a name I give someone I chat with ("Rafi 😄"). Only I see it: it is never sent to them and never
// changes their anonymous name. Saved on this device (localStorage 'stranger_nicks', so backups and the move code carry it)
// and on my own account (POST /api/nicks), so all my apps show the same names. Keys and rules: account.js (NICK).
import { okNickKey, cleanNickname, mergeNicks } from './account.js';

const LSK = 'stranger_nicks';
const subs = new Set();
const read = () => { try { return mergeNicks(JSON.parse(localStorage.getItem(LSK) || '{}'), {}); } catch (_) { return {}; } };
let map = read();

export const keyLc = (id) => 'lc:' + id;
export const keyPub = (pub) => 'p:' + pub;
/** my nickname for this chat key, or '' */
export const nickOf = (key) => (key && map[key] && map[key].n) || '';
export const onNicks = (f) => { subs.add(f); return () => subs.delete(f); };

/** a copy for the service worker, so notifications show the nickname too */
async function mirror() {
  try {
    const names = {}; for (const [k, v] of Object.entries(map)) if (v.n) names[k] = v.n;
    const c = await caches.open('pf-nicks');
    await c.put('/__nicks', new Response(JSON.stringify(names), { headers: { 'content-type': 'application/json' } }));
  } catch (_) { /* no Cache Storage: notifications keep the anonymous name */ }
}
function save(next) {
  const changed = JSON.stringify(next) !== JSON.stringify(map);
  map = next; localStorage.setItem(LSK, JSON.stringify(map)); mirror();
  if (changed) for (const f of subs) { try { f(); } catch (_) {} }
}

/** set ('' = remove) — checked by the server first (length + abuse filter); offline it is kept here and sent at the next sync.
 *  → { ok } | { ok:false, error:'bad'|'abuse'|'full'|'slow_down' } */
export async function setNick(api, key, raw) {
  const n = cleanNickname(raw);
  if (!okNickKey(key) || n === null) return { ok: false, error: 'bad' };
  const at = Date.now();
  const r = await api('/api/nicks', { op: 'set', key, name: n, at });
  if (r && r.ok === false && r.error !== 'slow_down') return r;
  save(mergeNicks(map, { [key]: { n, at } }));
  return { ok: true, offline: !r };
}

/** boot: take my account's names, send the ones changed here while offline (newest edit wins) */
export async function syncNicks(api) {
  map = read();   // another tab may have changed it
  const r = await api('/api/nicks', { op: 'get' });
  if (!r || !r.ok) { mirror(); return false; }
  const server = mergeNicks(r.nicks || {}, {});
  for (const [k, v] of Object.entries(map)) if (!server[k] || v.at > server[k].at) api('/api/nicks', { op: 'set', key: k, name: v.n, at: v.at });
  save(mergeNicks(map, server));
  return true;
}
