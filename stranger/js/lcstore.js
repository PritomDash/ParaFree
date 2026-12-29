// 👀 Guess Me chats are saved ON THIS PHONE (Part 5D). IndexedDB "stranger_lchats": one record per conversation
// (its messages, already decrypted, newest last). The server only relays: it keeps a copy until every app of both
// sides has it (max 4 days). This origin is its own "rep" (the Stranger app and guessme.parafree.app keep separate
// copies). Clearing browser data / a new phone = this history is gone — Export / Import keeps a backup.
const DB = 'stranger_lchats', STORE = 'c', KEEP = 2000;
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => { dbp = null; rej(r.error); }; });
  return dbp;
}
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode), s = t.objectStore(STORE); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error); }); };

/** this app's id for the server's delivery queue (random, kept in this origin's storage) */
export function myRep() {
  try {
    let r = localStorage.getItem('stranger_rep');
    if (!r || !/^[A-Za-z0-9_-]{8,40}$/.test(r)) { r = (/^guessme\./.test(location.hostname) ? 'g' : 'r') + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('stranger_rep', r); }
    return r;
  } catch (_) { return 'r-nostorage-00'; }
}
/** → { msgs: [{ id, mine, text?, sticker?, re?, at, seq? }], top: highest server seq stored } */
export async function lcLoad(id) { try { return (await tx('readonly', (s) => s.get(id))) || { msgs: [], top: 0 }; } catch (_) { return { msgs: [], top: 0 }; } }
/** add messages (by id; a known id is updated, e.g. with its seq) */
const queue = new Map();   // one save at a time per chat (two at once would each read the old record and one would be lost)
export function lcAdd(id, list) {
  if (!list.length) return Promise.resolve();
  const run = (queue.get(id) || Promise.resolve()).then(() => addNow(id, list));
  queue.set(id, run.catch(() => {}));
  return run;
}
async function addNow(id, list) {
  try {
    const cur = await lcLoad(id), byId = new Map(cur.msgs.map((m) => [m.id, m]));
    for (const m of list) { const old = byId.get(m.id); byId.set(m.id, old ? { ...old, ...m } : m); }
    const msgs = [...byId.values()].sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-KEEP);
    const top = Math.max(cur.top || 0, ...list.map((m) => Number(m.seq) || 0));
    await tx('readwrite', (s) => s.put({ msgs, top }, id));
  } catch (_) { /* private mode without IndexedDB: the chat still works, it just isn't kept */ }
}
export function lcDrop(id) { const run = (queue.get(id) || Promise.resolve()).then(() => tx('readwrite', (s) => s.delete(id))).catch(() => {}); queue.set(id, run); return run; }
async function all() { const d = await db(); return new Promise((res) => { const out = {}; const c = d.transaction(STORE).objectStore(STORE).openCursor(); c.onsuccess = () => { const k = c.result; if (!k) return res(out); out[k.key] = k.value; k.continue(); }; c.onerror = () => res(out); }); }
/** every saved Guess Me chat on this phone, as stored ("Move my account" / the password backup) */
export async function lcAll() { return all().catch(() => ({})); }
/** chats from a bundle → merged into this phone's (by message id; nothing here is lost) */
export async function lcMerge(chats) {
  let n = 0;
  for (const [id, rec] of Object.entries(chats || {})) { if (!/^[a-z0-9]{24}$/.test(id) || !rec || !Array.isArray(rec.msgs)) continue; await lcAdd(id, rec.msgs.filter((m) => m && typeof m.id === 'string')); n++; }
  return n;
}
/** Export chats: a file with every saved Guess Me chat on this phone (+ the keys to keep chatting after an import) */
export async function lcExport(extra = {}) {
  const chats = await all().catch(() => ({}));
  return new Blob([JSON.stringify({ kind: 'guessme-chats', v: 1, at: Date.now(), chats, ...extra })], { type: 'application/json' });
}
/** Import chats from such a file → how many chats */
export async function lcImport(text) {
  const j = JSON.parse(text);
  if (!j || j.kind !== 'guessme-chats' || typeof j.chats !== 'object') throw new Error('bad_file');
  let n = 0;
  for (const [id, rec] of Object.entries(j.chats)) { if (!/^[a-z0-9]{24}$/.test(id) || !rec || !Array.isArray(rec.msgs)) continue; await lcAdd(id, rec.msgs.filter((m) => m && typeof m.id === 'string').map((m) => ({ id: m.id, mine: !!m.mine, text: typeof m.text === 'string' ? m.text.slice(0, 2000) : undefined, sticker: m.sticker, at: Number(m.at) || 0, seq: Number(m.seq) || 0 }))); n++; }
  return { n, keys: j.keys || null };
}
