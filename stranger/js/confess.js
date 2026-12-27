// মাঝরাতের কনফেশন — the /confess page (full screen, part of the app: same Mask, same session). One shared wall of poster
// cards; posting only 12:00:00–12:30:00 AM Bangladesh time (the server decides); outside it the editor saves a DRAFT on
// this device — nothing is ever posted automatically. Text only.
// Loaded on demand by app.js: openConfess(ctx) → { close }. Nothing here ever shows who wrote what.
import { bdMsOfDay, selfHarm, checkConfessText, nameWarning, CONFESS } from './confess-core.js';
import { qrMatrix } from './qr.js';
import { CATEGORIES } from './emoji.js';

const WIN = 30 * 60000, DAY = 86400000, SOON = (23 * 60 + 45) * 60000;
export const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
const two = (n) => bn(String(n).padStart(2, '0'));
/** 'open' 12:00–12:30 · 'soon' 11:45–11:59 PM · 'closed' otherwise (Bangladesh time) */
export function phase(t) { const m = bdMsOfDay(t); return m <= WIN ? 'open' : m >= SOON ? 'soon' : 'closed'; }
export const leftOpen = (t) => Math.max(0, WIN - bdMsOfDay(t));
export const toMidnight = (t) => DAY - bdMsOfDay(t);
export const hms = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]; };
export const mmss = (ms) => { const [h, m, s] = hms(ms); return two(h * 60 + m) + ':' + two(s); };
export const hhmmss = (ms) => { const [h, m, s] = hms(ms); return two(h) + ':' + two(m) + ':' + two(s); };
export const inWords = (ms) => { const [h, m] = hms(ms); return h ? bn(h) + ' ঘণ্টা ' + bn(m) + ' মিনিট' : bn(Math.max(1, m)) + ' মিনিট'; };

export const TPL = { rain: ['বৃষ্টির রাত', '🌧️'], love: ['গোপন ভালোবাসা', '💗'], regret: ['অনুশোচনা', '🕯️'], dream: ['স্বপ্ন', '✨'], funny: ['হাসির কথা', '😂'], friend: ['বন্ধুত্ব', '🤝'] };
const RX = [['hug', '🫂', 'পাশে আছি'], ['love', '❤️', ''], ['sad', '😢', ''], ['haha', '😂', ''], ['fire', '🔥', '']];
const QUICK_EMOJI = ['😭', '🥲', '💔', '❤️', '🙂', '😂', '🌧️', '🌙', '✨', '🫂', '🙏', '🔥'];
const QUICK_COMMENTS = ['🫂 তুমি একা না', 'তোমার কথা বুঝলাম', 'সব ঠিক হয়ে যাবে 💚'];
const REPORTS = [['identity', 'নাম/পরিচয় প্রকাশ'], ['harass', 'হয়রানি'], ['sexual', 'অশ্লীল'], ['spam', 'স্প্যাম'], ['other', 'অন্যান্য']];
// shown only while fewer than 6 real posters exist: a clear "উদাহরণ" badge, no alias, no working buttons, never counted
const EXAMPLES = [
  { tpl: 'love', size: 22, text: '৩ বছর ধরে একজনকে প্রতিদিন "শুভ সকাল" লিখি, আর পাঠাই না। আজ এখানে লিখলাম, অন্তত কেউ তো পড়লো। 🥲' },
  { tpl: 'funny', size: 22, text: 'ক্লাসে ঘুমিয়ে পড়ে স্যারের প্রশ্নে "জি আম্মু" বলে ফেলছিলাম। পুরো ক্লাস এখনো আমাকে সেটা মনে করিয়ে দেয় 😂' },
  { tpl: 'regret', size: 20, text: 'আব্বুর সাথে শেষ কথাটা ছিল রাগ করে। এখন প্রতিদিন মনে হয় যদি একবার "সরি" বলতে পারতাম।' },
  { tpl: 'rain', size: 20, text: 'সবাই ভাবে আমি অনেক হাসিখুশি মানুষ। আসলে রাতে বালিশে মুখ চেপে কাঁদি, যাতে কেউ শুনতে না পায়।' },
  { tpl: 'dream', size: 22, text: 'আমি গোপনে গান লিখি। একদিন নিজের গান স্টেজে গাইবো, এই স্বপ্নটা কাউকে বলি নাই আজ পর্যন্ত। 🎸' },
  { tpl: 'friend', size: 22, text: 'স্কুলের বেস্ট ফ্রেন্ডের সাথে ৫ বছর কথা নাই। কে আগে ভুল করেছিল ভুলে গেছি, কিন্তু ওকে ভুলি নাই।' },
  { tpl: 'funny', size: 22, text: 'মা ভাবে আমি রাত জেগে পড়ি। আসলে রাত ৩টা পর্যন্ত বিড়ালের ভিডিও দেখি 🐱' },
].map((p, i) => ({ ...p, id: 'ex' + i, example: true }));
const ERR = {
  phone: 'ফোন নম্বর দেওয়া যাবে না 🙅', link: 'লিংক দেওয়া যাবে না 🙅', email: 'ইমেইল দেওয়া যাবে না 🙅', handle: '@আইডি বা সোশ্যাল আইডি দেওয়া যাবে না 🙅',
  language: 'এই শব্দগুলো এখানে চলবে না 🙏', long: 'সর্বোচ্চ ৪০০ অক্ষর', limit: 'আজ রাতে ২টা কনফেশন হয়ে গেছে 🌙', closed: 'এখন পোস্টের সময় নেই — লিখে রাখো, রাত ১২টায় পোস্ট হবে',
  slow_down: 'একটু আস্তে 🙏', gentle: 'এই কনফেশনে একটু নরম করে লেখো 💚', gone: 'এটা আর নেই', threads_full: 'এই কনফেশনে আর মেসেজ নেওয়া হচ্ছে না', empty: 'কিছু লেখো',
};
const errText = (r) => (r && (ERR[r.reason] || ERR[r.error])) || 'সংযোগে সমস্যা, আবার চেষ্টা করো';
const EX_TOAST = 'উদাহরণ — আজ রাতে আসল কনফেশন আসবে';

const el = (tag, a = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a || {})) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
};

function loadAssets() {
  if (!document.getElementById('cf-css')) {
    const base = new URL('../assets/confess.css', import.meta.url).href;
    document.head.append(el('link', { id: 'cf-css', rel: 'stylesheet', href: base }));
    document.head.append(el('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Serif+Bengali:wght@500;700&display=swap' }));
  }
}

/**
 * @param {{ api: (op: string, body?: object) => Promise<any>, ga: Function, toast: (s: string, ms?: number) => void, back: () => void,
 *           knock: (postId: string) => void, remind: () => Promise<boolean>, source: string, at?: () => number }} ctx
 */
const DRAFT_K = 'stranger_cf_draft', DRAFT_MS = 7 * 86400000;
/** the draft (this device only): { tpl, size, text, allow, at } — the writer posts it themselves at 12 */
export function getDraft() { try { const d = JSON.parse(localStorage.getItem(DRAFT_K) || 'null'); return d && d.text && Date.now() - (d.at || 0) < DRAFT_MS ? d : null; } catch (_) { return null; } }
export function setDraft(d) { try { if (d) localStorage.setItem(DRAFT_K, JSON.stringify({ ...d, at: Date.now() })); else localStorage.removeItem(DRAFT_K); } catch (_) {} }
const WRITE_LINE = 'এখন লিখে রাখো, রাত ১২টায় এসে পোস্ট করো';
export function openConfess(ctx) {
  loadAssets();
  let skew = 0, data = { posts: [], real: 0, left: 2 }, filter = 'all', ph = '', closed = false, editorOpen = null;
  const now = () => (ctx.at ? ctx.at() : Date.now()) + skew;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── frame ──
  const sky = el('div', { class: 'cf-sky', 'aria-hidden': 'true' });   // subtle night sky (no moon over the content)
  for (let i = 0; i < 36; i++) sky.append(el('i', { class: 'cf-star', style: { left: Math.random() * 100 + '%', top: Math.random() * 70 + '%', animationDelay: (Math.random() * 3).toFixed(2) + 's', opacity: (0.3 + Math.random() * 0.7).toFixed(2) } }));
  const pillTxt = el('span', { class: 'cf-pill-t' }), pill = el('button', { type: 'button', class: 'cf-pill', role: 'timer', 'aria-label': 'পোস্ট করার নিয়ম', onclick: () => rulesSheet() }, el('span', { class: 'cf-dot' }), pillTxt);
  const head = el('header', { class: 'cf-head' }, el('div', { class: 'cf-hd' },
    el('button', { type: 'button', class: 'cf-back', 'aria-label': 'ফিরে যাও', text: '←', onclick: () => ctx.back() }),
    el('div', { class: 'cf-ttl' }, el('b', { text: '🌙 মাঝরাতের কনফেশন' })), pill));
  const h1 = el('h1', { class: 'cf-h1' });
  const lock = el('p', { class: 'cf-lock' }, el('span', { class: 'cf-lock-i', text: '🔒' }), el('span', {}, el('b', { text: 'বেনামে পোস্ট। ' }), 'তোমার নাম, ছবি বা আইডি কেউ কখনো দেখবে না — কেউ জানবে না এটা তুমি।'));
  const sL = el('span', { class: 'cf-sl' }), sX = el('span', { class: 'cf-sx' }), sD = el('div', { class: 'cf-sd' }), sP = el('i');
  const strip = el('div', { class: 'cf-strip' }, el('div', {}, sL, sX), sD, el('div', { class: 'cf-sbar' }, sP));
  const sched = el('button', { type: 'button', class: 'cf-sched', hidden: true, onclick: () => openEditor() });   // 📝 my saved draft
  // first visit only: one slim dismissible strip (the full story lives in the "কী এটা?" sheet)
  const INFO_K = 'stranger_cf_info_off';
  const info = el('div', { class: 'cf-info', role: 'note', hidden: !!localStorage.getItem(INFO_K) },
    el('span', { class: 'cf-info-t', text: '🔒 বেনামে পোস্ট · রাত ১২:০০–১২:৩০ পোস্ট করা যায়' }),
    el('button', { type: 'button', class: 'cf-link', text: 'কী এটা?', onclick: () => whatSheet() }),
    el('button', { type: 'button', class: 'cf-info-x', 'aria-label': 'বন্ধ করো', text: '✕', onclick: () => { try { localStorage.setItem(INFO_K, '1'); } catch (_) {} info.remove(); } }));
  const hero = el('div', { class: 'cf-top' }, info, sched);
  const chips = el('div', { class: 'cf-filters', role: 'tablist', 'aria-label': 'ধরন' });
  const note = el('p', { class: 'cf-note', hidden: true, text: 'নিচের "উদাহরণ" পোস্টারগুলো শুধু দেখানোর জন্য লেখা — আসল মানুষের কনফেশন না। আজ রাতে আসল কনফেশন আসবে।' });
  const empty = el('div', { class: 'cf-empty', hidden: true }, el('b', { text: 'আজ রাতে প্রথম কনফেশনটা তুমিই দাও 🌙' }),
    el('button', { type: 'button', class: 'cf-ghost', text: '🔔 ১২টায় মনে করিয়ে দাও', onclick: () => remind() }));
  const fresh = el('button', { type: 'button', class: 'cf-fresh', hidden: true, text: 'নতুন কনফেশন এসেছে · দেখো ↑', onclick: () => load(true) });
  const wall = el('main', { class: 'cf-wall', 'aria-live': 'polite' });
  const fab = el('button', { type: 'button', class: 'cf-fab', text: '✍️ কনফেস করো', onclick: () => openEditor() });
  const more = el('div', { class: 'cf-more-s', 'aria-hidden': 'true' });   // infinite scroll: the sentinel + skeletons
  // outside 12:00–12:30: a smaller "📝 ড্রাফট লেখো" in the same spot (drafts stay on this device)
  const closedBar = el('button', { type: 'button', class: 'cf-fab cf-fab-sm', hidden: true, title: WRITE_LINE, 'aria-label': 'ড্রাফট লেখো — ' + WRITE_LINE, text: '📝 ড্রাফট লেখো', onclick: () => openEditor() });
  const pull = el('div', { class: 'cf-pull', 'aria-hidden': 'true', text: '↻' });
  const scroll = el('div', { class: 'cf-scroll' }, pull, hero, chips, note, empty, fresh, wall, more);
  const root = el('div', { class: 'cf', role: 'main', 'aria-label': 'মাঝরাতের কনফেশন' }, sky, head, scroll, fab, closedBar);
  document.body.append(root);
  document.documentElement.classList.add('cf-on');

  chips.append(...[['all', 'সব']].concat(Object.entries(TPL).map(([k, v]) => [k, v[1] + ' ' + v[0]])).map(([k, l]) =>
    el('button', { type: 'button', class: 'cf-chip' + (k === 'all' ? ' on' : ''), role: 'tab', 'aria-selected': String(k === 'all'), 'data-f': k, text: l, onclick: (e) => {
      filter = k; chips.querySelectorAll('.cf-chip').forEach((c) => { c.classList.toggle('on', c === e.currentTarget); c.setAttribute('aria-selected', String(c === e.currentTarget)); }); render(); } })));

  // ── the clock: header pill, strip, headline, button vs closed bar ──
  function box(t) { return el('span', { class: 'cf-box', text: t }); }
  function tick() {
    const t = now(), p = phase(t);
    if (p !== ph) {
      ph = p;
      h1.textContent = '';
      if (p === 'open') h1.append('যা কাউকে বলা হয়নি,', el('br'), el('span', { text: 'আজ রাতে বলে ফেলো।' }));
      else h1.append('আজকের কনফেশন শেষ,', el('br'), el('span', { text: 'কাল রাত ১২টায় আবার।' }));
      fab.hidden = p !== 'open'; closedBar.hidden = p === 'open';
      root.classList.toggle('is-open', p === 'open');
      if (editorOpen) editorOpen.retitle();   // 12:00 → the button says post; 12:30 → back to draft
      drawDraft();
      closed = p !== 'open';
      load(false);
    }
    sD.textContent = '';
    if (p === 'open') {
      const left = leftOpen(t), [hh, m, s] = hms(left);
      pillTxt.textContent = 'লেখা চলছে · ' + mmss(left);
      const last5 = left <= 5 * 60000;
      sL.textContent = last5 ? '🔥 শেষ ৫ মিনিট' : '⏳ পোস্ট করার সময় বাকি';
      sL.classList.toggle('hot', last5); pill.classList.toggle('hot', last5);
      sX.textContent = 'শুধু রাত ১২:০০ থেকে ১২:৩০ পর্যন্ত পোস্ট করা যাবে। ১২:৩০-এর পর আর পোস্ট করা যাবে না।';
      sD.append(box(two(hh * 60 + m)), el('span', { class: 'cf-colon', text: ':' }), box(two(s)));
      sP.style.width = (left / WIN * 100).toFixed(2) + '%';
    } else {
      const to = toMidnight(t), [hh, m, s] = hms(to);
      pillTxt.textContent = p === 'soon' ? 'শুরু হতে ' + mmss(to) : 'পোস্ট বন্ধ · ' + hhmmss(to);
      sL.classList.remove('hot'); pill.classList.remove('hot');
      sL.textContent = p === 'soon' ? '🌙 একটু পরেই শুরু' : '🔒 আজকের পোস্ট করা বন্ধ';
      sX.textContent = 'কাল রাত ১২টায় আবার খুলবে · ' + WRITE_LINE;
      sD.append(box(two(hh)), el('span', { class: 'cf-colon', text: ':' }), box(two(m)), el('span', { class: 'cf-colon', text: ':' }), box(two(s)));
      sP.style.width = ((1 - to / (DAY - WIN)) * 100).toFixed(2) + '%';
    }
    root.classList.toggle('is-soon', p === 'soon');
  }

  // ── posters ──
  function poster(p, big) {
    const t = TPL[p.tpl] || TPL.rain;
    const tags = el('div', { class: 'cf-tags' }, el('span', { class: 'cf-tag', text: t[1] + ' ' + t[0] }),
      p.example ? el('span', { class: 'cf-tag cf-ex', text: 'উদাহরণ' }) : null,
      p.isNew ? el('span', { class: 'cf-tag cf-new', text: 'নতুন' }) : null,
      p.yours ? el('span', { class: 'cf-tag cf-yours', text: 'তোমার' }) : null);
    const ago = p.at ? Math.max(0, Math.round((now() - p.at) / 60000)) : 0;
    const who = p.example ? null : el('div', { class: 'cf-who', text: '— ' + (p.alias || 'তোমার মাস্ক নাম') + ' · ' + (ago ? (ago >= 60 ? bn(Math.floor(ago / 60)) + ' ঘণ্টা আগে' : bn(ago) + ' মিনিট আগে') : 'এইমাত্র') });
    return el('div', { class: 'cf-poster t-' + p.tpl }, tags, el('span', { class: 'cf-deco', 'aria-hidden': 'true', text: t[1] }),
      el('div', { class: 'cf-q', style: { fontSize: (big ? p.size + 2 : p.size) + 'px' }, text: p.text }), who);
  }
  function bar(p, full) {
    const c = p.counts || {}, mine = p.mine || {};
    if (!full) {   // the feed: one compact row — 🫂 ❤️ 😢 😂 🔥 · [আমিও 🙋 342] · 💬 · ↗️
      const rx = RX.map(([k, e, l]) => el('button', { type: 'button', class: 'cf-rx' + (mine[k] ? ' on' : ''), 'data-r': k, 'aria-pressed': String(!!mine[k]), 'aria-label': (l || e) + ' ' + (c[k] || 0),
        onclick: (ev) => { ev.stopPropagation(); react(p, k); } }, el('span', { class: 'cf-e', text: e }), c[k] ? el('span', { class: 'cf-n', text: bn(c[k]) }) : null));
      return el('div', { class: 'cf-row' }, ...rx,
        el('button', { type: 'button', class: 'cf-amio cf-amio-s' + (mine.amio ? ' on' : ''), 'aria-pressed': String(!!mine.amio), 'aria-label': 'আমিও ' + (c.amio || 0), onclick: (ev) => { ev.stopPropagation(); react(p, 'amio'); } },
          'আমিও 🙋', p.example ? null : el('span', { class: 'cf-n', text: bn(c.amio || 0) })),
        el('button', { type: 'button', class: 'cf-t', 'aria-label': 'কমেন্ট ' + (p.comments || 0), onclick: (ev) => { ev.stopPropagation(); openDetail(p); } }, '💬', p.comments ? el('span', { class: 'cf-n', text: bn(p.comments) }) : null),
        el('button', { type: 'button', class: 'cf-t', 'aria-label': 'শেয়ার', onclick: (ev) => { ev.stopPropagation(); share(p); } }, '↗️'));
    }
    const rx = RX.map(([k, e, l]) => el('button', { type: 'button', class: 'cf-rx' + (mine[k] ? ' on' : ''), 'data-r': k, 'aria-pressed': String(!!mine[k]), 'aria-label': (l || e) + ' ' + (c[k] || 0),
      onclick: (ev) => { ev.stopPropagation(); react(p, k); } }, e + ' ' + (l ? l + ' ' : '') + bn(c[k] || 0)));
    const amio = el('button', { type: 'button', class: 'cf-amio' + (mine.amio ? ' on' : ''), 'aria-pressed': String(!!mine.amio), onclick: (ev) => { ev.stopPropagation(); react(p, 'amio'); } },
      el('b', { text: 'আমিও 🙋' }), el('span', { text: p.example ? '' : bn(c.amio || 0) + ' জন বলেছে আমিও' }));
    const tools = el('div', { class: 'cf-tools' },
      el('button', { type: 'button', class: 'cf-t', 'aria-label': 'কমেন্ট', onclick: (ev) => { ev.stopPropagation(); openDetail(p); } }, '💬 ' + bn(p.comments || 0)),
      p.canMsg ? el('button', { type: 'button', class: 'cf-t', 'aria-label': 'মেসেজ', onclick: (ev) => { ev.stopPropagation(); message(p); } }, '✉️ মেসেজ') : null,
      el('button', { type: 'button', class: 'cf-t', 'aria-label': 'শেয়ার', onclick: (ev) => { ev.stopPropagation(); share(p); } }, '↗️ শেয়ার'),
      el('button', { type: 'button', class: 'cf-t cf-more', 'aria-label': 'রিপোর্ট', onclick: (ev) => { ev.stopPropagation(); report(p); } }, '⋯'));
    return el('div', { class: 'cf-bar' }, el('div', { class: 'cf-rxs' }, ...rx), amio, tools);
  }
  function card(p, i) {
    const a = el('article', { class: 'cf-card' + (p.example ? ' is-ex' : ''), 'data-id': p.id, tabindex: '0', style: { animationDelay: reduce ? '0s' : Math.min(i, 8) * 60 + 'ms' },
      onclick: () => openDetail(p), onkeydown: (e) => { if (e.key === 'Enter') openDetail(p); } }, poster(p), bar(p));
    return a;
  }
  // the feed: 8 posters at a time; the rest come in as you scroll (skeletons while they draw)
  const PAGE = 8;
  let feed = [], shown = 0;
  const skel = (n) => Array.from({ length: n }, () => el('div', { class: 'cf-skel', 'aria-hidden': 'true' }, el('i'), el('b')));
  function more1() {
    if (shown >= feed.length) { more.textContent = ''; return; }
    const next = feed.slice(shown, shown + PAGE);
    wall.append(...next.map(({ p, ex }, i) => card(p, ex ? i : i)));
    shown += next.length;
    more.textContent = ''; if (shown < feed.length) more.append(...skel(1));
  }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setTimeout(more1, reduce ? 0 : 180); }, { root: scroll, rootMargin: '600px 0px' }) : null;
  if (io) io.observe(more);
  wall.append(...skel(3));   // skeletons until the wall arrives
  // from a shared poster's link (/c/<id>): that poster comes first, once
  let focusId = ''; try { focusId = sessionStorage.getItem('stranger_cf_focus') || ''; sessionStorage.removeItem('stranger_cf_focus'); } catch (_) {}
  function render() {
    let list = data.posts.filter((p) => filter === 'all' || p.tpl === filter);
    if (focusId) { const f = list.find((p) => p.id === focusId); if (f) list = [f, ...list.filter((p) => p !== f)]; }
    const ex = data.real < CONFESS.realForNoExamples ? EXAMPLES.filter((p) => filter === 'all' || p.tpl === filter) : [];   // examples stay until 6 real posts
    feed = [...list.map((p) => ({ p })), ...ex.map((p) => ({ p, ex: true }))];
    wall.textContent = ''; shown = 0;
    more1();
    if (!io) while (shown < feed.length) more1();
    note.hidden = !ex.length; empty.hidden = data.real > 0;
    drawDraft();
  }
  function drawDraft() {
    const d = getDraft(), open = phase(now()) === 'open';
    sched.hidden = !d;
    sched.textContent = !d ? '' : open ? '📝 তোমার ড্রাফট তৈরি — এক চাপে পোস্ট করো 🌙' : '📝 ড্রাফট সেভ আছে · রাত ১২টায় এসে পোস্ট করো';
  }
  const findCard = (id) => wall.querySelector('.cf-card[data-id="' + CSS.escape(id) + '"]');
  function refreshCard(p) { const c = findCard(p.id); if (c) c.replaceWith(card(p, 0)); }

  let loading = false;
  async function load(reshuffle) {
    if (loading) return; loading = true;
    try {
      const r = await ctx.api('/wall', reshuffle === null ? { peek: true } : {});
      if (r && r.ok) {
        if (r.window && typeof r.window.now === 'number') skew = r.window.now - (ctx.at ? ctx.at() : Date.now());
        if (reshuffle === null) {   // a live refresh: counts update in place, the order never changes while you look
          const byId = new Map(r.posts.map((p) => [p.id, p]));
          let added = 0;
          for (const p of data.posts) { const q = byId.get(p.id); if (q) { Object.assign(p, q); refreshCard(p); } }
          for (const q of r.posts) if (!data.posts.some((p) => p.id === q.id)) added++;
          fresh.hidden = !added; data.left = r.left;
        } else { data = r; fresh.hidden = true; render(); }
      }
    } catch (_) { /* offline: keep what is shown */ }
    loading = false;
  }

  async function react(p, kind) {
    if (p.example) return ctx.toast(EX_TOAST);
    const r = await ctx.api('/react', { id: p.id, kind }).catch(() => null);
    if (!r || !r.ok) return ctx.toast(errText(r));
    p.counts = r.counts; p.mine = { ...(p.mine || {}), [kind]: r.on };
    refreshCard(p); if (detail && detail.p === p) detail.redraw();
    if (r.on) ctx.ga(kind === 'amio' ? 'confess_ami_o' : 'confess_reaction', kind === 'amio' ? {} : { kind });
  }
  async function remind() {
    const ok = await ctx.remind().catch(() => false);
    ctx.toast(ok ? '🔔 রাত ১১:৫৮-এ মনে করিয়ে দেবো' : 'নোটিফিকেশন চালু করা যায়নি');
    if (ok) ctx.ga('confess_reminder_optin', {});
  }
  function message(p) {
    if (p.example) return ctx.toast(EX_TOAST);
    ctx.ga('confess_message_started', {});
    ctx.knock(p.id);
  }

  // ── sheets ──
  const sheets = [];
  function sheet(title, body, opts = {}) {
    const x = el('button', { type: 'button', class: 'cf-x', 'aria-label': 'বন্ধ করো', text: '✕' });
    const panel = el('div', { class: 'cf-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, el('div', { class: 'cf-ph' }, el('h3', { text: title }), x), body);
    const wrap = el('div', { class: 'cf-sheet' }, panel);
    const close = () => { wrap.remove(); const i = sheets.indexOf(api); if (i >= 0) sheets.splice(i, 1); if (opts.onclose) opts.onclose(); };
    const api = { close, panel, wrap };
    x.onclick = close; wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    root.append(wrap); sheets.push(api);
    setTimeout(() => { const f = panel.querySelector('textarea, input, button:not(.cf-x)'); if (f && opts.focus !== false) f.focus({ preventScroll: true }); }, 60);
    return api;
  }

  // the editor (write now during the window, write ahead outside it)
  function openEditor() {
    if (editorOpen) return;
    const d0 = getDraft();   // at 12 the saved draft is already in the editor: one tap posts it
    let tpl = d0 && TPL[d0.tpl] ? d0.tpl : 'rain', size = d0 && [18, 22, 28].includes(d0.size) ? d0.size : 22, allow = !!(d0 && d0.allow), shCard = false;
    const tpls = el('div', { class: 'cf-tpls', role: 'radiogroup', 'aria-label': 'পোস্টারের ধরন' }, ...Object.entries(TPL).map(([k, v]) =>
      el('button', { type: 'button', role: 'radio', class: 'cf-tpl t-' + k + (k === tpl ? ' on' : ''), 'aria-checked': String(k === tpl), 'data-t': k, text: v[1] + ' ' + v[0], onclick: (e) => {
        tpl = k; tpls.querySelectorAll('.cf-tpl').forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-checked', String(b === e.currentTarget)); }); prev(); } })));
    const tx = el('textarea', { class: 'cf-tx', maxlength: String(CONFESS.maxLen), placeholder: 'যা মনে আছে লিখে ফেলো… কেউ জানবে না এটা তুমি।', 'aria-label': 'তোমার কনফেশন' });
    const ins = (e) => { const s = tx.selectionStart ?? tx.value.length; tx.value = (tx.value.slice(0, s) + e + tx.value.slice(tx.selectionEnd ?? s)).slice(0, CONFESS.maxLen); tx.focus(); tx.selectionStart = tx.selectionEnd = s + e.length; prev(); };
    const picker = el('div', { class: 'cf-picker', hidden: true });
    const emo = el('div', { class: 'cf-emo' }, ...QUICK_EMOJI.map((e) => el('button', { type: 'button', text: e, 'aria-label': e, onclick: () => ins(e) })),
      el('button', { type: 'button', class: 'cf-more-e', text: '😊 আরও', 'aria-expanded': 'false', onclick: (ev) => {
        if (!picker.childElementCount) for (const c of CATEGORIES) picker.append(el('div', { class: 'cf-pk-l', text: c.icon + ' ' + c.bn }), el('div', { class: 'cf-pk-g' }, ...c.items.slice(0, 60).map((it) => el('button', { type: 'button', text: it.e, onclick: () => ins(it.e) }))));
        picker.hidden = !picker.hidden; ev.currentTarget.setAttribute('aria-expanded', String(!picker.hidden)); } }));
    const cnt = el('span', { text: '০/৪০০' });
    const sizes = el('div', { class: 'cf-sizes' }, ...[[18, 'ছোট'], [22, 'মাঝারি'], [28, 'বড়']].map(([s, l]) => el('button', { type: 'button', class: 'cf-sz' + (s === size ? ' on' : ''), text: l, onclick: (e) => {
      size = s; sizes.querySelectorAll('.cf-sz').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); prev(); } })));
    const allowIn = el('input', { type: 'checkbox', id: 'cf-allow' });
    allowIn.onchange = () => { allow = allowIn.checked; };
    const allowRow = el('label', { class: 'cf-allow', for: 'cf-allow' }, allowIn, el('span', { text: '💬 অচেনা কেউ চাইলে আমাকে মেসেজ করতে পারবে' }));
    const warn = el('div', { class: 'cf-warn', role: 'alert', hidden: true }), soft = el('div', { class: 'cf-soft', hidden: true, text: '⚠️ মনে হচ্ছে কারো আসল নাম আর প্রতিষ্ঠানের নাম আছে — কাউকে চেনা যায় এমন কিছু থাকলে মুছে দাও।' });
    const help = el('div', { class: 'cf-help', hidden: true }, '💚 তুমি একা নও। কথা বলতে চাইলে ', el('b', { text: 'কান পেতে রই' }), ' (বিনামূল্যে মানসিক সহায়তা) আছে, আর জরুরি বিপদে ', el('b', { text: '৯৯৯' }), '-এ কল করো। তুমি চাইলে কনফেশনটা পোস্ট করতে পারো, এখানকার মানুষ পাশে থাকবে।');
    const ahead = el('p', { class: 'cf-ahead', hidden: true, text: '📝 ' + WRITE_LINE + ' — কিছুই নিজে থেকে পোস্ট হবে না' });
    const left = el('p', { class: 'cf-left' });
    const preview = el('div', { class: 'cf-prev' });
    const post = el('button', { type: 'button', class: 'cf-post', disabled: true });
    const remindBtn = el('button', { type: 'button', class: 'cf-ghost', hidden: true, text: '🔔 ১২টায় মনে করিয়ে দাও', onclick: () => remind() });
    const body = el('div', {}, el('div', { class: 'cf-lbl' }, el('span', { text: 'পোস্টারের ধরন' })), tpls, ahead, tx, emo, picker,
      el('div', { class: 'cf-lbl' }, el('span', { text: 'অক্ষরের আকার' }), cnt), sizes, allowRow, warn, soft, help,
      el('div', { class: 'cf-lbl' }, el('span', { text: 'প্রিভিউ' })), preview, post, remindBtn, left,
      el('p', { class: 'cf-rules', text: 'কোনো আসল নাম, ফোন নম্বর, লিংক বা কাউকে ছোট করা যাবে না।' }));
    const s = sheet('তোমার কনফেশন ✍️', body, { onclose: () => { editorOpen = null; } });
    function retitle() {
      const open = phase(now()) === 'open';
      post.textContent = open ? 'সবার সামনে পোস্ট করো 🌙' : 'ড্রাফট সেভ করো 📝';
      ahead.hidden = open; remindBtn.hidden = open;
      left.hidden = !open;
      left.textContent = data.left > 0 ? 'আজ রাতে আরও ' + bn(data.left) + 'টা কনফেশন দিতে পারবে' : ERR.limit;
      prev();
    }
    function prev() {
      const v = tx.value;
      cnt.textContent = bn([...v].length) + '/৪০০';
      preview.textContent = ''; preview.append(poster({ tpl, size, text: v || 'তোমার কনফেশন এখানে দেখা যাবে…', alias: 'তোমার জন্য একটা নতুন নাম' }));
      const bad = v.trim() ? checkConfessText(v) : null;
      warn.hidden = !bad; warn.textContent = bad ? errText(bad) : '';
      soft.hidden = !nameWarning(v);
      const sh = selfHarm(v);
      help.hidden = !sh;
      if (sh && !shCard) { shCard = true; ctx.ga('confess_selfharm_card_shown', {}); }
      allowRow.hidden = sh;   // no private messages on a poster from someone who is hurting
      post.disabled = !v.trim() || !!bad || (phase(now()) === 'open' && data.left <= 0);
    }
    tx.addEventListener('input', prev);
    post.onclick = async () => {
      const open = phase(now()) === 'open';
      if (!open) {   // outside 12:00–12:30: only a draft on this device (never sent, never posted automatically)
        setDraft({ tpl, size, text: tx.value, allow });
        ctx.ga('confess_draft_saved', { template: tpl });
        s.close(); drawDraft();
        ctx.toast('📝 ড্রাফট সেভ হয়েছে · রাত ১২টায় এসে নিজে পোস্ট করো', 3500);
        savedSheet();
        return;
      }
      post.disabled = true;
      const r = await ctx.api('/post', { tpl, size, text: tx.value, allowMsg: allow, now: true }).catch(() => null);
      if (!r || !r.ok) { ctx.toast(errText(r), 3500); if (r && r.error === 'closed') { setDraft({ tpl, size, text: tx.value, allow }); ph = ''; tick(); retitle(); } prev(); return; }
      ctx.ga('confess_posted', { template: tpl, from_draft: d0 ? 'yes' : 'no' });
      setDraft(null);
      s.close(); drawDraft();
      data.left = Math.max(0, data.left - 1);
      if (r.post) { data.posts.unshift(r.post); data.real++; filter = 'all'; chips.querySelectorAll('.cf-chip').forEach((c) => c.classList.toggle('on', c.dataset.f === 'all')); render(); const c = findCard(r.post.id); if (c) { c.classList.add('cf-pop'); c.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
      ctx.toast('🌙 তোমার কনফেশন এখন সবার সামনে', 3000);
    };
    if (d0) tx.value = d0.text;
    allowIn.checked = allow;
    editorOpen = { retitle };
    retitle(); prev();
  }

  // "কী এটা?": the full explanation (what the big headline / lock box / countdown card used to say)
  function whatSheet() {
    sheet('মাঝরাতের কনফেশন কী? 🌙', el('div', { class: 'cf-what' },
      el('p', { text: 'প্রতি রাত ১২:০০ থেকে ১২:৩০ (বাংলাদেশ সময়) সবাই একটা দেয়ালে বেনামে মনের কথা লিখতে পারে।' }),
      el('p', { text: '🔒 তোমার নাম, ছবি বা আইডি কেউ দেখবে না — প্রতিটা কনফেশন পায় একটা এলোমেলো কাব্যিক নাম। তবু নিজের লেখায় এমন কিছু দিও না যাতে তোমাকে চেনা যায়।' }),
      el('p', { text: '📝 দিনের বেলা লিখে ড্রাফট রাখা যায় — এখন লিখে রাখো, রাত ১২টায় এসে পোস্ট করো। কিছুই নিজে থেকে পোস্ট হয় না।' }),
      el('p', { text: '💬 পড়া, রিয়েক্ট, কমেন্ট আর শেয়ার সারাদিন চলে। কনফেশন থাকে পরের রাতের নতুন কনফেশন আসা পর্যন্ত (সর্বোচ্চ ৭ দিন)।' }),
      el('p', { text: '🚫 কোনো আসল নাম, ফোন নম্বর, লিংক বা কাউকে ছোট করা যাবে না। খারাপ কিছু দেখলে ⋯ থেকে রিপোর্ট করো।' }),
      el('button', { type: 'button', class: 'cf-ghost', text: '🔔 ১২টায় মনে করিয়ে দাও', onclick: () => remind() })));
  }
  // the countdown pill → the posting rules
  function rulesSheet() {
    const p = phase(now());
    sheet('পোস্ট করার নিয়ম', el('div', { class: 'cf-what' },
      el('p', { class: 'cf-rules-now', text: p === 'open' ? '🔴 এখন লেখা চলছে — ১২:৩০ পর্যন্ত পোস্ট করা যাবে।' : '🔒 এখন পোস্ট বন্ধ — রাত ১২:০০ তে আবার খুলবে। এখন লিখে রাখো, রাত ১২টায় এসে পোস্ট করো।' }),
      el('ul', {}, el('li', { text: 'পোস্ট করা যায় শুধু রাত ১২:০০–১২:৩০ (বাংলাদেশ সময়)।' }), el('li', { text: 'এক রাতে একজন সর্বোচ্চ ২টা কনফেশন।' }),
        el('li', { text: 'সর্বোচ্চ ৪০০ অক্ষর · কোনো নাম, নম্বর বা লিংক না।' }), el('li', { text: 'ড্রাফট থাকে শুধু তোমার ফোনে — কিছুই নিজে থেকে পোস্ট হয় না।' }))));
  }

  // after saving a draft: offer the opt-in 11:58 PM reminder (the push opens /confess with the draft ready)
  function savedSheet() {
    const yes = el('button', { type: 'button', class: 'cf-post', text: '🔔 ১২টায় মনে করিয়ে দাও', onclick: async () => { sv.close(); await remind(); } });
    const no = el('button', { type: 'button', class: 'cf-ghost', text: 'দরকার নেই', onclick: () => sv.close() });
    const sv = sheet('ড্রাফট সেভ হয়েছে 📝', el('div', { class: 'cf-saved' },
      el('p', { text: 'তোমার লেখা শুধু এই ফোনে রাখা আছে। রাত ১২টায় এসে নিজে পোস্ট করো — কিছুই নিজে থেকে পোস্ট হবে না।' }), yes, no));
  }

  // the full view: poster, reactions, comments (one level of replies)
  let detail = null;
  async function openDetail(p) {
    if (p.example) return ctx.toast(EX_TOAST);
    let comments = [], parent = null;
    const top = el('div', {}), rc = el('span', {}), th = el('div', { class: 'cf-thread' });
    const ri = el('input', { class: 'cf-ri', placeholder: 'বেনামে কমেন্ট করো…', autocomplete: 'off', maxlength: String(CONFESS.commentMax), 'aria-label': 'কমেন্ট' });
    const replying = el('div', { class: 'cf-replying', hidden: true });
    const qk = el('div', { class: 'cf-quick' }, ...QUICK_COMMENTS.map((q) => el('button', { type: 'button', text: q, onclick: () => { ri.value = q; ri.focus(); } })));
    const form = el('form', { class: 'cf-rf' }, ri, el('button', { type: 'submit', 'aria-label': 'পাঠাও', text: '➤' }));
    const body = el('div', {}, top, el('div', { class: 'cf-lbl' }, rc), th, replying, qk, form);
    const s = sheet('কনফেশন', body, { focus: false, onclose: () => { detail = null; } });
    const setParent = (c) => { parent = c; replying.hidden = !c; replying.textContent = ''; if (c) { replying.append('↩ ' + c.alias + '-কে রিপ্লাই ', el('button', { type: 'button', class: 'cf-link', text: '✕', onclick: () => setParent(null) })); ri.focus(); } };
    const line = (c) => el('div', { class: 'cf-msg' + (c.parent ? ' cf-reply' : '') + (c.author ? ' cf-auth' : '') }, el('small', { text: c.author ? '✍️ লেখক' : c.alias }), el('span', { text: c.text }),
      el('button', { type: 'button', class: 'cf-link cf-rep', text: 'রিপ্লাই', onclick: () => setParent(c) }),
      c.mine ? null : el('button', { type: 'button', class: 'cf-link cf-rep', text: 'রিপোর্ট', onclick: () => report({ id: 'c:' + c.id }) }));
    function redraw() {
      top.textContent = ''; top.append(el('div', { class: 'cf-card cf-static' }, poster(p, true), bar(p, true)));
      rc.textContent = '💬 ' + bn(comments.length) + 'টা কমেন্ট — সবাই বেনামি';
      th.textContent = '';
      const tops = comments.filter((c) => !c.parent);
      for (const c of tops) { th.append(line(c)); for (const r of comments.filter((x) => x.parent === c.id)) th.append(line(r)); }
      if (!tops.length) th.append(el('div', { class: 'cf-msg cf-muted', text: 'প্রথম কমেন্টটা তুমিই দাও 💬' }));
    }
    detail = { p, redraw };
    redraw();
    const r = await ctx.api('/comments', { id: p.id }).catch(() => null);
    if (r && r.ok) { comments = r.comments; p.comments = comments.length; redraw(); }
    form.onsubmit = async (e) => {
      e.preventDefault();
      const v = ri.value.trim(); if (!v) return;
      const bad = checkConfessText(v, CONFESS.commentMax); if (bad) return ctx.toast(errText(bad), 3000);
      const res = await ctx.api('/comment', { id: p.id, text: v, ...(parent ? { parent: parent.id } : {}) }).catch(() => null);
      if (!res || !res.ok) return ctx.toast(errText(res), 3000);
      comments.push(res.comment); p.comments = (p.comments || 0) + 1; ri.value = ''; setParent(null); redraw(); refreshCard(p);
      ctx.ga('confess_comment', { reply: res.comment.parent ? 'yes' : 'no' });
    };
    return s;
  }

  function report(p) {
    if (p.example) return ctx.toast(EX_TOAST);
    const list = el('div', { class: 'cf-reasons' });
    const s = sheet('রিপোর্ট করো', list);
    list.append(...REPORTS.map(([k, l]) => el('button', { type: 'button', class: 'cf-reason', text: l, onclick: async () => {
      const r = await ctx.api('/report', { target: p.id, reason: k }).catch(() => null);
      s.close(); ctx.toast(r && r.ok ? 'ধন্যবাদ, আমরা দেখবো 🛡️' : errText(r));
      if (r && r.ok) ctx.ga('confess_reported', { reason: k });
    } })));
  }

  // ── share to story: a 1080×1920 picture drawn here (nothing uploaded) ──
  async function share(p) {
    if (p.example) return ctx.toast(EX_TOAST);
    const mine = !!p.yours;
    const holder = el('div', { class: 'cf-shot' }, el('div', { class: 'cf-muted', text: 'ছবি তৈরি হচ্ছে…' }));
    const acts = el('div', { class: 'cf-share-acts' });
    sheet(mine ? 'তোমার কনফেশন শেয়ার করো' : 'শেয়ার করো', el('div', {}, holder, acts), { focus: false });
    const url = shareUrl(p.id);
    let blob = null;
    try { blob = await storyImage(p, mine, url); } catch (_) { /* fonts blocked etc.: the link still works */ }
    holder.textContent = '';
    if (blob) holder.append(el('img', { src: URL.createObjectURL(blob), alt: 'শেয়ারের ছবি', class: 'cf-shot-img' }));
    const file = blob ? new File([blob], 'midnight-confession.png', { type: 'image/png' }) : null;
    const done = (how) => ctx.ga('confess_shared', { who: mine ? 'author' : 'viewer', how });
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) acts.append(el('button', { type: 'button', class: 'cf-post', text: '↗️ স্টোরি বা স্ট্যাটাসে শেয়ার করো', onclick: async () => {
      try { await navigator.share({ files: [file], text: 'মাঝরাতের কনফেশন · ' + url }); done('web_share'); } catch (_) {} } }));
    if (blob) acts.append(el('a', { class: 'cf-ghost', href: URL.createObjectURL(blob), download: 'midnight-confession.png', text: '⬇️ ছবি সেভ করো', onclick: () => done('save') }));
    acts.append(el('button', { type: 'button', class: 'cf-ghost', text: '🔗 লিংক কপি করো', onclick: async () => { try { await navigator.clipboard.writeText(url); ctx.toast('লিংক কপি হয়েছে ✓'); done('copy'); } catch (_) { ctx.toast(url, 5000); } } }));
  }

  // pull to refresh (phones): a new shuffle
  let y0 = null;
  scroll.addEventListener('touchstart', (e) => { y0 = scroll.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  scroll.addEventListener('touchmove', (e) => { if (y0 == null) return; const d = Math.min(90, e.touches[0].clientY - y0); pull.style.transform = 'translateY(' + Math.max(0, d) + 'px)'; pull.classList.toggle('ready', d > 70); }, { passive: true });
  scroll.addEventListener('touchend', () => { if (y0 == null) return; const go = pull.classList.contains('ready'); pull.style.transform = ''; pull.classList.remove('ready'); y0 = null; if (go) load(true); });

  const clock = setInterval(() => { if (!document.hidden) tick(); }, 1000);
  const live = setInterval(() => { if (!document.hidden) load(null); }, 25000);
  tick();
  // from the 11:58 PM reminder: once it's 12, the editor opens with my draft in it (one tap to post)
  if (ctx.source === 'remind' && getDraft()) {
    const waitOpen = () => { if (!root.isConnected) return; if (phase(now()) === 'open') openEditor(); else setTimeout(waitOpen, 1000); };
    setTimeout(waitOpen, 400);
  }
  return {
    el: root,
    close() { clearInterval(clock); clearInterval(live); root.remove(); document.documentElement.classList.remove('cf-on'); },
    closeTop() { const s = sheets[sheets.length - 1]; if (s) { s.close(); return true; } return false; },
  };
}

/** a shared poster's own short link (/c/<id>: its preview shows that poster); no id → the confession page */
export function shareUrl(id) {
  const base = /(^|\.)stranger\.parafree\.app$/.test(location.hostname) ? location.origin + '/' : location.origin + location.pathname.replace(/(confess|app|group-chat)\/?$/, '');
  return id && /^[0-9a-z]{6,20}$/.test(id) ? base + 'c/' + id : base + 'confess?ref=share';
}

const POSTER_BG = { rain: ['#1c2f5a', '#0f1730', '#e6ecff'], love: ['#ff7aa2', '#b8336a', '#ffffff'], regret: ['#2b2b30', '#121214', '#efe9dd'], dream: ['#5b3bd1', '#1f1a5e', '#f2edff'], funny: ['#ffd36e', '#ff9f43', '#3b2400'], friend: ['#1fb98a', '#0b6b52', '#effff8'] };
function wrapLines(g, text, max) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const w of para.split(/(\s+)/)) { const t = line + w; if (g.measureText(t).width > max && line.trim()) { out.push(line.trim()); line = w.trimStart(); } else line = t; }
    out.push(line.trim());
  }
  return out;
}
/** the story picture (1080×1920): night sky, the poster, আমিও count, the line, the link, a QR code, the logo */
export async function storyImage(p, mine, url) {
  try { await Promise.all([document.fonts.load('700 60px "Noto Serif Bengali"', 'অআ'), document.fonts.load('600 40px "Hind Siliguri"', 'অআ')]); } catch (_) {}
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#2a2366'); sky.addColorStop(0.45, '#141530'); sky.addColorStop(1, '#0a0b1a');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 120; i++) { g.globalAlpha = 0.25 + rnd() * 0.7; g.fillStyle = '#fff'; g.beginPath(); g.arc(rnd() * W, rnd() * H * 0.75, 1 + rnd() * 2.2, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  g.fillStyle = '#f6e7b4'; g.beginPath(); g.arc(900, 190, 70, 0, 7); g.fill();
  g.fillStyle = '#1c1a48'; g.beginPath(); g.arc(928, 168, 66, 0, 7); g.fill();   // a crescent
  g.textAlign = 'left'; g.fillStyle = '#fff';
  g.font = '700 74px "Noto Serif Bengali", serif'; g.fillText('মাঝরাতের কনফেশন', 90, 230);
  g.font = '500 38px "Hind Siliguri", sans-serif'; g.fillStyle = '#c9c3ea'; g.fillText('প্রতি রাত ১২টা · Stranger Chat BD', 92, 292);
  // the poster
  const [c1, c2, ink] = POSTER_BG[p.tpl] || POSTER_BG.rain, x = 90, y = 380, w = W - 180;
  g.font = '700 ' + Math.round((p.size || 22) * 2.4) + 'px "Noto Serif Bengali", serif';
  const lh = Math.round((p.size || 22) * 2.4 * 1.5), lines = wrapLines(g, p.text, w - 120).slice(0, 14);
  const ph = Math.max(560, 200 + lines.length * lh);
  const pg = g.createLinearGradient(x, y, x + w, y + ph); pg.addColorStop(0, c1); pg.addColorStop(1, c2);
  g.save(); g.beginPath(); g.roundRect(x, y, w, ph, 48); g.fillStyle = pg; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 60; g.shadowOffsetY = 24; g.fill(); g.restore();
  const t = TPL[p.tpl] || TPL.rain;
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.roundRect(x + 50, y + 44, 330, 64, 32); g.fill();
  g.fillStyle = ink; g.font = '700 34px "Hind Siliguri", sans-serif'; g.fillText(t[1] + ' ' + t[0], x + 72, y + 88);
  g.font = '700 ' + Math.round((p.size || 22) * 2.4) + 'px "Noto Serif Bengali", serif';
  lines.forEach((l, i) => g.fillText(l, x + 60, y + 200 + i * lh));
  // আমিও
  const n = (p.counts && p.counts.amio) || 0, by = y + ph + 70;
  g.fillStyle = 'rgba(255,207,110,.16)'; g.beginPath(); g.roundRect(x, by, w, 120, 60); g.fill();
  g.fillStyle = '#ffcf6e'; g.font = '700 50px "Hind Siliguri", sans-serif'; g.textAlign = 'center';
  g.fillText(mine ? 'আমার কনফেশনে ' + bn(n) + ' জন আমিও বলেছে' : bn(n) + ' জন বলেছে আমিও', W / 2, by + 78);
  // the invitation
  const iy = Math.max(by + 230, H - 560);
  g.fillStyle = '#fff'; g.font = '700 52px "Noto Serif Bengali", serif'; g.fillText('বেনামে কনফেস করো,', W / 2, iy); g.fillText('কেউ জানবে না তুমি কে', W / 2, iy + 72);
  g.fillStyle = '#c9c3ea'; g.font = '500 36px "Hind Siliguri", sans-serif'; g.fillText('প্রতি রাত ১২টা · stranger.parafree.app/confess', W / 2, iy + 140);
  // QR + logo
  const m = qrMatrix(url, 'M'), q = 7, cell = Math.floor(250 / (m.length + q * 0)), size = cell * m.length, qx = W / 2 - size / 2 - 20 - 0, qy = H - 330;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(qx - 24, qy - 24, size + 48, size + 48, 24); g.fill();
  g.fillStyle = '#0a0b1a'; for (let yy = 0; yy < m.length; yy++) for (let xx = 0; xx < m.length; xx++) if (m[yy][xx]) g.fillRect(qx + xx * cell, qy + yy * cell, cell, cell);
  g.fillStyle = '#19b37f'; g.beginPath(); g.arc(90, H - 92, 26, 0, 7); g.fill();
  g.fillStyle = '#ff5d73'; g.beginPath(); g.arc(122, H - 80, 26, 0, 7); g.fill();
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 36px "Hind Siliguri", sans-serif'; g.fillText('Stranger', 164, H - 72);
  return new Promise((r) => c.toBlob(r, 'image/png'));
}
