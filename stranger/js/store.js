// Stranger — on-device storage only. localStorage: device id, settings, block list, people met today (24 h).
// IndexedDB: friend chats (forever, until you delete them) and saved random chats (72 h, only if you turn it on).
// Nothing here is ever uploaded.
import { reconcile } from './account.js';
const LS = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} },
};
export { LS };

let FRESH = false;   // this visit made a new identity (no device id was kept)
export const isFreshDevice = () => FRESH;
// ── ONE identity per device (stranger-core/account.js) ──
// The device id lives in a Secure HttpOnly cookie on .parafree.app (api/stranger-config.js ?id=1) — the source of truth
// for guessme.parafree.app (website + installed app), twostrangerbd.parafree.app and parafree.app. This site's localStorage
// only caches it. On every load: no local id → the cookie's; a different local id (an older, separate account on this
// site) → the server decides which account to keep (the one whose Guess Me link is in use; nothing deleted), and both
// this site and the cookie switch to it. Never a new id while the cookie has one.
export const ID_HOST = /^(stranger|guessme|www)\.parafree\.app$|^parafree\.app$/;
const ID_URL = '/api/stranger-config?id=1', okDev = (d) => typeof d === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(d);
const timed = (ms) => (AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
export async function cookieGet() { const j = await (await fetch(ID_URL, { credentials: 'same-origin', cache: 'no-store', signal: timed(2000) })).json(); return j && j.ok ? (okDev(j.device) ? j.device : null) : undefined; }
/** write an id to the shared cookie (prev = the cookie's current id: needed to replace it) */
export async function cookieSet(device, prev) {
  if (!ID_HOST.test(location.hostname)) return null;
  try { const j = await (await fetch(ID_URL, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(prev ? { device, prev } : { device }), signal: timed(3000) })).json(); return j && okDev(j.device) ? j.device : null; } catch (_) { return null; }
}
/** this site now uses another id: identity-scoped caches go (the server sends them fresh); chats kept on this device stay */
export function switchIdentity(device) {
  try { localStorage.setItem('stranger_device', device); localStorage.setItem('stranger_id_switched', '1'); } catch (_) {}
  for (const k of ['stranger_mask', 'stranger_known_friends', 'stranger_lconvs', 'stranger_human', 'stranger_has_friends', 'stranger_unread', 'stranger_notices']) LS.del(k);
  try { const st = JSON.parse(localStorage.getItem('stranger_settings') || '{}'); delete st.anonLink; localStorage.setItem('stranger_settings', JSON.stringify(st)); } catch (_) {}   // (the kept account's link state comes from the server)
}
/** the worker's API base without waiting for the app's config (cached copy, else a quick fetch) */
async function apiBase() {
  const c = LS.get('stranger_config'); if (c && c.api) return c.api;
  try { const j = await (await fetch('/api/stranger-config', { signal: timed(2500) })).json(); return j && j.api ? j.api : null; } catch (_) { return null; }
}
export async function shareIdentity() {
  if (!ID_HOST.test(location.hostname)) return;
  let have = null; try { have = localStorage.getItem('stranger_device'); } catch (_) {}
  let shared;
  try { shared = await cookieGet(); } catch (_) { return; }   // can't reach it: keep what this site has (next load tries again)
  if (shared === undefined) return;
  const r = reconcile(have, shared);
  if (r.store) { cookieSet(have); return; }
  if (r.use && !r.merge) { if (r.use !== have) switchIdentity(r.use); return; }
  if (!r.merge) return;
  // an older, separate account on this site: which one to keep is the server's call (it knows which link is in use)
  const api = await apiBase(); if (!api) return;   // (offline: keep this site's account for now; never guess)
  let keep = null;
  try { const j = await (await fetch(api + '/api/id/merge', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: have, other: shared, age: 18 }), signal: timed(5000) })).json(); keep = j && j.ok && okDev(j.keep) ? j.keep : null; } catch (_) {}
  if (!keep) return;
  if (keep === have) await cookieSet(have, shared);   // this site's account is the one: the cookie follows
  else switchIdentity(shared);
}
/** a brand-new id made on this visit (no cookie, no local id): the cookie gets it, so every other site continues with it */
export function storeNewIdentity(device) { if (FRESH) cookieSet(device); }
export function deviceId() {
  let d = null;
  try { d = localStorage.getItem('stranger_device'); } catch (_) {}
  if (!d || !/^[A-Za-z0-9_-]{16,64}$/.test(d)) {
    d = (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')).replace(/-/g, '');
    try { localStorage.setItem('stranger_device', d); } catch (_) {}
    FRESH = true;
  }
  return d;
}

export const settings = {
  defaults: { theme: (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || /Android|iPhone|iPad|iPod|Mobile/i.test(typeof navigator === 'object' ? navigator.userAgent : '') ? 'dark' : 'light', sounds: true, region: 'world', interests: [], onlineStatus: true, groupInvites: true, metRequests: true, readReceipts: true, saveRandom: false, autoConnect: false, anonLink: false, nick: '' },
  all() { return { ...this.defaults, ...LS.get('stranger_settings', {}) }; },
  get(k) { return this.all()[k]; },
  set(k, v) { LS.set('stranger_settings', { ...this.all(), [k]: v }); },
};

// block list: public keys (never matched again)
export const blocks = {
  list() { return LS.get('stranger_blocked', []); },
  add(pub, nick) { const l = this.list().filter((b) => b.pub !== pub); l.push({ pub, nick, at: Date.now() }); LS.set('stranger_blocked', l.slice(-500)); },
  remove(pub) { LS.set('stranger_blocked', this.list().filter((b) => b.pub !== pub)); },
  keys() { return this.list().map((b) => b.pub); },
};

// people you met today (24 h): nickname, avatar and friend address only — no messages
export const met = {
  list() { const now = Date.now(); const l = LS.get('stranger_met', []).filter((m) => now - m.at < 86400000); LS.set('stranger_met', l); return l; },
  add(p) { if (!p || !p.friend) return; const l = this.list().filter((m) => m.friend !== p.friend); l.unshift({ friend: p.friend, pub: p.pub, nick: p.nick, emoji: p.emoji, hue: p.hue, at: Date.now() }); LS.set('stranger_met', l.slice(0, 50)); },
  clear() { LS.del('stranger_met'); },
};

// ── IndexedDB ──
let dbp = null;
// Opened WITHOUT a version number: whatever version exists (1, or 2 from a short-lived release) is used as it is, so
// opening never waits for another tab to let go of an older version (that wait has no end and no error).
// A brand-new database gets the two stores. Everything here gives up after 3 s instead of hanging the app.
function db() {
  if (!dbp) dbp = new Promise((resolve, reject) => {
    let r;
    try { r = indexedDB.open('stranger'); } catch (e) { return reject(e); }
    const give = setTimeout(() => reject(new Error('indexeddb_timeout')), 3000);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('friendmsgs')) { const fm = d.createObjectStore('friendmsgs', { keyPath: 'key' }); fm.createIndex('friend', 'friend'); }
      if (!d.objectStoreNames.contains('saved')) { const sv = d.createObjectStore('saved', { keyPath: 'id' }); sv.createIndex('expires', 'expires'); }
    };
    r.onsuccess = () => { clearTimeout(give); const d = r.result; d.onversionchange = () => { d.close(); dbp = null; }; resolve(d); };
    r.onerror = () => { clearTimeout(give); reject(r.error); };
    r.onblocked = () => { clearTimeout(give); reject(new Error('indexeddb_blocked')); };
  }).catch((e) => { dbp = null; throw e; });
  return dbp;
}
const OWNER_KEY = '__owner__';   // kept in the "saved" store: whose chats these are (no extra store, no upgrade)
const tx = async (store, mode, fn) => {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode), s = t.objectStore(store);
    const out = fn(s);
    t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
    t.onerror = () => reject(t.error);
  });
};

/** The chats kept on this device belong to ONE identity. A new identity in the same browser (site data partly cleared,
 *  another device id) never sees — or shows as "mine" — the messages of the previous one: they are deleted. */
let OWNER = '';
export async function claimStorage(device) {
  OWNER = device;
  try {
    const d = await db();
    const prev = await new Promise((resolve) => { const g = d.transaction('saved').objectStore('saved').get(OWNER_KEY); g.onsuccess = () => resolve((g.result && g.result.device) || null); g.onerror = () => resolve(null); });
    const switched = LS.get('stranger_id_switched'); LS.del('stranger_id_switched');   // one identity per device: a switch keeps this device's chats (each stays with its own id)
    if (!switched && ((prev && prev !== device) || (!prev && FRESH))) await Promise.all([friendChats.clear(), savedChats.clear()]);
    await tx('saved', 'readwrite', (s) => s.put({ id: OWNER_KEY, device, expires: 8.64e15 }));
  } catch (_) { /* no IndexedDB (private mode): nothing kept anyway */ }
}
export const friendChats = {
  async add(friend, m) { return tx('friendmsgs', 'readwrite', (s) => s.put({ key: friend + '|' + m.id, friend, ...m, owner: OWNER })); },
  async list(friend) {
    const d = await db();
    return new Promise((resolve) => {
      const out = [], r = d.transaction('friendmsgs').objectStore('friendmsgs').index('friend').openCursor(IDBKeyRange.only(friend));
      r.onsuccess = () => { const c = r.result; if (c) { if (!c.value.owner || !OWNER || c.value.owner === OWNER) out.push(c.value); c.continue(); } else resolve(out.sort((a, b) => a.at - b.at)); };
      r.onerror = () => resolve(out);
    });
  },
  async update(friend, id, patch) {
    const d = await db();
    return new Promise((resolve) => {
      const s = d.transaction('friendmsgs', 'readwrite').objectStore('friendmsgs'), g = s.get(friend + '|' + id);
      g.onsuccess = () => { if (g.result) s.put({ ...g.result, ...patch }); resolve(); };
      g.onerror = () => resolve();
    });
  },
  async clear() { return tx('friendmsgs', 'readwrite', (s) => s.clear()); },
  /** every stored friend message ("Move my account" / the password backup) */
  async all() { const d = await db(); return new Promise((res) => { const out = []; const r = d.transaction('friendmsgs').objectStore('friendmsgs').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return res(out); out.push(c.value); c.continue(); }; r.onerror = () => res(out); }); },
  /** messages from a bundle (they belong to `owner`, the account now on this device) */
  async putAll(list, owner) { if (!list.length) return; return tx('friendmsgs', 'readwrite', (s) => { for (const m of list) if (m && typeof m.key === 'string' && m.friend) s.put({ ...m, owner }); }); },
  /** drop stored chats of anyone who is not (or no longer) a friend — nothing from a random chat stays behind */
  async pruneExcept(keep) {
    const d = await db();
    return new Promise((res) => { const s = d.transaction('friendmsgs', 'readwrite').objectStore('friendmsgs'); const r = s.openCursor();
      r.onsuccess = () => { const c = r.result; if (!c) return res(); if (!keep.has(c.value.friend)) c.delete(); c.continue(); }; r.onerror = () => res(); });
  },
};

export const savedChats = {
  async save(chat) { return tx('saved', 'readwrite', (s) => s.put({ ...chat, expires: Date.now() + 72 * 3600 * 1000 })); },
  async list() {
    const d = await db(), now = Date.now();
    return new Promise((resolve) => {
      const out = [], s = d.transaction('saved', 'readwrite').objectStore('saved'), r = s.openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { if (c.value.id === OWNER_KEY) { /* not a chat */ } else if (c.value.expires < now) c.delete(); else out.push(c.value); c.continue(); } else resolve(out.sort((a, b) => b.at - a.at)); };
      r.onerror = () => resolve(out);
    });
  },
  async clear() { return tx('saved', 'readwrite', (s) => s.clear()); },
  async all() { return (await this.list().catch(() => [])); },
  async putAll(list) { if (!list.length) return; return tx('saved', 'readwrite', (s) => { for (const c of list) if (c && typeof c.id === 'string' && c.id !== OWNER_KEY) s.put(c); }); },
};

/** "Delete my chats on this device": friend chats, saved chats, people met today, unread counts and notifications.
 *  (Friend messages are never stored on our servers: they are relayed live or not at all.) */
export async function deleteEverythingOnDevice() {
  await Promise.all([friendChats.clear().catch(() => {}), savedChats.clear().catch(() => {})]);
  met.clear();
  for (const k of ['stranger_unread', 'stranger_notices', 'stranger_last_preview']) LS.del(k);
}
