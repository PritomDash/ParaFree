// Stranger — server-side message filters (English, Bangla and Banglish).
// Blocks: links, phone numbers, emails, @handles and "add me on <app>" contact sharing (people stay anonymous),
// profanity / sexual / hate terms, and the same message sent again and again. A blocked message is never relayed;
// only its sender gets { t: "blocked", reason }.
// The term lists are deliberately short and conservative; extra terms come from the BLOCKED_TERMS setting.
// Contact sharing (Part C) uses ./contact-filter.js and applies only to random 1-to-1 chats and public group chats.
import { contactBlock } from './contact-filter.js';

const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i', '|': 'i' };
const BN_DIGITS = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };

/** lower-case, NFKC, no zero-width characters, Bangla digits → ASCII */
export function base(text) {
  return String(text).normalize('NFKC').toLowerCase()
    .replace(/[\u200b-\u200f\u2060-\u206f\ufeff]/g, '')
    .replace(/[০-৯]/g, (d) => BN_DIGITS[d]);
}
/** letters only (leet undone, repeats ≥3 → 2), words kept apart by single spaces */
export function words(text) {
  return base(text).replace(/[0134579@$!|]/g, (c) => LEET[c] || c)
    .replace(/[^\p{L}\p{M}\s]/gu, ' ').replace(/(\p{L})\1{2,}/gu, '$1$1').replace(/\s+/g, ' ').trim();
}
/** every separator removed: "s.e x" → "sex" (catches spaced-out words) */
export function squash(text) { return words(text).replace(/\s+/g, ''); }

// ── contact details ──
const TLDS = 'com|net|org|io|co|me|app|xyz|info|biz|ly|gg|tv|bd|in|pk|uk|us|ru|to|link|site|online|club|live|dev|ai|chat|top|vip|shop|store';
const URL_RE = new RegExp(String.raw`(https?:\/\/|www\.|\b[a-z0-9-]{2,}\s*(\.|\[\.\]|\(\.\)|\bdot\b)\s*(${TLDS})\b|t\.me\/|wa\.me\/|bit\.ly)`, 'i');
const EMAIL_RE = /[a-z0-9._%+-]+\s*(@|\(at\)|\[at\]|\bat\b)\s*[a-z0-9-]+\s*(\.|\(dot\)|\[dot\]|\bdot\b)\s*[a-z]{2,}/i;
const HANDLE_RE = /(^|[\s(:])@[a-z0-9_.]{3,}/i;
const APPS = 'whats\\s*app|watsapp|imo|telegram|tele|insta(gram)?|ig|snap(chat)?|discord|facebook|fb|messenger|tiktok|tik tok|viber|signal|wechat|kik|line id|skype';
const APP_RE = new RegExp(String.raw`\b(${APPS})\b\s*(id|name|user(name)?|number|no|num|:|-|=|>|ase|e add|e knock|e nok|e msg)`, 'i');
const APP_ME_RE = new RegExp(String.raw`\b(add|follow|knock|nock|dm|text|msg|message)\s+(me|koro|koren|den|dao)\b.{0,20}\b(${APPS})\b`, 'i');

/** 8+ digits in a row (spaces, dots, dashes and + allowed between): phone numbers, also "zero one seven…" spelled out */
const SPELLED = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  shunno: 0, ek: 1, dui: 2, tin: 3, char: 4, pach: 5, choy: 6, sat: 7, at: 8, noy: 9 };
export function hasPhone(text) {
  const t = base(text);
  const digits = t.replace(/[\s.\-()+_/]/g, '');
  if (/\d{8,}/.test(digits)) return true;
  const spelled = t.split(/[^a-z]+/).map((w) => (w in SPELLED ? String(SPELLED[w]) : /^\d+$/.test(w) ? w : '|')).join('');
  return /\d{8,}/.test(spelled.replace(/\|/g, '|'));
}

export function contactReason(text) {
  const t = base(text);
  if (EMAIL_RE.test(t)) return 'email';
  if (URL_RE.test(t)) return 'link';
  if (hasPhone(t)) return 'phone';
  if (HANDLE_RE.test(t)) return 'handle';
  if (APP_RE.test(t) || APP_ME_RE.test(t)) return 'handle';
  return null;
}

// ── profanity / sexual / hate ── (whole words for Latin script; stems for Bangla script)
const EN_TERMS = [
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bitch', 'bastard', 'cunt', 'dick', 'dickhead', 'pussy', 'cock',
  'asshole', 'slut', 'whore', 'porn', 'porno', 'nude', 'nudes', 'naked', 'sexting', 'horny', 'blowjob', 'handjob',
  'boobs', 'tits', 'cum', 'jerk off', 'masturbate', 'rape', 'rapist', 'pedo', 'pedophile', 'nigger', 'nigga', 'faggot',
  'fag', 'retard', 'tranny', 'chink', 'paki', 'kike', 'spic', 'wetback', 'kill yourself', 'kys',
];
const BANGLISH_TERMS = [
  'choda', 'chudi', 'chudbo', 'chodna', 'chod', 'chudir', 'chodon', 'chudmarani', 'bokachoda', 'bokachod', 'khanki',
  'khankir', 'magi', 'magir', 'beshya', 'beshsha', 'harami', 'haramjada', 'haramzada', 'shuorer bachcha', 'shuorer bacha',
  'kuttar bachcha', 'kuttar bacha', 'gandu', 'bal chhera', 'bainchod', 'banchod', 'madarchod', 'motherchod',
  'gudmarani', 'pod mara', 'malaun',
];
const BN_STEMS = [
  'চোদ', 'চুদ', 'চুদি', 'খানকি', 'মাগি', 'মাগী', 'বেশ্যা', 'হারামি', 'হারামজাদা', 'শুয়োরের বাচ্চা', 'শুওরের বাচ্চা',
  'কুত্তার বাচ্চা', 'বোকাচোদা', 'গান্ডু', 'বাইঞ্চোদ', 'মাদারচোদ', 'ভোদা', 'পোঁদ মার', 'মালাউন',
];

function compile(list) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*');
  return new RegExp(`(?<![\\p{L}\\p{M}])(${list.map(esc).join('|')})(?![\\p{L}\\p{M}])`, 'u');
}
const LATIN_RE = compile([...EN_TERMS, ...BANGLISH_TERMS]);
const TERM_SET = new Set([...EN_TERMS, ...BANGLISH_TERMS].map((w) => w.replace(/ /g, '')));

let extraRe = null, extraKey = '';
function extra(list) {
  const key = (list || []).join('|');
  if (key !== extraKey) { extraKey = key; extraRe = list && list.length ? compile(list.map((w) => w.toLowerCase())) : null; }
  return extraRe;
}

export function abuseReason(text, extraTerms) {
  const w = words(text);
  if (LATIN_RE.test(w)) return 'language';
  // spaced-out letters ("f u c k", "s.e.x"): runs of single-letter tokens joined back together
  for (const run of w.match(/(?:(?<![\p{L}\p{M}])\p{L}(?:\s+|$)){3,}/gu) || []) if (TERM_SET.has(run.replace(/\s+/g, ''))) return 'language';
  const b = base(text).replace(/\s+/g, ' ');
  if (BN_STEMS.some((stem) => b.includes(stem))) return 'language';
  const ex = extra(extraTerms);
  if (ex && (ex.test(w) || ex.test(b))) return 'language';
  return null;
}

/** 💌 the owner's app hides flagged words (encrypted messages are filtered on the devices): each flagged word, or the
 *  words of a flagged phrase, becomes •••. → { text, hidden } (hidden: how many words were covered; the whole message is
 *  covered when it is flagged but no word on its own is — e.g. "f u c k" split over many words) */
export function maskAbuse(text, extraTerms) {
  const s = String(text == null ? '' : text);
  if (!abuseReason(s, extraTerms)) return { text: s, hidden: 0 };
  const parts = s.split(/(\s+)/), idx = [];
  for (let i = 0; i < parts.length; i += 2) if (parts[i]) idx.push(i);
  const hide = new Set();
  for (let len = 1; len <= 3; len++) {   // single words first, then the shortest phrase that is flagged on its own
    for (let a = 0; a + len <= idx.length; a++) {
      const span = idx.slice(a, a + len);
      if (span.some((i) => hide.has(i))) continue;
      if (abuseReason(span.map((i) => parts[i]).join(' '), extraTerms)) span.forEach((i) => hide.add(i));
    }
  }
  if (!hide.size) return { text: '•••', hidden: idx.length };
  for (const i of hide) parts[i] = '•'.repeat(Math.min(Math.max([...parts[i]].length, 3), 8));
  return { text: parts.join(''), hidden: hide.size };
}

/**
 * The verdict for one message: null = fine, else the reason it was blocked
 * ('link' | 'email' | 'phone' | 'handle' | 'language' | 'repeat').
 * @param {string} text
 * @param {{ recent?: { text: string, at: number }[], now?: number, extraTerms?: string[], contact?: boolean, strikes?: any }} [ctx]
 */
export function checkMessage(text, ctx = {}) {
  if (ctx.contact !== false) {   // random chats + public group chats (friend chats / private groups: contacts may be shared)
    const c = contactBlock(text);   // a blocked message is just not sent — never a cooldown or ban for it
    if (c) return c;
  }
  const a = abuseReason(text, ctx.extraTerms);
  if (a) return a;
  if (ctx.recent) {
    const now = ctx.now || Date.now(), key = repeatKey(text);
    const same = ctx.recent.filter((r) => now - r.at < 60000 && r.key === key).length;
    if (same >= 2) return 'repeat';   // the third identical message within a minute
  }
  return null;
}

/** What counts as "the same message": the whole text, case and punctuation ignored — numbers and words kept
 *  ("message 7" and "message 9" are different; an earlier version dropped digits and blocked them as repeats). */
export const repeatKey = (text) => base(text).replace(/[\s\p{P}\p{S}]+/gu, ' ').trim() || base(text);

/** Remember a sent message for the repeat check (keeps the last 10, one minute). */
export function remember(recent, text, now = Date.now()) {
  recent.push({ key: repeatKey(text), at: now });
  while (recent.length > 10 || (recent.length && now - recent[0].at > 60000)) recent.shift();
  return recent;
}
