// Stranger logo geometry (shared by the page builders and scripts/build-stranger-logo.mjs).
// Two overlapping speech bubbles — green back-left, coral-red front-right, both tails bottom-left — with a thin gap cut
// out of the green one (a mask, so the gap shows whatever is behind: works on any background). The "Stranger" wordmark is
// drawn as round-capped strokes (a bold rounded sans without a font file: the same on every device).
'use strict';

const COLORS = {
  light: { g1: '#12936A', g2: '#0A6B4A', red: '#F2545B', word: '#13261E' },
  dark: { g1: '#4ADE9E', g2: '#4ADE9E', red: '#FF6B6F', word: '#F2FBF6' },
  fav: { g1: '#12936A', g2: '#12936A', red: '#F2545B', word: '#13261E' },   // 16–48 px: flat, the lighter green (reads on light and dark tabs)
  tile: '#063D2E',
};

// a speech bubble on the 64×64 grid: rounded rectangle + a tail at the bottom-left
const bubble = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}`
  + `H${x + 17}L${x + 4.2} ${y + h + 9.4}Q${x + 2.4} ${y + h + 10.6} ${x + 2.9} ${y + h + 8.6}L${x + 5.6} ${y + h - 1.2}`
  + `A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
const BACK = bubble(3, 5, 38, 29, 13);
const FRONT = bubble(22, 21, 39, 29, 13);

/** the two bubbles (SVG content for a 0 0 64 64 viewBox). gap = width of the cut (bigger at small sizes). */
function mark({ theme = 'light', gap = 2.4, gradient = true, id = 's', cls = false } = {}) {
  const c = COLORS[theme];
  const grad = gradient && c.g1 !== c.g2;
  return `<defs>${grad ? `<linearGradient id="${id}g" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="${c.g1}"/><stop offset="1" stop-color="${c.g2}"/></linearGradient>` : ''}`
    + `<mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/><path d="${FRONT}" fill="#000" stroke="#000" stroke-width="${gap * 2}" stroke-linejoin="round"/></mask></defs>`
    + `<path${cls ? ' class="lg-g"' : ''} d="${BACK}" fill="${grad ? `url(#${id}g)` : c.g2}" mask="url(#${id}m)"/><path${cls ? ' class="lg-r"' : ''} d="${FRONT}" fill="${c.red}"/>`;
}

// the wordmark: centre-lines of each letter (baseline 37, x-height 21, cap 13), stroked thick with round caps/joins
const L = {
  S: [19, 'M17 16.5C15.6 14.2 13 13 10 13C5.6 13 2.6 15.4 2.6 18.8C2.6 22.6 5.8 23.8 9.8 24.8C14.2 25.9 17.4 27.2 17.4 31C17.4 34.8 14.2 37 9.8 37C6 37 3.2 35.6 1.6 33'],
  t: [12, 'M4.6 14V31.5C4.6 35.4 6.4 37 9.6 37H10.8M0.6 21.5H10.6'],
  r: [12.5, 'M3 21.5V37M3 28.6C3.6 23.8 6.8 21.3 11.6 21.4'],
  a: [19.5, 'M16.5 21.5V37M16.5 29.2A7.8 7.8 0 1 0 16.5 29.4'],
  n: [19.5, 'M3 21.5V37M3 28.4C3 24 6 21.3 10 21.3C14.2 21.3 16.8 23.9 16.8 28.4V37'],
  g: [19.5, 'M16.5 21.5V38.6C16.5 43.6 13.6 46.2 9.2 46.2C6 46.2 3.6 45 2.2 42.8M16.5 29.2A7.8 7.8 0 1 0 16.5 29.4'],
  e: [18.5, 'M1.6 29.2H16.4C16.4 24.4 13.4 21.3 9 21.3C4.4 21.3 1.4 24.8 1.4 29.2C1.4 33.8 4.6 37 9.2 37C12.2 37 14.4 35.8 15.8 33.8'],
};
const SW = 5.6;   // stroke width: bold
/** "Stranger" as one stroked path → { d, width } */
function wordPath() {
  let x = 0, d = '';
  for (const ch of 'Stranger') {
    const [w, p] = L[ch];
    d += p.replace(/([MLHVCQA])([^MLHVCQAZ]*)/g, (m, cmd, args) => {
      const n = args.trim().split(/[ ,]+/).filter(Boolean).map(Number);
      if (cmd === 'H') return 'H' + +(n[0] + x).toFixed(1);
      if (cmd === 'V') return 'V' + n[0];
      if (cmd === 'A') return `A${n[0]} ${n[1]} ${n[2]} ${n[3]} ${n[4]} ${+(n[5] + x).toFixed(1)} ${n[6]}`;
      return cmd + n.map((v, i) => (i % 2 ? v : +(v + x).toFixed(1))).join(' ');
    });
    x += w + 1.2;
  }
  return { d, width: +(x - 1.2).toFixed(1) };
}
const WORD = wordPath();

/** full logo file: mark + wordmark, 64 high */
function logo(theme) {
  const wx = 76, W = Math.ceil(wx + WORD.width + SW);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 64" width="${W * 2}" height="128" role="img" aria-label="Stranger">`
    + `<title>Stranger</title>${mark({ theme, id: 'l' + theme[0] })}`
    + `<path d="${WORD.d}" transform="translate(${wx} 6)" fill="none" stroke="${COLORS[theme].word}" stroke-width="${SW}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const markSvg = (o = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Stranger"><title>Stranger</title>${mark(o)}</svg>`;
/** the bubbles centred on a #063D2E rounded square; pad = inset (maskable icons keep a safe zone) */
function iconSvg({ pad = 0.16, radius = 14, small = false } = {}) {
  const s = 64 * (1 - 2 * pad), o = 64 * pad;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Stranger"><title>Stranger</title>`
    + `<rect width="64" height="64" rx="${radius}" fill="${COLORS.tile}"/><g transform="translate(${o.toFixed(2)} ${(o + 0.6).toFixed(2)}) scale(${(s / 64).toFixed(4)})">`
    + mark({ theme: 'dark', gap: small ? 3.6 : 2.6, gradient: false, id: 'i' }) + '</g></svg>';
}
/** favicon.svg: flat, a thicker gap; brighter colours in a dark browser */
const faviconSvg = () => markSvg({ theme: 'fav', gap: 3.4, gradient: false, id: 'f' })
  .replace('<title>', '<style>@media (prefers-color-scheme:dark){path[fill="#12936A"]{fill:#4ADE9E}path[fill="#F2545B"]{fill:#FF6B6F}}</style><title>');

// ── inline, for page headers: follows the page's light/dark theme (prefers-color-scheme + data-theme) ──
const THEME_CSS = '.lg-w{stroke:#13261E}'
  + '@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .lg-g{fill:#4ADE9E}:root:not([data-theme=light]) .lg-r{fill:#FF6B6F}:root:not([data-theme=light]) .lg-w{stroke:#F2FBF6}}'
  + ':root[data-theme=dark] .lg-g{fill:#4ADE9E}:root[data-theme=dark] .lg-r{fill:#FF6B6F}:root[data-theme=dark] .lg-w{stroke:#F2FBF6}';
/** the bubbles, inline (decorative: the link/heading next to it says "Stranger") */
const inlineMark = (size = 30, id = 'hm') => `<svg class="lg-mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><style>${THEME_CSS}</style>${mark({ id, cls: true, gap: size <= 32 ? 3 : 2.4 })}</svg>`;
/** mark + wordmark, inline, height in px; role=img with the name */
function inlineLogo(height = 28, id = 'hl') {
  const wx = 76, W = Math.ceil(wx + WORD.width + SW);
  return `<svg class="lg-full" height="${height}" width="${Math.round(height * W / 64)}" viewBox="0 0 ${W} 64" role="img" aria-label="Stranger"><style>${THEME_CSS}</style>`
    + mark({ id, cls: true, gap: 3 }) + `<path class="lg-w" d="${WORD.d}" transform="translate(${wx} 6)" fill="none" stroke-width="${SW}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

module.exports = { COLORS, BACK, FRONT, mark, WORD, SW, logo, markSvg, iconSvg, faviconSvg, inlineMark, inlineLogo };
