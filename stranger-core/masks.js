// Stranger — Mask IDs (anonymous identity, no login, no recovery).
// A Mask = a fun name + a 4-digit number assigned by the server, shown as "SilentTiger#4821", plus one of our own
// built-in SVG avatars and a colour. The full Mask ID is unique; the number never changes (renaming keeps it).
// Nothing personal is stored: only the Mask, the avatar choice and friend / block lists.
import { contactReason, abuseReason } from './filters.js';

export const MASK_NAME_MIN = 3, MASK_NAME_MAX = 20, MASK_RENAMES_PER_DAY = 3;

const EN_ADJ = ['Silent', 'Blue', 'Brave', 'Sunny', 'Lucky', 'Gentle', 'Curious', 'Happy', 'Clever', 'Calm', 'Bright', 'Swift',
  'Kind', 'Cosy', 'Merry', 'Witty', 'Bold', 'Chill', 'Jolly', 'Mellow', 'Breezy', 'Golden', 'Misty', 'Velvet', 'Cosmic',
  'Quiet', 'Rapid', 'Shy', 'Wild', 'Little', 'Mighty', 'Frosty', 'Rainy', 'Starry', 'Spicy', 'Sleepy', 'Lazy', 'Dreamy', 'Funky', 'Neon'];
const EN_NOUN = ['Tiger', 'Mango', 'Panda', 'Fox', 'Owl', 'Koala', 'Otter', 'Penguin', 'Rabbit', 'Dolphin', 'Falcon', 'Turtle',
  'Hedgehog', 'Parrot', 'Deer', 'Cat', 'Lion', 'Whale', 'Bee', 'Frog', 'Duck', 'Comet', 'Cloud', 'River', 'Lotus', 'Pebble',
  'Rocket', 'Pixel', 'Muffin', 'Biscuit', 'Lychee', 'Jackfruit', 'Kite', 'Lantern', 'Monsoon', 'Sparrow', 'Robin', 'Maple', 'Cactus', 'Pumpkin'];
// Bangla words in Bangla script (shown as written; filters and the uniqueness check work on them like any other name)
const BN_ADJ = ['নীল', 'চুপচাপ', 'সাহসী', 'রোদেলা', 'মিষ্টি', 'শান্ত', 'ঝলমলে', 'দুষ্টু', 'সবুজ', 'সোনালি', 'হাসিখুশি', 'নরম',
  'ছোট্ট', 'বৃষ্টিভেজা', 'তারাভরা', 'চঞ্চল'];
const BN_NOUN = ['বাঘ', 'আম', 'শালিক', 'দোয়েল', 'ইলিশ', 'কাঁঠাল', 'লিচু', 'জোনাকি', 'মেঘ', 'নদী', 'শাপলা', 'ঘুড়ি',
  'বিড়াল', 'হরিণ', 'টিয়া', 'কদম'];

/** Built-in avatars (our own SVG; the app draws them). Only the id travels; there are no photo uploads of any kind. */
export const AVATAR_IDS = [
  'cat', 'fox', 'bear', 'panda', 'rabbit', 'owl', 'frog', 'dog', 'tiger', 'lion', 'koala', 'penguin', 'mouse', 'pig', 'monkey', 'chick',
  'mask-domino', 'mask-carnival', 'ninja', 'hero', 'mask-fox', 'oni', 'robot', 'ghost', 'alien', 'pumpkin', 'star', 'cloud',
  'smile', 'wink', 'cool', 'sleepy', 'laugh', 'wow', 'love', 'nerd', 'tongue', 'calm', 'shy', 'starry',
  'cat-dance', 'cat-dance-2', 'cat-dance-3', 'cat-dance-4',
];
/** Avatar background colours (index travels). */
export const COLORS = ['#2d6a4f', '#52b788', '#f4a261', '#e76f51', '#e9c46a', '#2a9d8f', '#457b9d', '#8e7dbe', '#d977a0', '#6c757d', '#bc6c25', '#3a86ff'];

export const validAvatar = (a) => typeof a === 'string' && AVATAR_IDS.includes(a);
export const validColor = (c) => Number.isInteger(c) && c >= 0 && c < COLORS.length;

const pick = (list, rand) => list[Math.floor(rand() * list.length) % list.length];

/** A random mask name: "SilentTiger" (English) or "নীলবাঘ" (Bangla), and a random avatar + colour. */
export function randomMask(lang = 'en', rand = Math.random) {
  const bn = lang === 'bn';
  const name = bn ? pick(BN_ADJ, rand) + pick(BN_NOUN, rand) : pick(EN_ADJ, rand) + pick(EN_NOUN, rand);
  return { name, avatar: pick(AVATAR_IDS, rand), color: Math.floor(rand() * COLORS.length) % COLORS.length };
}

/** A random 4-digit number (1000–9999). */
export const randomMaskNumber = (rand = Math.random) => 1000 + (Math.floor(rand() * 9000) % 9000);

/** Case-insensitive key for uniqueness ("SilentTiger" and "silenttiger" are the same name). */
export const maskKey = (name) => String(name).normalize('NFKC').toLowerCase();

/**
 * Check a mask name a person typed. → { ok: true, name } or { ok: false, code }
 * Rules: 3–20 letters / digits / underscore (any script, Bangla included), no spaces, at most 4 digits, and the same
 * filters as messages (no links, phone numbers, emails, @handles, app ids, slurs or sexual words).
 */
export function cleanMaskName(raw, extraTerms) {
  if (typeof raw !== 'string') return { ok: false, code: 'mask_chars' };
  const name = raw.normalize('NFKC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, '');
  const len = [...name].length;
  if (len < MASK_NAME_MIN || len > MASK_NAME_MAX) return { ok: false, code: 'mask_length' };
  if (!/^[\p{L}\p{M}\p{N}_]+$/u.test(name)) return { ok: false, code: 'mask_chars' };
  if ((name.match(/\p{N}/gu) || []).length > 4) return { ok: false, code: 'mask_digits' };
  if (contactReason(name)) return { ok: false, code: 'mask_contact' };
  // also try the name split at capitals ("BigFuckFan" → "big fuck fan") so words can't hide inside CamelCase
  const spaced = name.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2').replace(/_/g, ' ');
  if (abuseReason(name, extraTerms) || abuseReason(spaced, extraTerms)) return { ok: false, code: 'mask_language' };
  return { ok: true, name };
}

export const BIO_MAX = 60;
/** A short bio (optional, up to 60 characters, one line) with the same filters as messages. → { ok, bio } or { ok: false, code } */
export function cleanBio(raw, extraTerms) {
  if (typeof raw !== 'string') return { ok: false, code: 'bio_length' };
  const bio = raw.normalize('NFKC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
  if ([...bio].length > BIO_MAX) return { ok: false, code: 'bio_length' };
  if (!bio) return { ok: true, bio: '' };
  if (contactReason(bio)) return { ok: false, code: 'mask_contact' };
  if (abuseReason(bio, extraTerms)) return { ok: false, code: 'mask_language' };
  return { ok: true, bio };
}

/** "SilentTiger" + 4821 → "SilentTiger#4821" */
export const maskId = (name, num) => `${name}#${num}`;
/** "SilentTiger#4821" → { name, num } or null */
export function parseMaskId(s) {
  if (typeof s !== 'string') return null;
  const m = s.normalize('NFKC').trim().match(/^([\p{L}\p{M}\p{N}_]{3,20})\s*#\s*(\d{4})$/u);
  return m ? { name: m[1], num: Number(m[2]) } : null;
}

/** The short, English-only link code of a Mask (/m/<code>): 6 letters/digits without look-alikes (no 0 o 1 l i). Made once,
 *  kept when the name changes. */
export const LINK_CODE_ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
export function newLinkCode() { const b = new Uint8Array(6); crypto.getRandomValues(b); return [...b].map((x) => LINK_CODE_ABC[x % LINK_CODE_ABC.length]).join(''); }
export const validLinkCode = (s) => typeof s === 'string' && /^[a-hjkmnp-z2-9]{6}$/.test(s);

// ── the personal link name (chatwithme-anonymously.parafree.app/<handle>) ──
// 1–20 English letters, digits, dot or underscore; unique (also against every short code, which is the default handle);
// change it any time, as often as you like (the old name stops working at once and is free for anyone);
// the same word filters as names. Lower-case only, so a link typed from a bio always works.
export const HANDLE_MIN = 1, HANDLE_MAX = 20;
export const LINK_HOST = 'chatwithme-anonymously.parafree.app';
const HANDLE_RESERVED = new Set(['admin', 'administrator', 'support', 'help', 'api', 'app', 'www', 'og', 'assets', 'js', 'icons', 'press',
  'brand', 'safety', 'terms', 'privacy', 'about', 'contact', 'login', 'signup', 'settings', 'null', 'undefined', 'moderator', 'mod', 'staff',
  'team', 'root', 'system', 'robots', 'sitemap', 'favicon', 'manifest', 'anonymous', 'chatwithme', 'confess', 'group', 'groups', 'chat',
  'robots.txt', 'favicon.ico', 'favicon.svg', 'manifest.webmanifest', 'sitemap.xml', 'sw.js', 'index.html', 'm', 'c', 'g', 'j', 'u']);   // paths the subdomain serves itself
// a link sits in public bios: sexual / rude words are refused even inside a longer name ("sex_chat", "hotboobs")
const HANDLE_RUDE = /sex|porn|nude|xxx|horny|fuck|pussy|boob|bitch|slut|whore|chod|khanki|randi|gandu|nangta|hotgirl|callgirl/;
export const handleShape = (s) => typeof s === 'string' && /^[a-z0-9._]{1,20}$/.test(s);
/** → { ok: true, handle } or { ok: false, code: handle_length | handle_chars | handle_reserved | handle_language | handle_contact } */
export function cleanHandle(raw, extraTerms) {
  if (typeof raw !== 'string') return { ok: false, code: 'handle_chars' };
  const h = raw.normalize('NFKC').trim().replace(/^@+/, '').toLowerCase();
  if (h.length < HANDLE_MIN || h.length > HANDLE_MAX) return { ok: false, code: 'handle_length' };
  if (!/^[a-z0-9._]+$/.test(h) || /^\.|\.$|\.\./.test(h)) return { ok: false, code: 'handle_chars' };   // (a dot at the end would fall off when an app turns it into a link)
  if (HANDLE_RESERVED.has(h) || /parafree|stranger|official|admin/.test(h)) return { ok: false, code: 'handle_reserved' };
  if ((h.match(/\d/g) || []).length > 6) return { ok: false, code: 'handle_contact' };   // no phone numbers in a link
  const spaced = h.replace(/[._]+/g, ' ');
  if (contactReason(spaced)) return { ok: false, code: 'handle_contact' };
  if (abuseReason(h, extraTerms) || abuseReason(spaced, extraTerms) || HANDLE_RUDE.test(h)) return { ok: false, code: 'handle_language' };
  return { ok: true, handle: h };
}
/** no waiting: a link name can change any time (kept so older callers still get "0 = now") */
export const handleNextAt = (_at = 0, _now = 0) => 0;
// suggestions: ONE plain word (a-z 0-9, ≤ 12) — versions of their name + cute names; the server keeps only the free ones
const HANDLE_CUTE = ['sleepypanda', 'tinymango', 'chailover', 'mooncookie', 'lazykoala', 'fuchkaqueen', 'nightowl', 'softpotato', 'jhalmuri',
  'rainyday', 'shyoctopus', 'tinytiger', 'mangomood', 'cloudnine', 'sugarcube', 'happyhippo', 'bookworm', 'starfish', 'cozycat', 'lemontea',
  'dreamybear', 'pinkpanda', 'goldfish', 'chotobird', 'mishtidoi', 'busybee', 'sunflower', 'bluewhale', 'teacup', 'misty', 'pocketmoon', 'shyduck'];
export function handleBase(raw) { return String(raw || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^\d+/, '').slice(0, 8); }
/** candidate names (not checked yet): versions of `raw` mixed with cute names; `seed` gives a new set ("🔄 আরো দেখাও") */
export function handleIdeas(raw, seed = 0) {
  const b = handleBase(raw), n = Math.abs(Number(seed) | 0), mine = [];
  if (b.length >= 2) {
    const d = String((n % 9) + 1), d2 = String(((n * 7) % 90) + 10);
    mine.push('its' + b, 'hey' + b, b + 'bd', b + b.slice(-1), 'not' + b, b + d, 'the' + b, b + 'x', b + d2, 'iam' + b, b + 'here', 'real' + b);
  }
  const cute = HANDLE_CUTE.slice(), rot = (a, k) => a.slice(k % a.length).concat(a.slice(0, k % a.length));
  const m = rot(mine, n * 2).filter((x) => x.length <= 12), c = rot(cute, n * 3);
  const out = [];
  for (let i = 0; out.length < 24 && (i < m.length || i < c.length); i++) { if (m[i]) out.push(m[i]); if (c[i]) out.push(c[i]); }
  return [...new Set(out)];
}

/** How many renames are left today, from the timestamps of past renames. */
export function renamesLeft(times, now = Date.now()) {
  const today = (times || []).filter((t) => now - t < 24 * 3600 * 1000).length;
  return Math.max(0, MASK_RENAMES_PER_DAY - today);
}
