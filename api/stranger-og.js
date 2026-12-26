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
    hbFonts = { 700: mk('NotoSansBengali_700Bold.ttf'), 400: mk('NotoSansBengali_400Regular.ttf') };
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
async function svgFor(g) {
  await engine();
  const mark = LOGO.markSvg({ theme: 'dark', gradient: false, id: 'og' }).replace('<svg ', '<svg x="64" y="52" width="64" height="64" ');
  const title = noEmoji(g ? g.title : 'Stranger') || 'Stranger';
  const emoji = g ? await emojiSvg(g.emoji) : null;
  let size = 92, ls = fit(title, size, 806);
  while (size > 56 && (ls.length > 2 || ls.some((l) => shape(l, size).width > 806) || (ls.length === 2 && size > 76))) { size -= 4; ls = fit(title, size, 806); }
  const lh = size * 1.3, ty = ls.length > 1 ? 300 - lh / 2 + size * 0.15 : 300 + size * 0.3;
  const vibe = noEmoji(g && g.vibe ? g.vibe : '').slice(0, 70);
  let vibeSvg = '';
  if (vibe) { let v = vibe; while (v.length > 4 && shape(v, 32, 400).width > 806) v = v.slice(0, -2); if (v !== vibe) v = v.trim() + '…'; vibeSvg = shape(v, 32, 400).svg(330, ty + (ls.length - 1) * lh + 62, '#F2FBF6', 0.78); }
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#04291F"/><stop offset=".55" stop-color="#063D2E"/><stop offset="1" stop-color="#0A6B4A"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#bg)"/>${mark}${shape('Stranger', 40).svg(144, 99, '#F2FBF6')}
<rect x="64" y="200" width="220" height="220" rx="48" fill="#F2FBF6" fill-opacity=".1"/>
${emoji ? `<image x="99" y="235" width="150" height="150" href="${emoji}" xlink:href="${emoji}"/>` : LOGO.markSvg({ theme: 'dark', gradient: false, id: 'og2' }).replace('<svg ', '<svg x="104" y="240" width="140" height="140" ')}
${ls.map((l, i) => shape(l, size).svg(330, ty + i * lh, '#F2FBF6')).join('')}
${vibeSvg}
<rect x="64" y="500" width="594" height="74" rx="37" fill="#F2545B"/>${shape('Join anonymously — no sign-up', 33).svg(361, 549, '#FFFFFF', 1, 'middle')}
${shape('stranger.parafree.app', 28, 400).svg(1136, 548, '#F2FBF6', 0.8, 'end')}
</svg>`;
}
async function png(g) {
  const m = await engine();
  const svg = await svgFor(g);
  const r = new m.Resvg(svg, { font: { loadSystemFonts: false }, fitTo: { mode: 'width', value: 1200 } });
  return Buffer.from(r.render().asPng());
}

async function getGroup(q) {
  const base = httpBase(process.env.STRANGER_CF_URL);
  const slug = String(q.slug || '').toLowerCase(), code = String(q.code || '');
  if (!base || !(/^[a-z0-9-]{1,60}$/.test(slug) || /^[a-z0-9]{6,32}$/.test(code))) return null;
  try { const r = await fetch(base + '/group-info?' + (slug ? 'slug=' + slug : 'code=' + code), { signal: AbortSignal.timeout(3000) }); const j = await r.json(); return j && j.ok ? j.group : null; } catch (_) { return null; }
}

module.exports = async function handler(req, res) {
  try {
    const g = await getGroup(req.query || {});
    const buf = await png(g);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', g ? 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' : 'public, s-maxage=300');
    return res.status(200).send(buf);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Location', '/og-stranger.jpg');
    return res.status(302).end();
  }
};
module.exports._png = png;
module.exports._svg = svgFor;
