// Stranger — on-device storage only. localStorage: device id, settings, block list, people met today (24 h).
// IndexedDB: friend chats (forever, until you delete them) and saved random chats (72 h, only if you turn it on).
// Nothing here is ever uploaded.
const LS = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} },
};
export { LS };

let FRESH = false;   // this visit made a new identity (no device id was kept)
export const isFreshDevice = () => FRESH;
/** 👀 one identity on stranger.parafree.app and guessme.parafree.app (api/stranger-config.js ?id=1, an HttpOnly cookie on
 *  .parafree.app): a first visit on either site continues as the same person; a known one is mirrored for the other site. */
export async function shareIdentity() {
  if (!/^(stranger|guessme)\.parafree\.app$/.test(location.hostname)) return;
  let have = null; try { have = localStorage.getItem('stranger_device'); } catch (_) {}
  const u = '/api/stranger-config?id=1', ok = (d) => typeof d === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(d);
  try {
    if (!ok(have)) {
      const j = await (await fetch(u, { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(2500) : undefined })).json();
      if (j && ok(j.device)) localStorage.setItem('stranger_device', j.device);
    } else if (Date.now() - Number(localStorage.getItem('stranger_idsync') || 0) > 86400000) {
      fetch(u, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: have }) }).then(() => localStorage.setItem('stranger_idsync', String(Date.now()))).catch(() => {});
    }
  } catch (_) {}
}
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
    if ((prev && prev !== device) || (!prev && FRESH)) await Promise.all([friendChats.clear(), savedChats.clear()]);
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
};

/** "Delete my chats on this device": friend chats, saved chats, people met today, unread counts and notifications.
 *  (Friend messages are never stored on our servers: they are relayed live or not at all.) */
export async function deleteEverythingOnDevice() {
  await Promise.all([friendChats.clear().catch(() => {}), savedChats.clear().catch(() => {})]);
  met.clear();
  for (const k of ['stranger_unread', 'stranger_notices', 'stranger_last_preview']) LS.del(k);
}
