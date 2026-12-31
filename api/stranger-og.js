// ═══════════════════════════════════════════════════
// Stranger — a group's share picture (GET /api/stranger-og?slug=… | ?code=…), 1200×630 PNG for WhatsApp / Messenger /
// Facebook previews: the group's emoji + name, the Stranger logo and "Join anonymously — no sign-up". Real data only
// (the group's own name / emoji from the worker); a group that is gone gets the plain Stranger card.
// Text is shaped with HarfBuzz (harfbuzzjs — correct Bangla conjuncts and vowel signs) into glyph outlines, then the SVG
// is rasterised with resvg. Fonts: Noto Sans Bengali (SIL OFL 1.1, api/_fonts — it has Latin too). Emoji: Noto Emoji
// images (Apache License 2.0), fetched by code point and cached.
// ═══════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const LOGO = require('../scripts/stranger-logo.js');
const httpBase = (u) => String(u || '').trim().replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/+$/, '');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let resvg = null, hbFonts = null;
async function engine() {
  if (!resvg) {
    const m = require('@resvg/resvg-wasm');
    await m.initWasm(fs.readFileSync(path.join(path.dirname(require.resolve('@resvg/resvg-wasm')), 'index_bg.wasm')));
    const hb = await require('harfbuzzjs');
    const mk = (n) => { const face = hb.createFace(hb.createBlob(fs.readFileSync(path.join(__dirname, '_fonts', n))), 0); return { hb, face, font: hb.createFont(face), upem: face.upem }; };
    hbFonts = { 700: mk('NotoSansBengali_700Bold.ttf'), 400: mk('NotoSansBengali_400Regular.ttf'), h700: mk('HindSiliguri-Bold.ttf'), h500: mk('HindSiliguri-Medium.ttf') };   // Hind Siliguri (SIL OFL 1.1) for the personal-link card
    resvg = m;
  }
  return resvg;
}
/** shape a line with HarfBuzz → { width, svg(x, y, anchor) } — glyph outlines as SVG paths (no text engine needed) */
function shape(text, size, weight = 700) {
  const f = hbFonts[weight], b = f.hb.createBuffer();
  b.addText(String(text)); b.guessSegmentProperties(); f.hb.shape(f.font, b);
  const glyphs = b.json(); b.destroy();
  const k = size / f.upem;
  let x = 0; const parts = [];
  for (const g of glyphs) { const d = f.font.glyphToPath(g.g); if (d) parts.push({ x: x + g.dx * k, y: g.dy * k, d }); x += g.ax * k; }
  return { width: x, svg: (ox, oy, fill, opacity = 1, anchor = 'start') => { const sx = anchor === 'end' ? ox - x : anchor === 'middle' ? ox - x / 2 : ox;
    return `<g fill="${fill}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ''}>` + parts.map((p) => `<path transform="translate(${(sx + p.x).toFixed(1)} ${(oy - p.y).toFixed(1)}) scale(${k.toFixed(5)} ${(-k).toFixed(5)})" d="${p.d}"/>`).join('') + '</g>'; } };
}
const noEmoji = (s) => String(s).replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u200d|\ufe0f/gu, '').replace(/\s+/g, ' ').trim();

/** an emoji → its Noto Emoji SVG (flags from the waved region-flags set) as a data URI; null if it can't be fetched */
const emojiCache = new Map();
async function emojiSvg(e) {
  if (!e) return null;
  if (emojiCache.has(e)) return emojiCache.get(e);
  const cps = [...e].map((c) => c.codePointAt(0));
  const flag = cps.length === 2 && cps.every((c) => c >= 0x1f1e6 && c <= 0x1f1ff);
  const hex = cps.filter((c) => c !== 0xfe0f).map((c) => c.toString(16)).join('_');
  const urls = flag ? [`https://cdn.jsdelivr.net/gh/googlefonts/noto-emoji@v2.047/third_party/region-flags/waved-svg/emoji_u${hex}.svg`]
    : [`https://cdn.jsdelivr.net/gh/googlefonts/noto-emoji@v2.047/svg/emoji_u${hex}.svg`, `https://raw.githubusercontent.com/googlefonts/noto-emoji/v2.047/svg/emoji_u${hex}.svg`];
  let out = null;
  for (const url of urls) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(4000) }); if (r.ok) { out = 'data:image/svg+xml;base64,' + Buffer.from(await r.text()).toString('base64'); break; } } catch (_) { /* next */ }
  }
  if (emojiCache.size > 300) emojiCache.clear();
  if (out) emojiCache.set(e, out);
  return out;
}

/** split a name into at most 2 lines that fit `max` px (by words, measured with the shaper) */
function fit(text, size, max) {
  const words = text.split(' '), out = [];
  let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (!cur || shape(t, size).width <= max) cur = t; else { out.push(cur); cur = w; } }
  if (cur) out.push(cur);
  if (out.length > 2) { out[1] = out.slice(1).join(' '); while (out[1].length > 1 && shape(out[1] + '…', size).width > max) out[1] = out[1].slice(0, -1); out[1] = out[1].trim() + '…'; out.length = 2; }
  return out;
}
// ── the share card, laid out sideways (1200×630) — the same look as the in-app "Share to story" picture: deep green with
// soft circles, the logo top-left, a gold circle on the left (the Mask's avatar / the group's emoji / a moon), a white chat
// bubble on the right, a red pill with the short link and one small line. No emoji in any text (they'd be boxes).
const SITE_HOST = 'stranger.parafree.app';
let AV = null;
async function avatars() {   // stranger/js/avatars.js (plain ES module, no imports) — the very same drawings as the app
  if (!AV) {   // loaded as plain code (no module loader needed): the file has no imports; its exports become locals
    const src = fs.readFileSync(path.join(__dirname, '..', 'stranger', 'js', 'avatars.js'), 'utf8').replace(/^export (const|function|let) /gm, '$1 ');
    // (Vercel's bundler may hand us the file already turned into CommonJS — exports.avatarSvg = … — so both forms work)
    const mod = { exports: {} };
    const local = new Function('exports', 'module', 'require', src + "\n;return typeof avatarSvg === 'function' ? { avatarSvg } : null;")(mod.exports, mod, require);
    AV = local || { avatarSvg: (mod.exports.avatarSvg || (mod.exports.default && mod.exports.default.avatarSvg)) };
    if (typeof AV.avatarSvg !== 'function') throw new Error('avatars not loaded');
  }
  return AV;
}
const nested = (svg, x, y, w, hgt) => svg.replace(/<svg[^>]*?(viewBox="[^"]*")[^>]*>/, `<svg x="${x}" y="${y}" width="${w}" height="${hgt}" $1 xmlns="http://www.w3.org/2000/svg">`).replace(/ clip-path="[^"]*"/g, '');
function lineFit(text, max, size, weight = 700, min = 26) { let s = size; while (s > min && shape(text, s, weight).width > max) s -= 2; return s; }
function cardSvg({ circle, big, small, link, foot, night = false, bubble = null }) {
  const mark = LOGO.markSvg({ theme: 'dark', gradient: false, id: 'og' }).replace('<svg ', '<svg x="60" y="44" width="60" height="60" ');
  const bg = night ? ['#2a2366', '#141530', '#0a0b1a'] : ['#04291F', '#063D2E', '#0A6B4A'];
  const BX = 470, BW = 666, BY = 136, BH = 270;
  let inner = '';
  if (bubble) inner = bubble(BX, BY, BW, BH);
  else {
    const ls = fit(big, 60, BW - 70); let bs = 60;
    while (bs > 34 && (ls.length > 2 || fit(big, bs, BW - 70).some((l) => shape(l, bs).width > BW - 70))) bs -= 2;
    const L = fit(big, bs, BW - 70).slice(0, 2), lh = bs * 1.28, ss = lineFit(small, BW - 90, 36, 700);
    const top = BY + BH / 2 - ((L.length - 1) * lh + ss * 1.5) / 2 + bs * 0.32;
    inner = `<rect x="${BX}" y="${BY}" width="${BW}" height="${BH}" rx="44" fill="#ffffff"/><path d="M${BX + 2} ${BY + BH / 2 - 30} L${BX - 40} ${BY + BH / 2} L${BX + 2} ${BY + BH / 2 + 30} Z" fill="#ffffff"/>`
      + L.map((l, i) => shape(l, bs).svg(BX + BW / 2, top + i * lh, '#0c2a20', 1, 'middle')).join('')
      + shape(small, ss).svg(BX + BW / 2, top + (L.length - 1) * lh + ss * 1.5, night ? '#3b2f8f' : '#0A6B4A', 1, 'middle');
  }
  const ls2 = lineFit(link, BW - 60, 34, 700, 22), fs = lineFit(foot, BW, 27, 400, 18);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset=".55" stop-color="${bg[1]}"/><stop offset="1" stop-color="${bg[2]}"/></linearGradient>
<clipPath id="cc"><circle cx="250" cy="330" r="134"/></clipPath></defs>
<rect width="1200" height="630" fill="url(#bg)"/>
<g fill="#ffffff" fill-opacity=".06"><circle cx="90" cy="560" r="170"/><circle cx="1130" cy="70" r="200"/><circle cx="700" cy="640" r="120"/></g>
${mark}${shape('Stranger', 38).svg(134, 88, '#F2FBF6')}
<circle cx="250" cy="330" r="152" fill="#FFCF6E"/><circle cx="250" cy="330" r="140" fill="#ffffff"/><g clip-path="url(#cc)">${circle}</g>
${inner}
<rect x="${BX}" y="430" width="${BW}" height="76" rx="38" fill="#F2545B"/>${shape(link, ls2).svg(BX + BW / 2, 468 + ls2 * 0.36, '#FFFFFF', 1, 'middle')}
${shape(foot, fs, 400).svg(BX + BW / 2, 562, '#F2FBF6', 0.86, 'middle')}
</svg>`;
}
const FOOT = 'নাম লাগবে না · সাইন-আপ লাগবে না';   // nothing people share says 18+ (the age gate is inside the app)
const LINK_HOST = 'guessme.parafree.app';
const POSTER_BG = { rain: ['#1c2f5a', '#0f1730', '#e6ecff'], love: ['#ff7aa2', '#b8336a', '#ffffff'], regret: ['#2b2b30', '#121214', '#efe9dd'], dream: ['#5b3bd1', '#1f1a5e', '#f2edff'], funny: ['#ffd36e', '#ff9f43', '#3b2400'], friend: ['#1fb98a', '#0b6b52', '#effff8'] };
/** two cartoon eyes (drawn, not an emoji character) */
const eyes = (x, y, s = 1) => { const e = (cx) => `<ellipse cx="${cx}" cy="${y}" rx="${13 * s}" ry="${17 * s}" fill="#ffffff" stroke="#0c2a20" stroke-width="${3.2 * s}"/><circle cx="${cx + 4 * s}" cy="${y + 3 * s}" r="${6.5 * s}" fill="#0c2a20"/><circle cx="${cx + 6 * s}" cy="${y}" r="${2 * s}" fill="#ffffff"/>`;
  return e(x + 13 * s) + e(x + 43 * s); };
/** the Guess Me mark (same drawing as stranger/js/guessme-ui.js gmLogo): a green bubble, two eyes, a coral "?" */
const GM_MARK = (x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${w}" viewBox="0 0 64 64"><defs><linearGradient id="gmog" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fd39a"/><stop offset="1" stop-color="#2d6a4f"/></linearGradient></defs><path d="M15 9h33a11 11 0 0 1 11 11v17a11 11 0 0 1-11 11H31l-12 10v-10h-4A11 11 0 0 1 4 37V20A11 11 0 0 1 15 9z" fill="url(#gmog)" stroke="#ffffff" stroke-opacity=".5" stroke-width="1.5"/><ellipse cx="22.5" cy="28" rx="7" ry="8" fill="#fff"/><ellipse cx="40.5" cy="28" rx="7" ry="8" fill="#fff"/><circle cx="25.5" cy="29.5" r="3.6" fill="#13261e"/><circle cx="43.5" cy="29.5" r="3.6" fill="#13261e"/><circle cx="53" cy="12" r="10" fill="#f4845f" stroke="#fff" stroke-width="2.5"/><path d="M49.6 9.6a3.6 3.6 0 1 1 5.2 3.2c-1.1.6-1.6 1.2-1.6 2.3" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="53.2" cy="18.4" r="1.5" fill="#fff"/></svg>`;
const GM_NAME = 'Guess Me BD';   // the brand on every picture people share
/** a Mask's personal link: guessme.parafree.app/og/<handle>.png (old /og/m/<code>.png too) — the story card
 *  laid sideways: green with soft circles, logo top-left, the avatar in a gold circle, a white speech bubble with the two
 *  lines (+ eyes), three small pills and the short link in a red pill. Hind Siliguri; no emoji characters anywhere. */
async function maskSvg(card) {
  await engine();
  const A = await avatars();
  const face = card ? nested(A.avatarSvg(card.avatar, Number(card.color) || 0, 268), 116, 206, 268, 268) : LOGO.markSvg({ theme: 'light', gradient: false, id: 'og3' }).replace('<svg ', '<svg x="160" y="250" width="180" height="180" ');
  const link = card && (card.handle || card.code) ? `${LINK_HOST}/${card.handle || card.code}` : LINK_HOST;
  const mark = GM_MARK(56, 34, 66);
  const BX = 470, BW = 670, BY = 124, BH = 236, H7 = 'h700', H5 = 'h500';
  // the Guess Me BD home card (card.bd): the site's own Bangla line instead of a person's
  const big = card && card.bd ? 'বেনামে মেসেজ ও চ্যাট লিংক' : 'আমার সাথে বেনামে চ্যাট করো', guess = card && card.bd ? 'নাম না জানিয়ে লিখবে, তুমি গেস করবে' : 'তুমি কে, আমি গেস করবো';
  const bs = lineFit(big, BW - 70, 58, H7, 34), gs = lineFit(guess, BW - 150, 38, H5, 26);
  const gw = shape(guess, gs, H5).width, ew = 56 * (gs / 38) + 12, gx = BX + (BW - gw - ew) / 2;
  const bubble = `<rect x="${BX}" y="${BY}" width="${BW}" height="${BH}" rx="44" fill="#ffffff"/><path d="M${BX + 2} ${BY + BH / 2 - 28} L${BX - 38} ${BY + BH / 2 + 4} L${BX + 2} ${BY + BH / 2 + 30} Z" fill="#ffffff"/>`
    + shape(big, bs, H7).svg(BX + BW / 2, BY + 98, '#0c2a20', 1, 'middle')
    + shape(guess, gs, H5).svg(gx, BY + 176, '#0A6B4A') + eyes(gx + gw + 12, BY + 176 - gs * 0.32, gs / 38);
  // three pills on one line (the font shrinks until they fit the column)
  const PILLS = card && card.bd ? ['ফ্রি', 'লগইন লাগবে না', 'ফেসবুক স্টোরি · ইনস্টা বায়ো'] : ['লাইভ চ্যাট', 'অফলাইনে থাকলে মেসেজ রেখে যাও', 'নাম লাগবে না'];
  let ps = 24, pw;
  const widths = (s) => PILLS.map((t) => shape(t, s, H5).width + s * 1.3);
  for (; ps > 15; ps -= 1) { pw = widths(ps); if (pw.reduce((a, b) => a + b, 0) + 10 * (PILLS.length - 1) <= BW) break; }
  pw = widths(ps);
  let px = BX + (BW - (pw.reduce((a, b) => a + b, 0) + 10 * (PILLS.length - 1))) / 2; const PY = 386, PH = ps * 2;
  const pills = PILLS.map((t, i) => { const x = px; px += pw[i] + 10; return `<rect x="${x.toFixed(1)}" y="${PY}" width="${pw[i].toFixed(1)}" height="${PH}" rx="${PH / 2}" fill="#ffffff" fill-opacity=".14" stroke="#ffffff" stroke-opacity=".28" stroke-width="1.5"/>` + shape(t, ps, H5).svg(x + pw[i] / 2, PY + PH / 2 + ps * 0.36, '#F2FBF6', 1, 'middle'); }).join('');
  const ls = lineFit(link, BW - 56, 32, 700, 17), RY = PY + PH + 28;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#04291F"/><stop offset=".55" stop-color="#063D2E"/><stop offset="1" stop-color="#0A6B4A"/></linearGradient>
<clipPath id="cc"><circle cx="250" cy="340" r="134"/></clipPath></defs>
<rect width="1200" height="630" fill="url(#bg)"/>
<g fill="#ffffff" fill-opacity=".06"><circle cx="90" cy="570" r="170"/><circle cx="1130" cy="60" r="200"/><circle cx="700" cy="650" r="120"/></g>
${mark}${shape(GM_NAME, 40).svg(134, 82, '#F2FBF6')}
<circle cx="250" cy="340" r="152" fill="#FFCF6E"/><circle cx="250" cy="340" r="140" fill="#ffffff"/><g clip-path="url(#cc)">${face}</g>
${bubble}${pills}
<rect x="${BX}" y="${RY}" width="${BW}" height="72" rx="36" fill="#F2545B"/>${shape(link, ls).svg(BX + BW / 2, RY + 36 + ls * 0.36, '#FFFFFF', 1, 'middle')}
</svg>`;
}
/** a group's link: /og/g/<slug>.png, /og/j/<code>.png */
async function svgFor(g) {
  await engine();
  const emoji = g ? await emojiSvg(g.emoji) : null;
  const circle = emoji ? `<image x="160" y="240" width="180" height="180" href="${emoji}" xlink:href="${emoji}"/>` : LOGO.markSvg({ theme: 'light', gradient: false, id: 'og2' }).replace('<svg ', '<svg x="160" y="240" width="180" height="180" ');
  const title = noEmoji(g ? g.title : '') || 'Stranger';
  const link = g ? (g.pub ? `${SITE_HOST}/g/${g.slug}` : `${SITE_HOST}/j/${g.code}`) : SITE_HOST;
  return cardSvg({ circle, big: title, small: 'বেনামে যোগ দাও · Join anonymously', link, foot: FOOT });
}
/** a confession's link: /og/c/<id>.png — the poster on the night sky (gone → the plain confession card) */
async function confessSvg(p) {
  await engine();
  const moon = '<rect x="110" y="190" width="280" height="280" fill="#1c1a48"/><circle cx="250" cy="330" r="80" fill="#f6e7b4"/><circle cx="286" cy="304" r="74" fill="#1c1a48"/>';
  const link = p ? `${SITE_HOST}/c/${p.id}` : `${SITE_HOST}/confess`;
  if (!p) return cardSvg({ circle: moon, big: 'মাঝরাতের কনফেশন', small: 'প্রতি রাত ১২টা · বেনামে মনের কথা', link, foot: 'প্রতি রাত ১২:০০–১২:৩০ · নাম লাগবে না', night: true });
  const [c1, c2, ink] = POSTER_BG[p.tpl] || POSTER_BG.rain;
  const text = noEmoji(p.text);
  const bubble = (BX, BY, BW, BH) => {
    let size = 40, L = fit(text, size, BW - 80);
    const wrap = (sz) => { const out = []; let cur = ''; for (const w of text.split(' ')) { const t = cur ? cur + ' ' + w : w; if (!cur || shape(t, sz).width <= BW - 80) cur = t; else { out.push(cur); cur = w; } } if (cur) out.push(cur); return out; };
    const room = BH + 30 - 56 - 58;   // the poster's height minus the top padding and the alias line
    L = wrap(size); while (size > 26 && L.length * size * 1.38 > room) { size -= 2; L = wrap(size); }
    const maxL = Math.max(1, Math.floor(room / (size * 1.38)));
    if (L.length > maxL) { L = L.slice(0, maxL); let l = L[maxL - 1]; while (l.length > 2 && shape(l + '…', size).width > BW - 80) l = l.slice(0, -1); L[maxL - 1] = l.trim() + '…'; }
    const lh = size * 1.38, top = BY - 30 + 56 + size * 0.2;
    return `<defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
<rect x="${BX}" y="${BY - 30}" width="${BW}" height="${BH + 30}" rx="36" fill="url(#pg)"/>`
      + L.map((l, i) => shape(l, size).svg(BX + 40, top + i * lh + size * 0.4, ink)).join('')
      + shape('— ' + noEmoji(p.alias || ''), 26, 400).svg(BX + 40, BY + BH - 22, ink, 0.8);
  };
  return cardSvg({ circle: moon, bubble, link, foot: 'মাঝরাতের কনফেশন · প্রতি রাত ১২টা', night: true });
}
async function png(g, kind = 'g') {
  const m = await engine();
  const svg = kind === 'm' ? await maskSvg(g) : kind === 'c' ? await confessSvg(g) : await svgFor(g);
  const r = new m.Resvg(svg, { font: { loadSystemFonts: false }, fitTo: { mode: 'width', value: 1200 } });
  return Buffer.from(r.render().asPng());
}

async function getGroup(q) {
  const base = httpBase(process.env.STRANGER_CF_URL);
  const slug = String(q.slug || '').toLowerCase(), code = String(q.code || '');
  if (!base || !(/^[a-z0-9-]{1,60}$/.test(slug) || /^[a-z0-9]{6,32}$/.test(code))) return null;
  try { const r = await fetch(base + '/group-info?' + (slug ? 'slug=' + slug : 'code=' + code), { signal: AbortSignal.timeout(3000) }); const j = await r.json(); return j && j.ok ? j.group : null; } catch (_) { return null; }
}

async function getInfo(q) {
  const base = httpBase(process.env.STRANGER_CF_URL);
  const mask = String(q.mask || '').toLowerCase(), cid = String(q.c || '').toLowerCase(), hh = String(q.h || '').toLowerCase();
  if (!base) return null;
  try {
    if (hh) { if (!/^[a-z0-9._]{1,20}$/.test(hh)) return null; const j = await (await fetch(base + '/mask-info?h=' + encodeURIComponent(hh), { signal: AbortSignal.timeout(3000) })).json(); return j && j.ok ? j.card : null; }
    if (mask) { if (!/^[a-hjkmnp-z2-9]{6}$/.test(mask)) return null; const j = await (await fetch(base + '/mask-info?code=' + mask, { signal: AbortSignal.timeout(3000) })).json(); return j && j.ok ? j.card : null; }
    if (cid) { if (!/^[0-9a-z]{6,20}$/.test(cid)) return null; const j = await (await fetch(base + '/confess-info?id=' + cid, { signal: AbortSignal.timeout(3000) })).json(); return j && j.ok ? j.post : null; }
  } catch (_) { return null; }
  return null;
}

module.exports = async function handler(req, res) {
  try {
    const q = req.query || {}, kind = q.landing || q.mask || q.h ? 'm' : q.c ? 'c' : 'g';
    // the chatwithme-anonymously home page: the panda card with the bare domain (no one's link)
    const g = q.landing ? { avatar: 'panda', color: 7, ...(q.landing === 'bd' ? { bd: 1 } : {}) } : kind === 'g' ? await getGroup(q) : await getInfo(q);
    const buf = await png(g, kind);
    res.setHeader('Content-Type', 'image/png');
    // a day at the CDN; the page asks for ?v=<avatar+name> so a changed Mask / group gets a fresh picture at once
    res.setHeader('Cache-Control', g ? 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' : 'public, s-maxage=300');
    return res.status(200).send(buf);
  } catch (e) {
    console.error('stranger-og failed:', e && e.message);   // (no request data in the log)
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Location', '/og-stranger.jpg');
    return res.status(302).end();
  }
};
module.exports._png = png;
module.exports._svg = svgFor;
module.exports._maskSvg = maskSvg;
module.exports._confessSvg = confessSvg;
