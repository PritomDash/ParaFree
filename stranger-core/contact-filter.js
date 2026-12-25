// Stranger — the contact-sharing filter (random 1-to-1 chats and public group chats only; friend chats and private
// groups are NOT filtered). Runs on the sender's device before sending AND on the server (same file: the app's copy
// stranger/js/contact-filter.js must stay byte-identical — a test checks it).
// Blocks phone numbers (English + Bangla digits, +880/880/01X), links, emails, @handles and app names / "give me your
// id" phrases as WHOLE words (English, Bangla, Banglish). Never blocks short numbers ("I'm 22", "100 taka", "2 ghonta")
// or words that merely contain those letters ("imogen" ≠ "imo"); "signal" / "snap" only as "signal app|id|number",
// "snapchat", "snap id", "sc id".

const BN_DIGITS = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
/** lower-case, NFKC, zero-width characters removed, Bangla digits → 0-9 */
export function normalize(text) {
  return String(text).normalize('NFKC').toLowerCase()
    .replace(/[\u200b-\u200f\u2060-\u206f\ufeff\u00ad]/g, '')
    .replace(/[০-৯]/g, (d) => BN_DIGITS[d]);
}

// ── phone numbers ──
// 8+ digits in a row, a single space / dot / dash / bracket / slash allowed between digits
const PHONE_RUN = /\d(?:[\s.\-()[\]_/]{0,2}\d){7,}/;
// Bangladesh prefixes: +880 / 880 followed by digits, or 013–019 followed by 3+ more digits (a number sent in parts)
const BD_PREFIX = /(?:\+\s?880|(?<!\d)880)(?:[\s.\-]?\d){4,}|(?<!\d)01[3-9](?:[\s.\-]?\d){3,}/;
const SPELLED = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  shunno: 0, sunno: 0, ek: 1, dui: 2, tin: 3, char: 4, pach: 5, panch: 5, choy: 6, chhoy: 6, sat: 7, aat: 8, noy: 9 };
export function hasPhone(text) {
  const t = normalize(text);
  if (PHONE_RUN.test(t) || BD_PREFIX.test(t)) return true;
  // spelled out: "zero one seven one …" (8+ number words / digits in a row)
  const seq = t.split(/[^a-z0-9]+/).filter(Boolean).map((w) => (w in SPELLED ? String(SPELLED[w]) : /^\d+$/.test(w) ? w : '|')).join('');
  return /\d{8,}/.test(seq);
}

// ── links, emails, handles ──
const TLDS = 'com|net|org|io|co|me|app|xyz|info|biz|ly|gg|tv|bd|in|pk|uk|us|ru|to|link|site|online|club|live|dev|ai|chat|top|vip|shop|store|page|fun|icu|cc|ws';
const LINK = new RegExp(String.raw`(https?:\/\/|www\s*\.|\b(?:wa|t|m)\.me\b|\bfb\.(?:com|me|watch)\b|\binstagram\.com\b|\bbit\.ly\b|\b[a-z0-9-]{2,}\s*(?:\.|\[\.\]|\(\.\)|\bdot\b)\s*(?:${TLDS})\b)`, 'i');
const EMAIL = /[a-z0-9._%+-]+(?:\s*(?:@|\(at\)|\[at\])\s*|\s+at\s+)[a-z0-9-]+\s*(?:\.|\(dot\)|\[dot\]|\bdot\b)\s*[a-z]{2,}/i;
const HANDLE = /(?:^|[\s(:,])@[a-z0-9_.]{2,}/i;

// ── app names and "give me your id" phrases: WHOLE words only ──
export const APP_WORDS = [
  'whatsapp', 'whatsap', 'watsap', 'watsapp', 'whatapp', 'wp', 'wapp', 'হোয়াটসঅ্যাপ', 'হোয়াটসঅ্যাপ', 'হোয়াটস্যাপ',
  'insta', 'instagram', 'ig', 'ইনস্টা', 'ইনস্টাগ্রাম',
  'facebook', 'fb', 'ফেসবুক', 'messenger', 'মেসেঞ্জার',
  'imo', 'ইমো', 'telegram', 'tg', 'টেলিগ্রাম',
  'snapchat', 'tiktok', 'tik tok', 'viber', 'discord',
];
// "signal" and "snap" are everyday words ("bad signal here", "oh snap"): only these phrases count
export const ASK_PHRASES = ['signal app', 'signal id', 'signal number', 'snap id', 'sc id', 'my id', 'amar id', 'number dao', 'number daw', 'number den', 'id dao', 'id daw', 'নাম্বার দাও', 'নাম্বার দেন', 'নম্বর দাও', 'আইডি দাও'];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
const WHOLE = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])(${[...APP_WORDS, ...ASK_PHRASES].map(esc).join('|')})(?![\\p{L}\\p{M}\\p{N}_])`, 'u');
const SQUASH_SET = new Set(APP_WORDS.filter((w) => /^[a-z]+$/.test(w) && w.length >= 4));

/**
 * → null (fine) or why it can't be sent to a stranger: 'phone' | 'link' | 'email' | 'handle' (an @handle, an app name or an "id dao" phrase)
 * @param {string} text
 */
export function contactBlock(text) {
  const t = normalize(text);
  if (EMAIL.test(t)) return 'email';
  if (LINK.test(t)) return 'link';
  if (hasPhone(t)) return 'phone';
  if (HANDLE.test(t)) return 'handle';
  if (WHOLE.test(t)) return 'handle';
  // spelled with spaces or dots between letters: "w h a t s a p p", "i.n.s.t.a"
  for (const run of t.match(/(?:(?<![\p{L}\p{M}])\p{L}[\s.\-_*]+){3,}\p{L}(?![\p{L}\p{M}])/gu) || []) if (SQUASH_SET.has(run.replace(/[\s.\-_*]+/g, ''))) return 'handle';
  return null;
}
export const CONTACT_REASONS = ['phone', 'link', 'email', 'handle'];
/** 3 blocked attempts in one chat → the sender waits 30 s (the other person sees nothing) */
export const CONTACT_STRIKES = 3, CONTACT_COOLDOWN_MS = 30000;
