// Stranger — Groups 2.0 shared rules (worker, Oracle hub and the app use this same file; stranger/js/groups.js is a copy).
// Pure functions only: names, slugs, tags, the name check, search (Bangla + Banglish + English, typo-tolerant), ranking.
import { abuseReason } from './filters.js';
import { contactBlock } from './contact-filter.js';

export const GROUP = {
  titleMax: 40,
  vibeMax: 90,
  createsPerDay: 5,            // groups one device may create in 24 h
  createsPerIpDay: 200,        // per network: Bangladeshi mobile networks put many people behind one address (per-device 5/day + the human check stop spam)
  reportsToHide: 3,            // reports from different devices within 24 h → hidden (an admin can restore)
  reportWindowMs: 24 * 3600 * 1000,
  archiveMs: 7 * 24 * 3600 * 1000,   // a public group with no messages for 7 days "rests" (off public lists; members keep it)
  backMs: 24 * 3600 * 1000,          // "🔄 Back online" after its next message, for 24 h
  publicMax: 1000,             // members of a public group
  privateMax: 50,              // members of a private group
  pinsMax: 5,                  // pinned groups on a device
  newDays: 7,                  // "✨ New" = created in the last 7 days
  realJoinMsgs: 3,             // an invited person counts once they have sent this many messages in the group
  wallGoal: 10,                // owner goal: 10 real invited joins → a custom group wallpaper
  notifyEveryMs: 20 * 1000,     // "new messages in <group>" (count + last message) to a member's open app who isn't in it: at most every 20 s
  toastEveryMs: 2 * 60 * 1000,  // …the app shows it as a toast at most every 2 minutes per group (badges + the Chat list update every time)
  pushEveryMs: 2 * 3600 * 1000, // as a push (app closed, notifications on, not muted): at most one per group per 2 hours ("আড্ডা: ৫টা নতুন মেসেজ 💬")
  quietFrom: 1, quietTo: 8,     // quiet hours, Bangladesh time: no batched or "come back" pushes; mentions/replies still arrive, silently
  reengageAwayMs: 2 * 86400000, // unread + 2 days away → one push "তোমার গ্রুপে কথা চলছে 👀", at most once every 2 days
};
/** Bangladesh hour (0–23) */
export function bdHour(now = Date.now()) { return new Date(now + 6 * 3600000).getUTCHours(); }
export function inQuietHours(now = Date.now()) { const h = bdHour(now); return h >= GROUP.quietFrom && h < GROUP.quietTo; }
/** "@SilentTiger#4821" mentions in a message → the Mask IDs it mentions (lower-case) */
export function mentionsIn(text) { const out = new Set(); for (const m of String(text || '').matchAll(/(?:^|[^\p{L}\p{M}\p{N}_])@([\p{L}\p{M}\p{N}_]{3,20})\s?#(\d{4})(?!\d)/gu)) out.add((m[1] + '#' + m[2]).toLowerCase()); return out; }
/** inviter badges (badge only — no rewards that skip any rule, never automatic messages) */
export const INVITE_BADGES = [[20, '🚀'], [5, '🔥']];
/** the start of today in Bangladesh (UTC+6, no DST) — "Active today" counts people who messaged since then */
export function bdDayStart(now = Date.now()) { const day = 86400000, off = 6 * 3600000; return Math.floor((now + off) / day) * day - off; }
export function inviteBadge(n) { for (const [min, e] of INVITE_BADGES) if ((n || 0) >= min) return { emoji: e, min }; return null; }

// filter chips (All · Active now · New are not tags)
export const TAGS = ['bangla', 'study', 'fun', 'cricket', 'latenight'];
export const TEMPLATES = [
  { id: 'adda', title: 'আড্ডা', emoji: '☕', vibe: 'যা খুশি তাই নিয়ে গল্প', tags: ['bangla', 'fun'] },
  { id: 'study', title: 'Study', emoji: '📚', vibe: 'Study together, ask doubts, stay focused', tags: ['study'] },
  { id: 'cricket', title: 'Cricket', emoji: '🏏', vibe: 'Live match talk, scores and banter', tags: ['cricket'] },
  { id: 'latenight', title: 'Late night', emoji: '🌙', vibe: 'For the ones still awake', tags: ['latenight'] },
  { id: 'confession', title: 'Confession', emoji: '🎭', vibe: 'Say what you never said out loud', tags: ['fun'] },
];
export const QUICK_EMOJI = ['💬', '☕', '📚', '🏏', '🌙', '🎭', '🎮', '🎬', '🎵', '🔥', '😂', '🥲', '🎓', '🇧🇩', '❤️', '🌸'];

// ── Bangla → Latin (Banglish) — simple and predictable, used for slugs and for matching "adda" with "আড্ডা" ──
const BN_CONS = { 'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng', 'চ': 'ch', 'ছ': 'chh', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n', 'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n',
  'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n', 'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'bh', 'ম': 'm', 'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh', 'স': 's', 'হ': 'h',
  'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y', 'ৎ': 't', 'ং': 'ng', 'ঃ': 'h', 'ঁ': '' };
const BN_VOW = { 'অ': 'o', 'আ': 'a', 'ই': 'i', 'ঈ': 'i', 'উ': 'u', 'ঊ': 'u', 'ঋ': 'ri', 'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou' };
const BN_SIGN = { 'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ri', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou' };
const BN_DIGIT = '০১২৩৪৫৬৭৮৯';
const HASANTA = '্';
export function translit(s) {
  const src = String(s || '').normalize('NFC').replace(/ড়/g, 'ড়').replace(/ঢ়/g, 'ঢ়').replace(/য়/g, 'য়');
  let out = '';
  const ch = [...src];
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i], nx = ch[i + 1];
    if (BN_CONS[c] !== undefined) {
      out += c === 'য' && ch[i - 1] === HASANTA ? 'y' : BN_CONS[c];
      // inherent vowel "o" only between consonants inside a word, and never before a sign / hasanta / word end
      if (BN_CONS[c] && /[ংঃঁৎ]/.test(c) === false && nx && BN_CONS[nx] !== undefined && !/[ংঃঁ]/.test(nx) && i + 2 < ch.length && BN_SIGN[ch[i + 2]] === undefined && ch[i + 2] !== HASANTA && /[ঀ-৿]/.test(ch[i + 2])) out += 'o';
    } else if (BN_VOW[c]) out += BN_VOW[c];
    else if (BN_SIGN[c]) out += BN_SIGN[c];
    else if (c === HASANTA || c === '়') { /* joins consonants */ }
    else if (BN_DIGIT.includes(c)) out += String(BN_DIGIT.indexOf(c));
    else out += c;
  }
  return out;
}

/** a URL slug: Latin letters/digits and "-", from any name (Bangla is transliterated; emoji dropped). Never empty. */
export function slugify(title) {
  const s = translit(title).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/g, '');
  return s || 'group';
}

// ── search: one "key" per text (lower-case Latin, Bangla transliterated, sounds folded) ──
const fold = (s) => s.replace(/ph/g, 'f').replace(/c(?=[eiy])/g, 's').replace(/ck/g, 'k').replace(/c/g, 'k').replace(/q/g, 'k').replace(/x/g, 'ks')
  .replace(/w/g, 'o').replace(/z/g, 'j').replace(/v/g, 'bh').replace(/(.)\1+/g, '$1').replace(/h(?![aeiou])/g, '').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/y/g, 'i');
export function searchKey(text) {
  const t = translit(String(text || '')).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.split(' ').filter(Boolean).map(fold).join(' ');
}
/** Damerau–Levenshtein distance (small strings) */
export function editDistance(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 3) return 9;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
const allowed = (len) => (len <= 3 ? 0 : len <= 5 ? 1 : 2);
/** how well one query word matches one name word: 3 exact, 2 prefix, 1 typo, 0 none */
function wordScore(q, w) {
  if (!q || !w) return 0;
  if (w === q) return 3;
  if (w.startsWith(q) && q.length >= 2) return 2.5;
  if (q.length >= 4 && w.includes(q)) return 2;
  const k = allowed(q.length);
  if (k && editDistance(q, w.slice(0, Math.max(q.length, Math.min(w.length, q.length + 1)))) <= k) return 1.5;
  if (k && editDistance(q, w) <= k) return 1;
  return 0;
}
/** score of a group for a query (0 = no match). g: { title, vibe, emoji, tags } */
export function matchScore(query, g) {
  const raw = String(query || '').trim();
  if (!raw) return 1;
  let score = 0;
  if (g.emoji && raw.includes(g.emoji)) score += 3;
  const qWords = searchKey(raw).split(' ').filter(Boolean);
  if (!qWords.length) return score;
  const title = searchKey(g.title).split(' ').filter(Boolean);
  const titleJoined = title.join('');
  const rest = searchKey([g.vibe || '', ...(g.tags || []).map((x) => TAG_WORDS[x] || x)].join(' ')).split(' ').filter(Boolean);
  for (const q of qWords) {
    let best = 0;
    for (const w of title) best = Math.max(best, wordScore(q, w) * 2);
    if (q.length >= 4 && titleJoined.includes(q)) best = Math.max(best, 4);
    for (const w of rest) best = Math.max(best, wordScore(q, w));
    if (!best) return 0;   // every word of the query must match somewhere
    score += best;
  }
  return score;
}
const TAG_WORDS = { bangla: 'bangla bangladesh adda', study: 'study porashona exam', fun: 'fun moja meme adda', cricket: 'cricket khela', latenight: 'late night raat ghum' };
/** search a list of public groups → the matches, best first (ties: more people active now) */
export function searchGroups(list, query, max = 30) {
  if (!String(query || '').trim()) return [];
  return list.map((g) => ({ g, s: matchScore(query, g) })).filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || (b.g.online || 0) - (a.g.online || 0) || (b.g.last || 0) - (a.g.last || 0)).slice(0, max).map((x) => x.g);
}

// ── tags (filter chips) from the name + vibe (+ a template) ──
const TAG_HINTS = {
  study: /\b(study|studies|exam|hsc|ssc|admission|varsity|university|college|class|homework|math|physics|chemistry|biology|ielts|bcs|pora|porashona|parashona)\b|পড়া|পরীক্ষা|ভার্সিটি|বিশ্ববিদ্যালয়|কলেজ|এডমিশন|ক্লাস/i,
  cricket: /\b(cricket|ipl|bpl|t20|odi|test match|tigers|wicket|batting|bowling)\b|ক্রিকেট|টাইগার|বিপিএল/i,
  latenight: /\b(late ?night|night|midnight|insomnia|sleepless|raat|rat [0-9]|3 ?am|ghum)\b|রাত|ঘুম|মাঝরাত|নির্ঘুম|ঘুমহীন/i,
  fun: /\b(fun|meme|memes|joke|jokes|adda|addah|gossip|confession|single|chill|masti|moja|timepass|random)\b|আড্ডা|মজা|মিম|কনফেশন|গল্প|সিঙ্গেল/i,
};
export function inferTags(title, vibe, template) {
  const text = (title || '') + ' ' + (vibe || '');
  const tags = new Set((TEMPLATES.find((x) => x.id === template) || {}).tags || []);
  if (/[ঀ-৿]/.test(text) || /\b(bangla|bengali|bangladesh|bd|dhaka|desh)\b/i.test(text) || text.includes('🇧🇩')) tags.add('bangla');
  for (const [tag, re] of Object.entries(TAG_HINTS)) if (re.test(text)) tags.add(tag);
  return TAGS.filter((x) => tags.has(x));
}

// ── names: only abuse / sexual / hate words, contact details and links are refused ──
export function cleanTitle(s, max = GROUP.titleMax) {
  if (typeof s !== 'string') return '';
  return s.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
/** null = fine, else why the name/description is refused: 'empty' | 'language' | 'link' | 'email' | 'phone' | 'handle' */
export function checkGroupText(text, extraTerms, { allowEmpty = false } = {}) {
  const s = String(text || '').trim();
  if (!s) return allowEmpty ? null : 'empty';
  if (abuseReason(s, extraTerms)) return 'language';
  return contactBlock(s) || null;
}
/** one emoji (a grapheme with a pictograph or a flag), else the default */
export function cleanEmoji(e, dflt = '💬') {
  if (typeof e !== 'string') return dflt;
  const s = e.trim();
  if (!s || s.length > 16) return dflt;
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment) : [s];
  if (seg.length !== 1) return dflt;
  return /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}/u.test(seg[0]) ? seg[0] : dflt;
}

// ── ranking ──
/** "🔥 Trending now": real people only — active now counts most, then messages in the last hour */
export const trendScore = (g) => (g.online || 0) * 3 + Math.min(g.msgs1h || 0, 200) / 4 + (g.joinsWeek || 0) / 20;
export function trending(list, max = 12) {
  return list.filter((g) => (g.online || 0) > 0 || (g.msgs1h || 0) > 0).sort((a, b) => trendScore(b) - trendScore(a) || (b.last || 0) - (a.last || 0)).slice(0, max);
}
export function newest(list, now = Date.now(), max = 12) {
  return list.filter((g) => now - (g.created || 0) < GROUP.newDays * 86400000).sort((a, b) => (b.created || 0) - (a.created || 0)).slice(0, max);
}
/** chip filter: 'all' | 'active' | 'new' | a tag */
export function filterGroups(list, chip, now = Date.now()) {
  if (!chip || chip === 'all') return list;
  if (chip === 'active') return list.filter((g) => (g.online || 0) > 0);
  if (chip === 'new') return list.filter((g) => now - (g.created || 0) < GROUP.newDays * 86400000);
  return list.filter((g) => (g.tags || []).includes(chip));
}
/** a unique slug: "cricket-adda", then "cricket-adda-2", … (`taken(slug)` says whether one is in use) */
export function uniqueSlug(title, taken) {
  const base = slugify(title);
  if (!taken(base)) return base;
  for (let n = 2; n < 10000; n++) if (!taken(base + '-' + n)) return base + '-' + n;
  return base + '-' + Date.now().toString(36);
}

// ── unique public group names (Phase 3): one public group per name. The name key is the slug base, so "আড্ডা", "Adda" and
// "adda!" are the same name. Existing duplicates merge into the one with the most members (the older one on a tie): the
// others leave every list and their link + socket point to the main group. Private groups never count.
export const nameKey = (title) => searchKey(String(title || '')).replace(/\s+/g, '').replace(/j/g, 'i') || slugify(title);   // sounds folded (য় → j ≈ y)
/** rows: { id, title, members, created }[] (open public groups not merged yet) → [dupId, mainId][] */
export function pickMerges(rows) {
  const by = new Map();
  for (const r of rows) { const k = nameKey(r.title); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const out = [];
  for (const list of by.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => (b.members || 0) - (a.members || 0) || (a.created || 0) - (b.created || 0));
    for (const d of list.slice(1)) out.push([d.id, list[0].id]);
  }
  return out;
}
