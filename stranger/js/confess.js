// মাঝরাতের কনফেশন — the /confess page (full screen, part of the app: same Mask, same session). A photo-app style feed of
// poster cards: header (avatar · name · time), the poster, ♡ 💬 ➤ … ✉️, likes, 🤝 আমিও, "View all N comments".
// Posting only 12:00:00–12:30:00 AM Bangladesh time (the server decides). Nothing is saved for later and nothing is ever
// posted automatically. Text only. Loaded on demand by app.js: openConfess(ctx) → { close }.
import { bdMsOfDay, selfHarm, checkConfessText, nameWarning, CONFESS } from './confess-core.js';
import { qrMatrix } from './qr.js';
import { AVATARS, COLORS, avatarSvg } from './avatars.js';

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
/** "3h 12m" (the slim strip) */
export const hm = (ms) => { const [h, m] = hms(ms); return h ? h + 'h ' + m + 'm' : Math.max(1, m) + 'm'; };

// poster colours (the writer picks one; no category names are shown anywhere)
export const TPL = { rain: ['#1c2f5a', '#0f1730'], love: ['#ff7aa2', '#b8336a'], regret: ['#2b2b30', '#121214'], dream: ['#5b3bd1', '#1f1a5e'], funny: ['#ffd36e', '#ff9f43'], friend: ['#1fb98a', '#0b6b52'] };
const QUICK_EMOJI = ['😭', '🥲', '💔', '❤️', '🙂', '😂', '🌧️', '🌙', '✨', '🫂', '🙏', '🔥'];
const QUICK_COMMENTS = ['🫂 তুমি একা না', 'তোমার কথা বুঝলাম', 'সব ঠিক হয়ে যাবে 💚'];
const REPORTS = [['identity', 'নাম/পরিচয় প্রকাশ'], ['harass', 'হয়রানি'], ['sexual', 'অশ্লীল'], ['spam', 'স্প্যাম'], ['other', 'অন্যান্য']];
// shown only while fewer than 6 real posters exist: a clear "উদাহরণ" badge, no working buttons, never counted
const EXAMPLES = [
  { tpl: 'love', size: 22, text: '৩ বছর ধরে একজনকে প্রতিদিন "শুভ সকাল" লিখি, আর পাঠাই না। আজ এখানে লিখলাম, অন্তত কেউ তো পড়লো। 🥲' },
  { tpl: 'funny', size: 22, text: 'ক্লাসে ঘুমিয়ে পড়ে স্যারের প্রশ্নে "জি আম্মু" বলে ফেলছিলাম। পুরো ক্লাস এখনো আমাকে সেটা মনে করিয়ে দেয় 😂' },
  { tpl: 'regret', size: 20, text: 'আব্বুর সাথে শেষ কথাটা ছিল রাগ করে। এখন প্রতিদিন মনে হয় যদি একবার "সরি" বলতে পারতাম।' },
  { tpl: 'rain', size: 20, text: 'সবাই ভাবে আমি অনেক হাসিখুশি মানুষ। আসলে রাতে বালিশে মুখ চেপে কাঁদি, যাতে কেউ শুনতে না পায়।' },
  { tpl: 'dream', size: 22, text: 'আমি গোপনে গান লিখি। একদিন নিজের গান স্টেজে গাইবো, এই স্বপ্নটা কাউকে বলি নাই আজ পর্যন্ত। 🎸' },
  { tpl: 'friend', size: 22, text: 'স্কুলের বেস্ট ফ্রেন্ডের সাথে ৫ বছর কথা নাই। কে আগে ভুল করেছিল ভুলে গেছি, কিন্তু ওকে ভুলি নাই।' },
  { tpl: 'funny', size: 22, text: 'মা ভাবে আমি রাত জেগে পড়ি। আসলে রাত ৩টা পর্যন্ত বিড়ালের ভিডিও দেখি 🐱' },
].map((p, i) => ({ ...p, id: 'ex' + i, example: true, alias: 'উদাহরণ' }));
const ERR = {
  phone: 'ফোন নম্বর দেওয়া যাবে না 🙅', link: 'লিংক দেওয়া যাবে না 🙅', email: 'ইমেইল দেওয়া যাবে না 🙅', handle: '@আইডি বা সোশ্যাল আইডি দেওয়া যাবে না 🙅',
  language: 'এই শব্দগুলো এখানে চলবে না 🙏', long: 'সর্বোচ্চ ৪০০ অক্ষর', limit: 'আজ রাতে ২টা কনফেশন হয়ে গেছে 🌙', closed: 'এখন পোস্টের সময় নেই — কনফেশন খুলবে রাত ১২টায় 🌙',
  slow_down: 'একটু আস্তে 🙏', gentle: 'এই কনফেশনে একটু নরম করে লেখো 💚', gone: 'এটা আর নেই', threads_full: 'এই কনফেশনে আর মেসেজ নেওয়া হচ্ছে না', empty: 'কিছু লেখো',
};
const errText = (r) => (r && (ERR[r.reason] || ERR[r.error])) || 'সংযোগে সমস্যা, আবার চেষ্টা করো';
const EX_TOAST = 'উদাহরণ — আজ রাতে আসল কনফেশন আসবে';
const OLD_DRAFT_K = 'stranger_cf_draft';   // (drafts are gone: an old saved one is removed from this device)

const el = (tag, a = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a || {})) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v; else if (k === 'svg') e.innerHTML = v;   // only our own avatar SVG strings
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
};
/** a poster's face: my Mask's avatar when I chose "👤 আমার Stranger নাম", else one that always goes with the random name */
function hashOf(s) { let x = 7; for (const ch of String(s)) x = (x * 31 + ch.codePointAt(0)) >>> 0; return x; }
export function faceOf(p) {
  if (p.named && p.av) return { av: p.av, hue: Number(p.hue) || 0 };
  const x = hashOf(p.alias || p.id || '');
  const pool = AVATARS.filter((a) => !a.startsWith('cat-dance'));
  return { av: pool[x % pool.length], hue: (x >>> 8) % COLORS.length };
}
const face = (p, size) => { const f = faceOf(p); return el('span', { class: 'cf-av', 'aria-hidden': 'true', svg: avatarSvg(f.av, f.hue, size) }); };

function loadAssets() {
  if (!document.getElementById('cf-css')) {
    const base = new URL('../assets/confess.css', import.meta.url).href;
    document.head.append(el('link', { id: 'cf-css', rel: 'stylesheet', href: base }));
    document.head.append(el('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Serif+Bengali:wght@500;700&display=swap' }));
  }
}

/**
 * @param {{ api: (op: string, body?: object) => Promise<any>, ga: Function, toast: (s: string, ms?: number) => void, back: () => void,
 *           knock: (postId: string) => void, remind: () => Promise<boolean>, source: string, at?: () => number,
 *           friends?: () => Array<{friend: string, nick: string}>, sendToFriend?: (f: object, text: string) => Promise<boolean> }} ctx
 */
export function openConfess(ctx) {
  loadAssets();
  try { localStorage.removeItem(OLD_DRAFT_K); } catch (_) {}
  let skew = 0, data = { posts: [], real: 0, left: 2 }, ph = '', editorOpen = null;
  const now = () => (ctx.at ? ctx.at() : Date.now()) + skew;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── frame: ← · মাঝরাতের কনফেশন · ✏️ পোস্ট, then one slim line ──
  const sky = el('div', { class: 'cf-sky', 'aria-hidden': 'true' });
  for (let i = 0; i < 30; i++) sky.append(el('i', { class: 'cf-star', style: { left: Math.random() * 100 + '%', top: Math.random() * 70 + '%', animationDelay: (Math.random() * 3).toFixed(2) + 's', opacity: (0.3 + Math.random() * 0.7).toFixed(2) } }));
  const postBtn = el('button', { type: 'button', class: 'cf-postbtn', 'aria-label': 'পোস্ট', onclick: () => (phase(now()) === 'open' ? openEditor() : closedSheet()) },
    el('span', { class: 'cf-pi', text: '✏️' }), el('span', { class: 'cf-pl', text: 'পোস্ট' }));
  const head = el('header', { class: 'cf-head' }, el('div', { class: 'cf-hd' },
    el('button', { type: 'button', class: 'cf-back', 'aria-label': 'ফিরে যাও', text: '←', onclick: () => ctx.back() }),
    el('h1', { class: 'cf-title', text: 'মাঝরাতের কনফেশন' }), postBtn));
  const slimT = el('span', { class: 'cf-slim-t', role: 'timer' });
  const slim = el('button', { type: 'button', class: 'cf-slim', onclick: () => (phase(now()) === 'open' ? openEditor() : closedSheet()) }, el('span', { class: 'cf-dot' }), slimT);
  const note = el('p', { class: 'cf-note', hidden: true, text: 'নিচের "উদাহরণ" পোস্টারগুলো শুধু দেখানোর জন্য লেখা — আসল মানুষের কনফেশন না। আজ রাতে আসল কনফেশন আসবে।' });
  const empty = el('div', { class: 'cf-empty', hidden: true }, el('b', { text: 'আজ রাতে প্রথম কনফেশনটা তুমিই দাও 🌙' }),
    el('button', { type: 'button', class: 'cf-ghost', text: '🔔 মনে করিয়ে দিও', onclick: () => remind() }));
  const fresh = el('button', { type: 'button', class: 'cf-fresh', hidden: true, text: 'নতুন কনফেশন এসেছে · দেখো ↑', onclick: () => load(true) });
  const wall = el('main', { class: 'cf-wall', 'aria-live': 'polite' });
  const more = el('div', { class: 'cf-more-s', 'aria-hidden': 'true' });
  const pull = el('div', { class: 'cf-pull', 'aria-hidden': 'true', text: '↻' });
  const scroll = el('div', { class: 'cf-scroll' }, pull, note, empty, fresh, wall, more);
  const root = el('div', { class: 'cf cf-ig', role: 'main', 'aria-label': 'মাঝরাতের কনফেশন' }, sky, head, slim, scroll);
  document.body.append(root);
  document.documentElement.classList.add('cf-on');

  // ── the clock: the ✏️ button and the slim line ──
  function tick() {
    const t = now(), p = phase(t);
    if (p !== ph) {
      ph = p;
      root.classList.toggle('is-open', p === 'open');
      postBtn.classList.toggle('off', p !== 'open'); postBtn.setAttribute('aria-label', p === 'open' ? 'পোস্ট' : 'পোস্ট — কনফেশন খুলবে রাত ১২টায়');
      if (editorOpen) editorOpen.retitle();
      load(false);
    }
    slimT.textContent = p === 'open' ? 'এখন পোস্ট করা যাবে · ১২:৩০ পর্যন্ত' : 'পরের কনফেশন রাত ১২টায় · ' + hm(toMidnight(t));
    slim.classList.toggle('hot', p === 'open' && leftOpen(t) <= 5 * 60000);
    if (closedOpen) closedOpen.tick();
  }

  // ── a post: header · poster · actions · likes · আমিও · comments ──
  const agoText = (at) => { const ago = at ? Math.max(0, Math.round((now() - at) / 60000)) : 0; return ago ? (ago >= 60 ? bn(Math.floor(ago / 60)) + ' ঘণ্টা আগে' : bn(ago) + ' মিনিট আগে') : 'এইমাত্র'; };
  function poster(p, big) {
    const [c1, c2] = TPL[p.tpl] || TPL.rain;
    return el('div', { class: 'cf-poster t-' + (TPL[p.tpl] ? p.tpl : 'rain'), style: { background: `linear-gradient(160deg, ${c1}, ${c2})` } },
      p.example ? el('span', { class: 'cf-tag cf-ex', text: 'উদাহরণ' }) : null,
      el('div', { class: 'cf-q', style: { fontSize: (big ? p.size + 2 : p.size) + 'px' }, text: p.text }));
  }
  function card(p, i) {
    const c = p.counts || {}, mine = p.mine || {};
    const heart = el('span', { class: 'cf-big-heart', 'aria-hidden': 'true', text: '❤️' });
    const pv = poster(p); pv.append(heart);
    let lastTap = 0;
    pv.addEventListener('click', (e) => {   // double-tap = like (with a heart)
      const t = Date.now();
      if (t - lastTap < 320) { e.preventDefault(); lastTap = 0; heart.classList.remove('go'); void heart.offsetWidth; heart.classList.add('go'); if (!(p.mine || {}).love) react(p, 'love'); }
      else lastTap = t;
    });
    const who = el('button', { type: 'button', class: 'cf-who-b', 'aria-label': (p.alias || '') + ' — মেসেজ', onclick: () => msgSheet(p) }, face(p, 32),
      el('span', { class: 'cf-who-t' }, el('b', { text: p.alias || '' }), el('small', { text: p.example ? 'উদাহরণ' : agoText(p.at) + (p.yours ? ' · তোমার' : '') })));
    const hd = el('div', { class: 'cf-ph-row' }, who, p.example ? null : el('button', { type: 'button', class: 'cf-dots', 'aria-label': 'রিপোর্ট', text: '⋯', onclick: () => report(p) }));
    const acts = el('div', { class: 'cf-acts' },
      el('button', { type: 'button', class: 'cf-ic cf-like' + (mine.love ? ' on' : ''), 'data-r': 'love', 'aria-pressed': String(!!mine.love), 'aria-label': 'লাইক', text: mine.love ? '♥' : '♡', onclick: () => react(p, 'love') }),
      el('button', { type: 'button', class: 'cf-ic cf-cmt', 'aria-label': 'কমেন্ট', text: '💬', onclick: () => openComments(p) }),
      el('button', { type: 'button', class: 'cf-ic cf-shr', 'aria-label': 'শেয়ার', text: '➤', onclick: () => share(p) }),
      el('span', { class: 'cf-grow' }),
      p.canMsg || p.example ? el('button', { type: 'button', class: 'cf-ic cf-msgb', 'aria-label': 'মেসেজ', text: '✉️', onclick: () => msgSheet(p) }) : null);
    const likes = el('div', { class: 'cf-likes', text: p.example ? '' : bn(c.love || 0) + ' likes' });
    const amio = el('button', { type: 'button', class: 'cf-amio' + (mine.amio ? ' on' : ''), 'aria-pressed': String(!!mine.amio), onclick: () => react(p, 'amio') },
      '🤝 আমিও' + (p.example ? '' : ' (' + bn(c.amio || 0) + ')'));
    const cm = p.comments ? el('button', { type: 'button', class: 'cf-viewc', text: 'View all ' + bn(p.comments) + ' comments', onclick: () => openComments(p) }) : null;
    return el('article', { class: 'cf-card cf-igp' + (p.example ? ' is-ex' : ''), 'data-id': p.id, style: { animationDelay: reduce ? '0s' : Math.min(i, 8) * 50 + 'ms' } },
      hd, pv, acts, likes, el('div', { class: 'cf-meta' }, amio), cm);
  }
  // the feed: 8 posters at a time; the rest come in as you scroll (skeletons while they draw)
  const PAGE = 8;
  let feed = [], shown = 0;
  const skel = (n) => Array.from({ length: n }, () => el('div', { class: 'cf-skel', 'aria-hidden': 'true' }, el('i'), el('b')));
  function more1() {
    if (shown >= feed.length) { more.textContent = ''; return; }
    const next = feed.slice(shown, shown + PAGE);
    wall.append(...next.map((p, i) => card(p, i)));
    shown += next.length;
    more.textContent = ''; if (shown < feed.length) more.append(...skel(1));
  }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setTimeout(more1, reduce ? 0 : 180); }, { root: scroll, rootMargin: '600px 0px' }) : null;
  if (io) io.observe(more);
  wall.append(...skel(3));
  // from a shared poster's link (/c/<id>): that poster comes first, once
  let focusId = ''; try { focusId = sessionStorage.getItem('stranger_cf_focus') || ''; sessionStorage.removeItem('stranger_cf_focus'); } catch (_) {}
  function render() {
    let list = data.posts.slice();
    if (focusId) { const f = list.find((p) => p.id === focusId); if (f) list = [f, ...list.filter((p) => p !== f)]; }
    const ex = data.real < CONFESS.realForNoExamples ? EXAMPLES : [];
    feed = [...list, ...ex];
    wall.textContent = ''; shown = 0;
    more1();
    if (!io) while (shown < feed.length) more1();
    note.hidden = !ex.length; empty.hidden = data.real > 0;
  }
  const findCard = (id) => wall.querySelector('.cf-card[data-id="' + CSS.escape(id) + '"]');
  function refreshCard(p) { const c = findCard(p.id); if (c) { const n = card(p, 0); n.style.animation = 'none'; c.replaceWith(n); } }

  let loading = false;
  async function load(reshuffle) {
    if (loading) return; loading = true;
    try {
      const r = await ctx.api('/wall', reshuffle === null ? { peek: true } : {});
      if (r && r.ok) {
        if (r.window && typeof r.window.now === 'number') skew = r.window.now - (ctx.at ? ctx.at() : Date.now()), tick();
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
    refreshCard(p);
    if (r.on) ctx.ga(kind === 'amio' ? 'confess_ami_o' : 'confess_reaction', kind === 'amio' ? {} : { kind });
  }
  async function remind() {
    const ok = await ctx.remind().catch(() => false);
    ctx.toast(ok ? '🔔 রাত ১২টায় মনে করিয়ে দেবো' : 'নোটিফিকেশন চালু করা যায়নি');
    if (ok) ctx.ga('confess_reminder_optin', {});
    return ok;
  }

  // ── sheets ──
  const sheets = [];
  function sheet(title, body, opts = {}) {
    const x = el('button', { type: 'button', class: 'cf-x', 'aria-label': 'বন্ধ করো', text: '✕' });
    const panel = el('div', { class: 'cf-panel' + (opts.cls ? ' ' + opts.cls : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, el('div', { class: 'cf-grab', 'aria-hidden': 'true' }), el('div', { class: 'cf-ph' }, el('h3', { text: title }), x), body);
    const wrap = el('div', { class: 'cf-sheet' }, panel);
    const close = () => { wrap.remove(); const i = sheets.indexOf(api); if (i >= 0) sheets.splice(i, 1); if (opts.onclose) opts.onclose(); };
    const api = { close, panel, wrap };
    x.onclick = close; wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    root.append(wrap); sheets.push(api);
    setTimeout(() => { const f = panel.querySelector(opts.focusSel || 'textarea, input, button:not(.cf-x)'); if (f && opts.focus !== false) f.focus({ preventScroll: true }); }, 60);
    return api;
  }

  // ✏️ outside 12:00–12:30: when it opens + "🔔 মনে করিয়ে দিও"
  let closedOpen = null;
  function closedSheet() {
    if (closedOpen) return;
    const cd = el('div', { class: 'cf-cd', role: 'timer' });
    const bell = el('button', { type: 'button', class: 'cf-post', text: '🔔 মনে করিয়ে দিও', onclick: async () => { if (await remind()) s.close(); } });
    const s = sheet('কনফেশন খুলবে রাত ১২টায় 🌙', el('div', { class: 'cf-closed-b' }, cd,
      el('p', { class: 'cf-muted', text: 'রাত ১২:০০ থেকে ১২:৩০ (বাংলাদেশ সময়) পোস্ট করা যায়। পড়া, লাইক আর কমেন্ট সারাদিন চলে।' }), bell), { cls: 'cf-closed-p', onclose: () => { closedOpen = null; } });
    closedOpen = { tick: () => { const t = now(); if (phase(t) === 'open') { s.close(); openEditor(); return; } cd.textContent = hhmmss(toMidnight(t)); } };
    closedOpen.tick();
  }

  // the writer (bottom sheet, only during the window): name pills, colour, text, "পোস্ট করো"
  function openEditor() {
    if (editorOpen) return;
    if (phase(now()) !== 'open') return closedSheet();
    let tpl = 'rain', named = false, shCard = false;
    const sub = el('p', { class: 'cf-pill-note' });
    const pills = el('div', { class: 'cf-pills', role: 'radiogroup', 'aria-label': 'কোন নামে পোস্ট' }, ...[[false, '🎭 র‍্যান্ডম নাম'], [true, '👤 আমার Stranger নাম']].map(([v, l]) =>
      el('button', { type: 'button', role: 'radio', class: 'cf-npill' + (v === named ? ' on' : ''), 'aria-checked': String(v === named), 'data-named': String(v), text: l, onclick: (e) => {
        named = v; pills.querySelectorAll('.cf-npill').forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-checked', String(b === e.currentTarget)); }); notes(); } })));
    const notes = () => { sub.textContent = named ? 'তোমার Stranger নাম দেখা যাবে — যারা তোমার লিংক দেখেছে, তারা চিনতে পারবে।' : 'একটা এলোমেলো নাম দেখা যাবে — কেউ জানবে না এটা তুমি।'; sub.classList.toggle('warn', named); };
    const tpls = el('div', { class: 'cf-tpls', role: 'radiogroup', 'aria-label': 'পোস্টারের রং' }, ...Object.entries(TPL).map(([k, [c1, c2]]) =>
      el('button', { type: 'button', role: 'radio', class: 'cf-tpl-dot' + (k === tpl ? ' on' : ''), 'aria-checked': String(k === tpl), 'aria-label': 'রং ' + k, 'data-t': k, style: { background: `linear-gradient(160deg, ${c1}, ${c2})` }, onclick: (e) => {
        tpl = k; tpls.querySelectorAll('.cf-tpl-dot').forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-checked', String(b === e.currentTarget)); }); } })));
    const tx = el('textarea', { class: 'cf-tx', maxlength: String(CONFESS.maxLen), rows: '5', placeholder: 'যা মনে আছে লিখে ফেলো…', 'aria-label': 'তোমার কনফেশন' });
    const ins = (e) => { const s0 = tx.selectionStart ?? tx.value.length; tx.value = (tx.value.slice(0, s0) + e + tx.value.slice(tx.selectionEnd ?? s0)).slice(0, CONFESS.maxLen); tx.focus(); tx.selectionStart = tx.selectionEnd = s0 + e.length; check(); };
    const emo = el('div', { class: 'cf-emo' }, ...QUICK_EMOJI.map((e) => el('button', { type: 'button', text: e, 'aria-label': e, onclick: () => ins(e) })));
    const cnt = el('span', { class: 'cf-cnt', text: '০/৪০০' });
    const warn = el('div', { class: 'cf-warn', role: 'alert', hidden: true }), soft = el('div', { class: 'cf-soft', hidden: true, text: '⚠️ মনে হচ্ছে কারো আসল নাম আর প্রতিষ্ঠানের নাম আছে — কাউকে চেনা যায় এমন কিছু থাকলে মুছে দাও।' });
    const help = el('div', { class: 'cf-help', hidden: true }, '💚 তুমি একা নও। কথা বলতে চাইলে ', el('b', { text: 'কান পেতে রই' }), ' (বিনামূল্যে মানসিক সহায়তা) আছে, আর জরুরি বিপদে ', el('b', { text: '৯৯৯' }), '-এ কল করো। তুমি চাইলে কনফেশনটা পোস্ট করতে পারো, এখানকার মানুষ পাশে থাকবে।');
    const left = el('p', { class: 'cf-left' });
    const post = el('button', { type: 'button', class: 'cf-post', text: 'পোস্ট করো', disabled: true });
    const body = el('div', { class: 'cf-writer' }, pills, sub, tx, el('div', { class: 'cf-wrow' }, tpls, cnt), emo, warn, soft, help, post, left,
      el('p', { class: 'cf-rules', text: 'কোনো আসল নাম, ফোন নম্বর, লিংক বা কাউকে ছোট করা যাবে না। অন্যরা ✉️ দিয়ে চ্যাটের অনুরোধ পাঠাতে পারবে — তুমি রাজি হলে তবেই চ্যাট।' }));
    const s = sheet('কনফেশন লেখো ✍️', body, { focusSel: 'textarea', onclose: () => { editorOpen = null; } });
    function retitle() {
      if (phase(now()) !== 'open') { s.close(); ctx.toast(ERR.closed, 3500); return; }   // 12:30 came while writing
      left.textContent = data.left > 0 ? 'আজ রাতে আরও ' + bn(data.left) + 'টা কনফেশন দিতে পারবে' : ERR.limit;
      check();
    }
    function check() {
      const v = tx.value;
      cnt.textContent = bn([...v].length) + '/৪০০';
      const bad = v.trim() ? checkConfessText(v) : null;
      warn.hidden = !bad; warn.textContent = bad ? errText(bad) : '';
      soft.hidden = !nameWarning(v);
      const sh = selfHarm(v);
      help.hidden = !sh;
      if (sh && !shCard) { shCard = true; ctx.ga('confess_selfharm_card_shown', {}); }
      post.disabled = !v.trim() || !!bad || data.left <= 0;
    }
    tx.addEventListener('input', check);
    post.onclick = async () => {
      post.disabled = true;
      const size = [...tx.value].length > 220 ? 18 : 22;
      const r = await ctx.api('/post', { tpl, size, text: tx.value, allowMsg: true, named, now: true }).catch(() => null);
      if (!r || !r.ok) { ctx.toast(errText(r), 3500); if (r && r.error === 'closed') { s.close(); ph = ''; tick(); } else check(); return; }
      ctx.ga('confess_posted', { template: tpl, name: named ? 'mask' : 'random' });
      s.close();
      data.left = Math.max(0, data.left - 1);
      if (r.post) { data.posts.unshift(r.post); data.real++; render(); const c = findCard(r.post.id); if (c) { c.classList.add('cf-pop'); c.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); } }
      ctx.toast('🌙 তোমার কনফেশন এখন সবার সামনে', 3000);
    };
    editorOpen = { retitle };
    notes(); retitle();
  }

  // ✉️ / tapping the name: who wrote it (only the name they show) + "💬 মেসেজ"
  function msgSheet(p) {
    if (p.example) return ctx.toast(EX_TOAST);
    const can = !!p.canMsg && !p.yours;
    const btn = el('button', { type: 'button', class: 'cf-post', text: '💬 মেসেজ', disabled: !can, onclick: () => { s.close(); ctx.ga('confess_message_started', {}); ctx.knock(p.id); } });
    const s = sheet('মেসেজ', el('div', { class: 'cf-msgsheet' }, face(p, 72), el('b', { class: 'cf-ms-n', text: p.alias || '' }), el('span', { class: 'cf-muted', text: 'এই কনফেশনের লেখক' }), btn,
      el('p', { class: 'cf-muted small', text: p.yours ? 'এটা তোমার নিজের কনফেশন।' : can ? 'লেখক একটা নোটিফিকেশন পাবে। রাজি হলে চ্যাট খুলবে — কেউ কারো পরিচয় দেখবে না।' : 'এই কনফেশনে এখন মেসেজ নেওয়া হচ্ছে না।' })), { cls: 'cf-msg-p' });
  }

  // 💬 comments: newest first, random names, ♡ and Reply
  let detail = null;
  async function openComments(p) {
    if (p.example) return ctx.toast(EX_TOAST);
    let comments = [], parent = null;
    const th = el('div', { class: 'cf-thread' });
    const ri = el('input', { class: 'cf-ri', placeholder: 'বেনামে কমেন্ট করো…', autocomplete: 'off', maxlength: String(CONFESS.commentMax), 'aria-label': 'কমেন্ট' });
    const replying = el('div', { class: 'cf-replying', hidden: true });
    const qk = el('div', { class: 'cf-quick' }, ...QUICK_COMMENTS.map((q) => el('button', { type: 'button', text: q, onclick: () => { ri.value = q; ri.focus(); } })));
    const form = el('form', { class: 'cf-rf' }, ri, el('button', { type: 'submit', 'aria-label': 'পাঠাও', text: '➤' }));
    const s = sheet('কমেন্ট', el('div', { class: 'cf-cmts' }, th, replying, qk, form), { focus: false, cls: 'cf-cmt-p', onclose: () => { detail = null; } });
    const setParent = (c) => { parent = c; replying.hidden = !c; replying.textContent = ''; if (c) { replying.append('↩ ' + c.alias + '-কে রিপ্লাই ', el('button', { type: 'button', class: 'cf-link', text: '✕', onclick: () => setParent(null) })); ri.focus(); } };
    async function like(c) {
      const r = await ctx.api('/clike', { id: c.id }).catch(() => null);
      if (!r || !r.ok) return ctx.toast(errText(r));
      c.liked = r.on; c.likes = r.likes; redraw();
    }
    const line = (c) => el('div', { class: 'cf-msg' + (c.parent ? ' cf-reply' : '') + (c.author ? ' cf-auth' : ''), 'data-c': c.id }, face({ alias: c.alias, id: c.id }, 28),
      el('div', { class: 'cf-mb' }, el('small', {}, el('b', { text: c.author ? '✍️ লেখক' : c.alias }), ' · ' + agoText(c.at)), el('span', { class: 'cf-mt', text: c.text }),
        el('div', { class: 'cf-mrow' }, el('button', { type: 'button', class: 'cf-link cf-rep', text: 'Reply', onclick: () => setParent(c) }),
          c.mine ? null : el('button', { type: 'button', class: 'cf-link cf-rep', text: 'রিপোর্ট', onclick: () => report({ id: 'c:' + c.id }) }))),
      el('button', { type: 'button', class: 'cf-clike' + (c.liked ? ' on' : ''), 'aria-pressed': String(!!c.liked), 'aria-label': 'লাইক ' + (c.likes || 0), onclick: () => like(c) }, el('span', { text: c.liked ? '♥' : '♡' }), c.likes ? el('small', { text: bn(c.likes) }) : null));
    function redraw() {
      th.textContent = '';
      const tops = comments.filter((c) => !c.parent);   // newest first (the server's order); replies under their comment, oldest first
      for (const c of tops) { th.append(line(c)); for (const r of comments.filter((x) => x.parent === c.id).reverse()) th.append(line(r)); }
      if (!tops.length) th.append(el('div', { class: 'cf-msg cf-muted', text: 'প্রথম কমেন্টটা তুমিই দাও 💬' }));
    }
    detail = { p, redraw };
    redraw();
    const r = await ctx.api('/comments', { id: p.id }).catch(() => null);
    if (r && r.ok) { comments = r.comments; p.comments = comments.length; redraw(); refreshCard(p); }
    form.onsubmit = async (e) => {
      e.preventDefault();
      const v = ri.value.trim(); if (!v) return;
      const bad = checkConfessText(v, CONFESS.commentMax); if (bad) return ctx.toast(errText(bad), 3000);
      const res = await ctx.api('/comment', { id: p.id, text: v, ...(parent ? { parent: parent.id } : {}) }).catch(() => null);
      if (!res || !res.ok) return ctx.toast(errText(res), 3000);
      comments.unshift(res.comment); p.comments = (p.comments || 0) + 1; if (ri.value.trim() === v) ri.value = ''; setParent(null); redraw(); refreshCard(p);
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

  // ➤ share: story picture · copy link · send to a friend · the phone's own share menu
  async function share(p) {
    if (p.example) return ctx.toast(EX_TOAST);
    const mine = !!p.yours, url = shareUrl(p.id);
    const done = (how) => ctx.ga('confess_shared', { who: mine ? 'author' : 'viewer', how });
    const list = el('div', { class: 'cf-share-list' });
    const s = sheet('শেয়ার', list, { focus: false, cls: 'cf-share-p' });
    const row = (ic, label, fn, cls = '') => el('button', { type: 'button', class: 'cf-srow ' + cls, onclick: fn }, el('span', { class: 'cf-si', text: ic }), el('span', { text: label }));
    list.append(
      row('📸', 'স্টোরিতে শেয়ার', () => storySheet(p, mine, url, done), 'cf-s-story'),
      row('🔗', 'লিংক কপি করো', async () => { try { await navigator.clipboard.writeText(url); ctx.toast('লিংক কপি হয়েছে ✓'); done('copy'); } catch (_) { ctx.toast(url, 5000); } s.close(); }, 'cf-s-copy'),
      row('🤝', 'বন্ধুকে পাঠাও', () => friendSheet(url, done), 'cf-s-friend'),
      navigator.share ? row('↗️', 'অন্য অ্যাপে শেয়ার', async () => { try { await navigator.share({ title: 'মাঝরাতের কনফেশন', url }); done('web_share'); } catch (_) {} }, 'cf-s-native') : null);
  }
  function friendSheet(url, done) {
    const fr = (ctx.friends && ctx.friends()) || [];
    const box = el('div', { class: 'cf-friends' });
    const s = sheet('বন্ধুকে পাঠাও', box, { focus: false });
    if (!fr.length) { box.append(el('p', { class: 'cf-muted', text: 'এখনো কোনো Stranger বন্ধু নেই। চ্যাটে কাউকে "Add friend" করলে এখানে দেখা যাবে।' })); return; }
    for (const f of fr) box.append(el('button', { type: 'button', class: 'cf-srow', onclick: async (e) => {
      e.currentTarget.disabled = true;
      const ok = ctx.sendToFriend ? await ctx.sendToFriend(f, '🌙 এই কনফেশনটা দেখো 👉 ' + url).catch(() => false) : false;
      ctx.toast(ok ? 'পাঠানো হয়েছে ✓' : 'পাঠানো যায়নি, আবার চেষ্টা করো'); if (ok) { done('friend'); s.close(); } else e.currentTarget.disabled = false;
    } }, el('span', { class: 'cf-av', svg: avatarSvg(f.emoji || 'smile', f.hue || 0, 32) }), el('span', { text: String(f.nick || '').replace(/#\d+$/, '') })));
  }
  async function storySheet(p, mine, url, done) {
    const holder = el('div', { class: 'cf-shot' }, el('div', { class: 'cf-muted', text: 'ছবি তৈরি হচ্ছে…' }));
    const acts = el('div', { class: 'cf-share-acts' });
    sheet('স্টোরিতে শেয়ার', el('div', {}, holder, acts), { focus: false });
    let blob = null;
    try { blob = await storyImage(p, mine, url); } catch (_) { /* fonts blocked etc.: the link still works */ }
    holder.textContent = '';
    if (blob) holder.append(el('img', { src: URL.createObjectURL(blob), alt: 'শেয়ারের ছবি', class: 'cf-shot-img' }));
    const file = blob ? new File([blob], 'midnight-confession.png', { type: 'image/png' }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) acts.append(el('button', { type: 'button', class: 'cf-post', text: '↗️ স্টোরি বা স্ট্যাটাসে শেয়ার করো', onclick: async () => {
      try { await navigator.share({ files: [file], text: 'মাঝরাতের কনফেশন · ' + url }); done('web_share'); } catch (_) {} } }));
    if (blob) acts.append(el('a', { class: 'cf-ghost', href: URL.createObjectURL(blob), download: 'midnight-confession.png', text: '⬇️ ছবি সেভ করো', onclick: () => done('save') }));
  }

  // pull to refresh (phones): a new shuffle
  let y0 = null;
  scroll.addEventListener('touchstart', (e) => { y0 = scroll.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  scroll.addEventListener('touchmove', (e) => { if (y0 == null) return; const d = Math.min(90, e.touches[0].clientY - y0); pull.style.transform = 'translateY(' + Math.max(0, d) + 'px)'; pull.classList.toggle('ready', d > 70); }, { passive: true });
  scroll.addEventListener('touchend', () => { if (y0 == null) return; const go = pull.classList.contains('ready'); pull.style.transform = ''; pull.classList.remove('ready'); y0 = null; if (go) load(true); });

  const clock = setInterval(() => { if (!document.hidden) tick(); }, 1000);
  const live = setInterval(() => { if (!document.hidden) load(null); }, 25000);
  tick();
  // from the 12:00 reminder: the writer opens once the window is open
  if (ctx.source === 'remind') {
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
  g.font = '700 34px "Hind Siliguri", sans-serif';   // the name it was posted under (no category labels)
  const nm = String(p.alias || '').slice(0, 40), nw = Math.min(w - 100, g.measureText(nm).width + 48);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.roundRect(x + 50, y + 44, nw, 64, 32); g.fill();
  g.fillStyle = ink; g.fillText(nm, x + 74, y + 88);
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
  g.fillStyle = '#c9c3ea'; g.font = '500 36px "Hind Siliguri", sans-serif'; g.fillText('প্রতি রাত ১২টা · twostrangerbd.parafree.app/confess', W / 2, iy + 140);
  // QR + logo
  const m = qrMatrix(url, 'M'), q = 7, cell = Math.floor(250 / (m.length + q * 0)), size = cell * m.length, qx = W / 2 - size / 2 - 20 - 0, qy = H - 330;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(qx - 24, qy - 24, size + 48, size + 48, 24); g.fill();
  g.fillStyle = '#0a0b1a'; for (let yy = 0; yy < m.length; yy++) for (let xx = 0; xx < m.length; xx++) if (m[yy][xx]) g.fillRect(qx + xx * cell, qy + yy * cell, cell, cell);
  g.fillStyle = '#19b37f'; g.beginPath(); g.arc(90, H - 92, 26, 0, 7); g.fill();
  g.fillStyle = '#ff5d73'; g.beginPath(); g.arc(122, H - 80, 26, 0, 7); g.fill();
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 36px "Hind Siliguri", sans-serif'; g.fillText('Stranger', 164, H - 72);
  return new Promise((r) => c.toBlob(r, 'image/png'));
}
