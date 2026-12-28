// Anonymous-link chats that never disappear: every chat that starts from someone's link (or a 💌 reply / a confession
// message) is a saved conversation for BOTH sides until one of them deletes it or blocks. The server keeps only what it
// must: the two devices, the two public keys for this conversation and the messages as end-to-end-encrypted ciphertext
// (it can't read them). The visitor stays anonymous to the owner (a per-conversation alias); the owner's Mask is shown
// to the visitor. Cleanup: 90 days with no messages. Pure JS — the worker (LinkChatDO) and the hub both use it.

export const LC = {
  keepMs: 90 * 86400000,     // no message for 90 days → deleted on both sides
  histMax: 1000,             // the newest 1000 messages are kept
  histSend: 300,             // sent on open (the newest)
  eMax: 3600,                // one encrypted message (base64; a client frame is at most 4 KB)
  perMin: 30,                // messages a minute per side
  listMax: 200,              // conversations in one person's list
};
export const okLcId = (id) => typeof id === 'string' && /^[a-z0-9]{24}$/.test(id);
/** an encrypted message as it arrives from the app → stored shape, or null */
export function cleanLcMsg(m) {
  if (!m || typeof m.e !== 'string' || !m.e || m.e.length > LC.eMax || !/^[A-Za-z0-9_-]+$/.test(m.e)) return null;
  if (!Number.isSafeInteger(m.n) || m.n <= 0) return null;
  if (typeof m.s !== 'string' || !/^[A-Za-z0-9_-]{16,32}$/.test(m.s)) return null;
  const id = typeof m.id === 'string' && /^[A-Za-z0-9_-]{4,40}$/.test(m.id) ? m.id : null;
  if (!id) return null;
  return { id, e: m.e, n: m.n, s: m.s };
}
// the visitor's name in the owner's list: "বেনামি <animal>" — from the conversation id, the same on every device
export const LC_ALIAS = {
  bn: ['প্যাঁচা', 'শিয়াল', 'বিড়াল', 'খরগোশ', 'হরিণ', 'ময়না', 'টিয়া', 'দোয়েল', 'কাঠবিড়ালি', 'পান্ডা', 'বাঘ', 'হাতি', 'ডলফিন', 'প্রজাপতি', 'জোনাকি', 'চড়ুই', 'মাছরাঙা', 'কচ্ছপ', 'ময়ূর', 'বক'],
  en: ['Owl', 'Fox', 'Cat', 'Rabbit', 'Deer', 'Myna', 'Parrot', 'Magpie', 'Squirrel', 'Panda', 'Tiger', 'Elephant', 'Dolphin', 'Butterfly', 'Firefly', 'Sparrow', 'Kingfisher', 'Turtle', 'Peacock', 'Heron'],
};
export function lcAliasIndex(id) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % LC_ALIAS.en.length; }
export const lcAlias = (id, lang = 'bn') => (lang === 'bn' ? 'বেনামি ' + LC_ALIAS.bn[lcAliasIndex(id)] : 'Anonymous ' + LC_ALIAS.en[lcAliasIndex(id)]);
