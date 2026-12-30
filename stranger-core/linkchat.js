// Anonymous-link chats that never disappear: every chat that starts from someone's link (or a 💌 reply / a confession
// message) is a saved conversation for BOTH sides until one of them deletes it or blocks. The server keeps only what it
// must: the two devices, the two public keys for this conversation and the messages as end-to-end-encrypted ciphertext
// (it can't read them). The visitor stays anonymous to the owner (a per-conversation alias); the owner's Mask is shown
// to the visitor. Cleanup: 90 days with no messages. Pure JS — the worker (LinkChatDO) and the hub both use it.

// MESSAGE STORAGE (Guess Me batch Part 5D): long-term history lives ON THE DEVICE (IndexedDB). The server is a temporary
// relay: each message waits for every registered "device" (each app origin on each phone is its own one: the Stranger app
// and guessme.parafree.app keep separate copies) and is deleted once all of them have it — or after SERVER_RETENTION_DAYS.
export const SERVER_RETENTION_DAYS = 4;
/** guessme.parafree.app's app ids start with "g": that site only shows Guess Me, so it only gets Guess Me pushes */
export const GM_PUSH = ['knock', 'knock_ok', 'reply', 'lmsg', 'amsg', 'gmtest', 'gmnudge'];
// Part 5C viral loop: someone who messaged a Guess Me link (and has no link of their own) gets ONE gentle reminder about
// a day later — only if they turned notifications on earlier, never twice, never if they made a link meanwhile
export const GM_NUDGE = { afterMs: 20 * 3600000 };
export const pushFor = (rep, kind) => !String(rep).startsWith('g') || GM_PUSH.includes(kind);
// a Guess Me name whose owner hasn't opened the app for NAME_RELEASE_DAYS is released (lost browser data, an old phone)
export const NAME_RELEASE_DAYS = 7;
// ⏸ automatic name release is PAUSED (2026-12-29, after the "link not active" bug): no name is released and no link turns
// inactive for being away, until the logic is proven again. Set back to true to resume.
export const NAME_RELEASE_ON = false;

/** "My anonymous link" from a settings frame → true (switch on) / false (switch off) / null (no change).
 *  The app sends its settings on every connect ("online" is in that frame), but one person has several copies of the
 *  app (stranger + guessme sites, an installed app, an old cached one) and only the copy that made the link knows about
 *  it — so a connect may switch a link ON, never OFF. Only a deliberate toggle ({ t:'settings', link:false } alone) does. */
export function linkSetting(m, on) {
  if (!m || typeof m.link !== 'boolean' || m.link === !!on) return null;
  if (!m.link && 'online' in m) return null;
  return m.link;
}
/** one app origin on one phone: a random id it keeps in its own storage (8–40 chars) */
export const okRep = (r) => typeof r === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(r);
/** a raw P-256 public key in base64url (a link chat side's key) */
export const okLcPk = (p) => typeof p === 'string' && /^[A-Za-z0-9_-]{80,100}$/.test(p);
/** new keys per conversation side per day (a cleared phone, a new install, a move): plenty for people, a cap for loops */
export const LC_REKEY_PER_DAY = 20;
export const LC = {
  retainMs: SERVER_RETENTION_DAYS * 86400000,   // an undelivered copy is dropped after this
  keepMs: 90 * 86400000,     // no message for 90 days → the conversation itself is deleted on both sides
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
