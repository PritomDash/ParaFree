// Stranger — on-device storage only. localStorage: device id, settings, block list, people met today (24 h).
// IndexedDB: friend chats (forever, until you delete them) and saved random chats (72 h, only if you turn it on).
// Nothing here is ever uploaded.
const LS = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} },
};
export { LS };

export function deviceId() {
  let d = null;
  try { d = localStorage.getItem('stranger_device'); } catch (_) {}
  if (!d || !/^[A-Za-z0-9_-]{16,64}$/.test(d)) {
    d = (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')).replace(/-/g, '');
    try { localStorage.setItem('stranger_device', d); } catch (_) {}
  }
  return d;
}

export const settings = {
  defaults: { theme: 'dark', sounds: true, region: 'world', interests: [], onlineStatus: true, groupInvites: true, readReceipts: true, saveRandom: false, nick: '' },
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
function db() {
  if (!dbp) dbp = new Promise((resolve, reject) => {
    const r = indexedDB.open('stranger', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      const fm = d.createObjectStore('friendmsgs', { keyPath: 'key' });
      fm.createIndex('friend', 'friend');
      const sv = d.createObjectStore('saved', { keyPath: 'id' });
      sv.createIndex('expires', 'expires');
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbp;
}
const tx = async (store, mode, fn) => {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode), s = t.objectStore(store);
    const out = fn(s);
    t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
    t.onerror = () => reject(t.error);
  });
};

export const friendChats = {
  async add(friend, m) { return tx('friendmsgs', 'readwrite', (s) => s.put({ key: friend + '|' + m.id, friend, ...m })); },
  async list(friend) {
    const d = await db();
    return new Promise((resolve) => {
      const out = [], r = d.transaction('friendmsgs').objectStore('friendmsgs').index('friend').openCursor(IDBKeyRange.only(friend));
      r.onsuccess = () => { const c = r.result; if (c) { out.push(c.value); c.continue(); } else resolve(out.sort((a, b) => a.at - b.at)); };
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
};

export const savedChats = {
  async save(chat) { return tx('saved', 'readwrite', (s) => s.put({ ...chat, expires: Date.now() + 72 * 3600 * 1000 })); },
  async list() {
    const d = await db(), now = Date.now();
    return new Promise((resolve) => {
      const out = [], s = d.transaction('saved', 'readwrite').objectStore('saved'), r = s.openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { if (c.value.expires < now) c.delete(); else out.push(c.value); c.continue(); } else resolve(out.sort((a, b) => b.at - a.at)); };
      r.onerror = () => resolve(out);
    });
  },
  async clear() { return tx('saved', 'readwrite', (s) => s.clear()); },
};

export async function deleteEverythingOnDevice() {
  await Promise.all([friendChats.clear().catch(() => {}), savedChats.clear().catch(() => {})]);
  met.clear();
}
