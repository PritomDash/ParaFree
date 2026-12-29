// Stranger — the contact-sharing filter (random 1-to-1 chats and public group chats only; friend chats and private
// groups are NOT filtered). Runs on the sender's device before sending AND on the server (same file: the app's copy
// stranger/js/contact-filter.js must stay byte-identical — a test checks it).
// A blocked message is simply not sent (the note under the box says why) — there is NO cooldown or ban for it.
// Rules (v2, Dec 2026 — after a false positive on a message about groups):
//   • always allowed: our own links (twostrangerbd.parafree.app incl. /g/ /j/ /i/, parafree.app) and words like "group",
//     "গ্রুপ", "join", "link" on their own; a sentence that ends with "." before a word that is also a domain ending
//     ("aso. link", "koro. app") is NOT a link — a link needs the dot attached ("abc.com") or written out ("abc dot com")
//   • phone numbers: 10+ digits (separators allowed), or a Bangladesh mobile (01[3-9] + 8 digits, +880 / 880 …) —
//     never dates, times, prices or years
//   • app names (ig, fb, wp, tg, imo, snap, insta, whatsapp …) and "id" only when clearly about contact: next to a
//     number / handle / link, or in a phrase like "amar ig", "id dao", "ig te aso", "wp number", "fb id" — never alone,
//     never inside another word ("big", "wpm", "id card", "fb te post dekhlam" pass)
//   • emails and @handles (but an @mention of a Mask ID, "@SilentTiger#4821", is fine)

const BN_DIGITS = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
/** lower-case, NFKC, zero-width characters removed, Bangla digits → 0-9 */
export function normalize(text) {
  return String(text).normalize('NFKC').toLowerCase()
    .replace(/[\u200b-\u200f\u2060-\u206f\ufeff\u00ad]/g, '')
    .replace(/[০-৯]/g, (d) => BN_DIGITS[d]);
}

// ── our own links: always fine (group invites must work in every chat) ──
const OWN_LINK = /(?:https?:\/\/)?(?:www\.)?(?:stranger\.)?parafree\.app(?:\/[^\s]*)?/gi;
// @mentions of a Mask ID ("@SilentTiger#4821") are how people mention each other in groups: never a social-media handle
const MASK_MENTION = /@[\p{L}\p{M}\p{N}_]{3,20}\s?#\d{4}(?!\d)/gu;
const stripOwn = (t) => t.replace(OWN_LINK, ' ').replace(MASK_MENTION, ' ');

// ── phone numbers ──
const SEP = '[\\s.\\-()]{0,2}';
// a Bangladesh mobile number: 01[3-9] + 8 digits, optionally +880 / 880 / 88 before the 0 (separators allowed)
const BD_MOBILE = new RegExp(`(?<!\\d)(?:\\+?${SEP}88${SEP})?0${SEP}1${SEP}[3-9](?:${SEP}\\d){8}(?!\\d)`);
// any other number with 10+ digits, at most one separator between digits (and no ":" — never times)
const LONG_NUM = /(?<![\d:])\+?\d(?:[\s.\-()]?\d){9,}(?![\d:])/;
const SPELLED = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  shunno: 0, sunno: 0, ek: 1, dui: 2, tin: 3, char: 4, pach: 5, panch: 5, choy: 6, chhoy: 6, sat: 7, aat: 8, noy: 9 };
function phoneMatch(t) {
  for (const re of [BD_MOBILE, LONG_NUM]) {
    const m = t.match(re);
    if (!m) continue;
    const digits = m[0].replace(/\D/g, '');
    // dates written as digits ("2025-12-26", "26.12.2025 to 31.12.2025") and plain year lists are not phone numbers
    if (/^(19|20)\d{2}(19|20)\d{2}$/.test(digits) || /^(\d{1,2}[.\-/]\d{1,2}[.\-/](19|20)\d{2}\s*)+$/.test(m[0].trim())) continue;
    if (re === LONG_NUM && /^(\d{1,3}(?:[,]\d{3})+|\d+\.\d{1,2})$/.test(m[0].trim())) continue;   // prices
    return m[0].trim();
  }
  // spelled out: "zero one seven one …" (10+ number words / digits in a row)
  const words = t.split(/[^a-z0-9]+/).filter(Boolean);
  let run = [];
  for (const w of words) {
    if (w in SPELLED || /^\d$/.test(w)) { run.push(w); if (run.length >= 10) return run.join(' '); } else run = [];
  }
  return null;
}
export function hasPhone(text) { return !!phoneMatch(stripOwn(normalize(text))); }

// ── links, emails, handles ──
const TLDS = 'com|net|org|io|co|me|app|xyz|info|biz|ly|gg|tv|bd|in|pk|uk|us|ru|to|link|site|online|club|live|dev|ai|chat|top|vip|shop|store|page|fun|icu|cc|ws';
// a link: a scheme, "www.", a known short-link host, or a name with the dot ATTACHED to a domain ending ("abc.com",
// "abc.com.bd") — or the dot written out ("abc dot com", "abc[.]com"). "aso. link" (a sentence ending) is not a link.
const LINK = new RegExp(String.raw`(https?:\/\/\S+|www\s*\.\s*\S+|\b(?:wa|t|m)\.me\/?\S*|\bfb\.(?:com|me|watch)\S*|\binstagram\.com\S*|\bbit\.ly\S*|\b[a-z0-9][a-z0-9-]{1,}(?:\.|\[\.\]|\(\.\)|\[dot\]|\(dot\))(?:${TLDS})\b(?:\/\S*)?|\b(?!(?:the|and|for|our|its|this|that|an?)\s)[a-z0-9][a-z0-9-]{2,}\s+dot\s+(?:${TLDS})\b)`, 'i');
const EMAIL = new RegExp(String.raw`[a-z0-9._%+-]+(?:\s*(?:@|\(at\)|\[at\])\s*)[a-z0-9-]+\s*(?:\.|\(dot\)|\[dot\]|\s+dot\s+)\s*[a-z]{2,}|[a-z0-9._%+-]+\s+at\s+[a-z0-9-]+\s+dot\s+(?:${TLDS})\b`, 'i');
const HANDLE = /(?:^|[\s(:,])@[a-z0-9_.]{3,}/i;

// ── app names + contact intent ──
const L = '(?<![\\p{L}\\p{M}\\p{N}_])', R = '(?![\\p{L}\\p{M}\\p{N}_])';
const APPS = ['whatsapp', 'whatsap', 'watsap', 'watsapp', 'whatapp', 'wp', 'wapp', 'হোয়াটসঅ্যাপ', 'হোয়াটসঅ্যাপ', 'হোয়াটস্যাপ',
  'insta', 'instagram', 'ig', 'ইনস্টা', 'ইনস্টাগ্রাম', 'facebook', 'fb', 'ফেসবুক', 'messenger', 'মেসেঞ্জার', 'imo', 'ইমো',
  'telegram', 'tg', 'টেলিগ্রাম', 'snapchat', 'snap', 'sc', 'tiktok', 'viber', 'discord', 'signal'];
export const APP_WORDS = APPS;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
const APP = `(?:${APPS.map(esc).join('|')})`;
// "fb id", "ig: ...", "wp number", "ig te aso", "imo te knock", "insta username", "snap id"
const AFTER = '(?:id|i\\.d|আইডি|number|num|nmbr|no\\.?|nambar|নাম্বার|নম্বর|username|user\\s*name|handle|link|লিংক|dao|daw|den|din|deo|দাও|দেন|দিন|[:=>]|(?:e|te|এ|তে)\\s+(?:aso|asho|ashen|ashun|ay|aye|add|knock|nok|nock|msg|message|text|dm|kotha|নক|আসো|আসেন|এড|অ্যাড|মেসেজ))';
const APP_INTENT = new RegExp(`${L}${APP}\\s*${AFTER}${R}`, 'iu');
// "amar ig", "my wp", "আমার ফেসবুক", "amar id" (not "amar id card"), "amr number"
const MINE = new RegExp(`${L}(?:amar|amr|my|আমার|amake|আমাকে)\\s+(?:${APPS.map(esc).join('|')}|id|আইডি|number|nambar|নাম্বার|নম্বর)${R}(?!\\s*(?:card|kard|কার্ড|card\\b))`, 'iu');
// "id dao", "number den", "নাম্বার দাও", "add me on ig", "knock koro fb te"
const ASK = new RegExp(`${L}(?:(?:id|আইডি|number|nambar|নাম্বার|নম্বর)\\s+(?:dao|daw|den|din|diba|diben|dite\\s+paro|দাও|দেন|দিন|দিবা)|(?:add|follow|knock|nock|nok|dm|text|msg|message)\\s+(?:me|koro|koren|den|dao|diyo|করো|দাও)\\b.{0,20}${APP})${R}`, 'iu');
// an app name right next to a handle / number / link is contact sharing too ("ig sakib_22", "wp 0171…")
const APP_NEAR = new RegExp(`${L}${APP}\\s*[:\\-]?\\s+@?(?:(?=[a-z0-9_.]*[a-z])(?=[a-z0-9_.]*\\d)[a-z0-9_.]{4,}|[a-z0-9]+_[a-z0-9_.]+|\\d{6,})${R}`, 'iu');
const SQUASH_SET = new Set(APPS.filter((w) => /^[a-z]+$/.test(w) && w.length >= 5));

/**
 * → null (fine) or { reason, match, rule }: reason 'phone' | 'link' | 'email' | 'handle'; match = the part that looks like a
 *   contact (shown to the sender: "this looks like a contact/link: '…'"); rule = which rule (for "This is wrong? Tell us")
 * @param {string} text
 */
export function contactMatch(text) {
  const t = stripOwn(normalize(text));
  let m;
  if ((m = t.match(EMAIL))) return { reason: 'email', match: m[0].trim(), rule: 'email' };
  if ((m = t.match(LINK))) return { reason: 'link', match: m[0].trim(), rule: 'link' };
  const p = phoneMatch(t);
  if (p) return { reason: 'phone', match: p, rule: 'phone' };
  if ((m = t.match(HANDLE))) return { reason: 'handle', match: m[0].trim(), rule: 'at_handle' };
  for (const [re, rule] of [[APP_INTENT, 'app_intent'], [MINE, 'my_app'], [ASK, 'ask_contact'], [APP_NEAR, 'app_near_handle']]) if ((m = t.match(re))) return { reason: 'handle', match: m[0].trim(), rule };
  // an app name spelled with spaces or dots between letters ("w h a t s a p p", "i.n.s.t.a.g.r.a.m"): only done to dodge
  for (const run of t.match(/(?:(?<![\p{L}\p{M}])\p{L}[\s.\-_*]+){3,}\p{L}(?![\p{L}\p{M}])/gu) || []) if ([...SQUASH_SET].some((w) => run.replace(/[\s.\-_*]+/g, '').startsWith(w))) return { reason: 'handle', match: run, rule: 'spaced_app' };
  return null;
}
/** → null (fine) or the reason: 'phone' | 'link' | 'email' | 'handle' */
export function contactBlock(text) { const m = contactMatch(text); return m ? m.reason : null; }
export const CONTACT_REASONS = ['phone', 'link', 'email', 'handle'];
export const CONTACT_RULES = ['email', 'link', 'phone', 'at_handle', 'app_intent', 'my_app', 'ask_contact', 'app_near_handle', 'spaced_app'];
/** what "This is wrong? Tell us" sends: the rule and the matched part with every digit masked — never the message, never who */
export function feedbackPattern(m) { return m ? { rule: m.rule, match: String(m.match).slice(0, 40).replace(/\d/g, '#') } : null; }
