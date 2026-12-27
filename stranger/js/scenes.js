// Stranger — six live Bangladesh scenes, drawn for Stranger Chat BD (all original): layered inline SVG (sky · far · mid ·
// near · foreground) with small ambient motion in CSS (scenes.css). Colours come from CSS variables set by the time of
// day in Bangladesh (dawn / day / dusk / night) and by dark mode (always night). Characters are simple and faceless, in
// the logo's green and coral. No landmarks, no maps — everyday scenes only.
// API: sceneSvg(id, {tod}) → string · pickScene() → id (a different one each visit) · mountScene(el, opts) → controller.

export const SCENES = [
  { id: 'tea', bn: 'চায়ের দোকান আড্ডা', en: 'Tea-stall hangout', focus: 'xMaxYMid' },
  { id: 'river', bn: 'নদীতে নৌকা', en: 'Boat on the river' },
  { id: 'kites', bn: 'ছাদে ঘুড়ি', en: 'Kites on the rooftop', focus: 'xMidYMax' },
  { id: 'rain', bn: 'বৃষ্টির দিন', en: 'A rainy day' },
  { id: 'campus', bn: 'ক্যাম্পাস আড্ডা', en: 'Campus hangout' },
  { id: 'winter', bn: 'শীতের সকাল', en: 'Winter morning' },
];

/** Bangladesh time (UTC+6, no DST): dawn 5–7, day 7–16, dusk 16–19, night otherwise */
export function bdTimeOfDay(now = Date.now()) {
  const h = new Date(now + 6 * 3600e3).getUTCHours();
  return h >= 5 && h < 7 ? 'dawn' : h >= 7 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night';
}

const LS_KEY = 'stranger_scene_last';
/** a different scene on each visit: never one of the last two shown */
export function pickScene(rand = Math.random) {
  let last = [];
  try { last = JSON.parse(localStorage.getItem(LS_KEY) || '[]'); if (!Array.isArray(last)) last = []; } catch (_) { last = []; }
  const pool = SCENES.map((s) => s.id).filter((id) => !last.includes(id));
  const id = pool[Math.floor(rand() * pool.length)] || 'tea';
  try { localStorage.setItem(LS_KEY, JSON.stringify([id, ...last].slice(0, 2))); } catch (_) {}
  return id;
}
export const nextScene = (id) => SCENES[(SCENES.findIndex((s) => s.id === id) + 1) % SCENES.length].id;

// ── shared bits ──
const person = (x, y, c, s = 1, extra = '') => `<g class="sc-person" transform="translate(${x} ${y}) scale(${s})" fill="var(--${c})"><circle cx="0" cy="-34" r="11"/><path d="M-15 0 C-15 -22 15 -22 15 0Z"/>${extra}</g>`;
const bubble = (x, y, c, kind, delay = 0) => `<g transform="translate(${x} ${y})"><g class="sc-bubble" style="animation-delay:${delay}s"><rect x="-24" y="-16" width="48" height="28" rx="14" fill="var(--${c})"/><path d="M${c === 'coral' ? '10 12 l6 9 l1-9' : '-10 12 l-6 9 l-1-9'}Z" fill="var(--${c})"/>${kind === 'dots' ? '<circle class="sc-dot" cx="-10" cy="-2" r="2.6" fill="#fff"/><circle class="sc-dot" cx="0" cy="-2" r="2.6" fill="#fff" style="animation-delay:.2s"/><circle class="sc-dot" cx="10" cy="-2" r="2.6" fill="#fff" style="animation-delay:.4s"/>' : kind === 'heart' ? '<path d="M0 6 l-7-7 a4 4 0 0 1 7-5 a4 4 0 0 1 7 5z" fill="#fff"/>' : '<path d="M-9 -2 h18 M-9 4 h11" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'}</g></g>`;
const stars = (n, w, h, seed = 7) => { let s = '', r = seed; for (let i = 0; i < n; i++) { r = (r * 9301 + 49297) % 233280; const x = (r / 233280) * w; r = (r * 9301 + 49297) % 233280; const y = (r / 233280) * h; s += `<circle class="sc-star" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${i % 4 ? 1.1 : 1.8}" style="animation-delay:${(i * 0.41) % 3}s"/>`; } return `<g class="sc-stars">${s}</g>`; };
const sky = (u) => `<defs><linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky1)"/><stop offset="1" stop-color="var(--sky2)"/></linearGradient><linearGradient id="${u}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--water1)"/><stop offset="1" stop-color="var(--water2)"/></linearGradient><radialGradient id="${u}g" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="var(--glow)"/><stop offset="1" stop-color="var(--glow)" stop-opacity="0"/></radialGradient></defs><rect width="600" height="400" fill="url(#${u}s)"/>`;
const sunMoon = (x, y) => `<circle class="sc-sun" cx="${x}" cy="${y}" r="26"/><g class="sc-moon"><circle cx="${x}" cy="${y}" r="20" fill="var(--moon)"/><circle cx="${x + 9}" cy="${y - 6}" r="17" fill="var(--sky1)" opacity=".92"/></g>`;
const L = (d, inner, cls = '') => `<g class="sc-L ${cls}" style="--d:${d}">${inner}</g>`;
const bulbs = (x0, x1, y, sag, n) => { let p = `M${x0} ${y}`, b = ''; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, yy = y + Math.sin((i / n) * Math.PI) * sag; p += ` L${x.toFixed(0)} ${yy.toFixed(0)}`; b += `<circle class="sc-bulb" cx="${x.toFixed(0)}" cy="${(yy + 5).toFixed(0)}" r="4" style="animation-delay:${(i * 0.31) % 2}s"/>`; } return `<path d="${p}" class="sc-wire"/>${b}`; };
const steam = (x, y) => `<g class="sc-steam" transform="translate(${x} ${y})"><path d="M0 0 C-5 -9 5 -15 0 -25"/><path d="M8 2 C3 -7 13 -13 8 -23" style="animation-delay:1s"/></g>`;

const DRAW = {
  // 1) চায়ের দোকান আড্ডা — tea stall by the river, string lights, kettle steam, two chatters on a bench
  tea: (u) => sky(u) + stars(40, 600, 170) + sunMoon(500, 70)
    + L(0.15, `<path class="sc-far" d="M0 222 Q80 200 160 212 T330 206 T470 214 T600 204 V240 H0Z"/>`)
    + `<rect y="232" width="600" height="168" fill="url(#${u}w)"/><path class="sc-shimmer" d="M60 270h50M330 300h70M470 262h40M180 330h60M420 350h70M90 372h40"/>`
    + L(0.35, `<g class="sc-glide"><path d="M372 300 Q412 318 462 300 L452 311 Q412 324 380 311Z" fill="var(--wood)"/><path d="M392 300 Q414 282 438 300Z" fill="var(--roof)"/><path d="M462 262 L452 316" stroke="var(--wood)" stroke-width="2.5"/></g>`)
    + L(0.5, `<path d="M70 238 C73 200 64 172 78 146 L92 146 C99 174 94 204 98 238Z" fill="var(--trunk)"/><path d="M76 190 C66 206 63 222 60 238M94 184 C104 202 106 220 108 238" stroke="var(--trunk)" stroke-width="3.5" fill="none"/><ellipse cx="84" cy="118" rx="84" ry="54" fill="var(--leaf)"/><ellipse cx="34" cy="142" rx="44" ry="30" fill="var(--leaf2)"/><ellipse cx="140" cy="136" rx="48" ry="32" fill="var(--leaf2)"/>`)
    + L(0.7, `<ellipse cx="320" cy="240" rx="250" ry="16" fill="var(--ground)"/><circle cx="300" cy="200" r="90" fill="url(#${u}g)"/>
      <rect x="196" y="158" width="200" height="78" rx="6" fill="var(--stall)"/><path d="M184 158 H408 L396 132 H196Z" fill="var(--coral)"/><path d="M218 132 L212 158M252 132 L248 158M288 132 L286 158M322 132 L322 158M356 132 L358 158M388 132 L392 158" stroke="var(--awning)" stroke-width="8"/>
      <rect x="190" y="196" width="212" height="13" rx="4" fill="var(--wood)"/><rect x="198" y="158" width="6" height="78" fill="var(--wood)"/><rect x="388" y="158" width="6" height="78" fill="var(--wood)"/>
      <path d="M230 196 C228 178 256 178 254 196Z" fill="var(--steel)"/><path d="M254 188 L266 180" stroke="var(--steel)" stroke-width="3.5" stroke-linecap="round"/>${steam(266, 174)}
      <rect x="282" y="186" width="10" height="10" rx="2" fill="var(--cup)"/><rect x="298" y="186" width="10" height="10" rx="2" fill="var(--cup)"/><rect x="342" y="174" width="18" height="22" rx="4" fill="var(--jar)"/><rect x="364" y="178" width="14" height="18" rx="3" fill="var(--jar)"/>
      ${bulbs(184, 408, 150, 12, 10)}`)
    + L(1, `<rect x="438" y="214" width="100" height="8" rx="4" fill="var(--wood)"/><path d="M448 222v16M528 222v16" stroke="var(--wood)" stroke-width="5"/>${person(462, 214, 'green')}${person(512, 216, 'coral')}<rect x="476" y="196" width="8" height="8" rx="2" fill="var(--cup)"/>${bubble(436, 150, 'green', 'dots')}${bubble(540, 156, 'coral', 'heart', 2)}`),

  // 2) নদীতে নৌকা — sunset river, a sailing nouka, water lilies, birds
  river: (u) => sky(u) + stars(34, 600, 160, 11) + `<circle class="sc-sun sc-bigsun" cx="300" cy="206" r="54"/>` + `<g class="sc-moon"><circle cx="460" cy="78" r="20" fill="var(--moon)"/><circle cx="469" cy="72" r="17" fill="var(--sky1)" opacity=".92"/></g>`
    + L(0.1, `<g class="sc-birds"><path d="M120 90 q8 -8 16 0 q8 -8 16 0"/><path d="M160 70 q6 -6 12 0 q6 -6 12 0"/><path d="M96 66 q5 -5 10 0 q5 -5 10 0"/></g>`)
    + L(0.2, `<path class="sc-far" d="M0 214 C30 196 50 206 70 196 C96 184 110 200 140 192 C170 182 200 200 230 196 L230 222 H0Z"/><path class="sc-far" d="M370 200 C400 186 430 198 460 188 C500 176 540 196 600 186 V222 H370Z"/><path d="M0 220 H600" stroke="var(--far)" stroke-width="6"/>`)
    + `<rect y="220" width="600" height="180" fill="url(#${u}w)"/><path class="sc-sunpath" d="M262 236h76M250 252h100M270 270h60M282 290h36"/><path class="sc-shimmer" d="M40 262h60M460 250h50M120 312h70M420 330h80M30 360h50M520 372h50"/>`
    + L(0.55, `<g class="sc-glide sc-glide-slow"><path d="M180 292 Q240 318 320 292 L306 306 Q240 326 196 306Z" fill="var(--wood)"/><path d="M246 292 L246 196" stroke="var(--wood)" stroke-width="3"/><path class="sc-sail" d="M249 202 Q296 236 290 286 L249 286Z" fill="var(--sail)"/><path d="M243 210 Q214 246 222 286 L243 286Z" fill="var(--sail2)"/>${person(278, 292, 'coral', 0.6)}</g>`)
    + L(1, `<g class="sc-lilies"><ellipse cx="70" cy="368" rx="36" ry="10" fill="var(--leaf)"/><ellipse cx="128" cy="384" rx="28" ry="8" fill="var(--leaf2)"/><ellipse cx="520" cy="362" rx="40" ry="11" fill="var(--leaf)"/><ellipse cx="470" cy="388" rx="26" ry="8" fill="var(--leaf2)"/><path d="M66 358 l6 -14 l6 14 l-6 4z M58 360 l8 -10 l4 10z M78 360 l-4 -10 l10 8z" fill="var(--lily)"/><path d="M516 352 l6 -14 l6 14 l-6 4z M508 354 l8 -10 l4 10z" fill="var(--lily)"/></g>`),

  // 3) ছাদে ঘুড়ি — rooftop afternoon: kites, water tank, clothesline, a generic city
  kites: (u) => sky(u) + stars(36, 600, 180, 19) + sunMoon(90, 70)
    + L(0.1, `<g class="sc-clouds"><path class="sc-cloud" d="M120 110 a22 22 0 0 1 40 -8 a18 18 0 0 1 30 12 h-70z"/><path class="sc-cloud" style="animation-delay:-9s" d="M380 80 a20 20 0 0 1 36 -6 a16 16 0 0 1 26 10 h-62z"/></g>`)
    + L(0.25, `<g class="sc-city">${[[0, 220, 60], [64, 196, 44], [112, 232, 70], [186, 182, 40], [230, 210, 64], [298, 170, 52], [354, 214, 60], [418, 190, 48], [470, 226, 70], [544, 200, 56]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${300 - y}" fill="var(--far)"/>` + Array.from({ length: 6 }, (_, i) => `<rect class="sc-win" x="${x + 8 + (i % 2) * (w / 2 - 4)}" y="${y + 14 + Math.floor(i / 2) * 22}" width="8" height="10" style="animation-delay:${((x + i) % 7) * 0.5}s"/>`).join('')).join('')}</g>`)
    + L(0.6, `<rect y="290" width="600" height="110" fill="var(--roofTop)"/><rect y="282" width="600" height="14" fill="var(--parapet)"/><g transform="translate(470 196)"><rect x="0" y="20" width="70" height="66" rx="8" fill="var(--tank)"/><ellipse cx="35" cy="20" rx="35" ry="10" fill="var(--tank2)"/><path d="M8 86 v14 M62 86 v14" stroke="var(--wood)" stroke-width="5"/></g><path d="M40 250 L300 262" stroke="var(--ink)" stroke-width="1.4" opacity=".5"/><rect x="90" y="252" width="22" height="26" fill="var(--coral)" opacity=".9"/><rect x="140" y="254" width="26" height="30" fill="var(--green)" opacity=".85"/><rect x="200" y="257" width="20" height="24" fill="var(--sail)"/>`)
    + L(0.9, `${person(250, 330, 'green')}${person(330, 334, 'coral')}<path d="M262 300 L380 120" class="sc-string"/><path d="M340 306 L200 150" class="sc-string"/>`)
    + L(0.4, `<g class="sc-kite" style="--k:-4deg"><path d="M380 96 l18 24 l-18 26 l-18 -26z" fill="var(--coral)"/><path d="M380 96 v50 M362 120 h36" stroke="#fff" stroke-width="1.5" opacity=".7"/><path d="M380 146 q6 12 -2 22 q-8 10 2 20" class="sc-tail"/></g><g class="sc-kite" style="--k:5deg;animation-delay:-2s"><path d="M200 124 l16 22 l-16 24 l-16 -24z" fill="var(--green)"/><path d="M200 170 q-6 10 2 20 q8 10 -2 18" class="sc-tail"/></g><g class="sc-kite" style="--k:-6deg;animation-delay:-4s"><path d="M520 60 l11 15 l-11 16 l-11 -16z" fill="var(--sail)"/></g>`),

  // 4) বৃষ্টির দিন — rainy window: chai on the sill, a phone with chat bubbles, drops running down
  rain: (u) => sky(u) + stars(20, 600, 300, 23)
    + L(0.15, `<g class="sc-city sc-blur">${[[40, 200, 70], [120, 160, 60], [190, 230, 80], [290, 180, 70], [370, 210, 60], [440, 150, 70], [520, 220, 70]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${330 - y}" fill="var(--far)"/>` + Array.from({ length: 4 }, (_, i) => `<rect class="sc-win" x="${x + 10 + (i % 2) * (w / 2)}" y="${y + 16 + Math.floor(i / 2) * 26}" width="10" height="12" style="animation-delay:${((x + i) % 5) * 0.6}s"/>`).join('')).join('')}</g>`)
    + `<g class="sc-rain">${Array.from({ length: 34 }, (_, i) => `<path d="M${(i * 53) % 600} ${(i * 37) % 300 - 40} l-6 22" style="animation-delay:${((i * 0.13) % 1).toFixed(2)}s"/>`).join('')}</g>`
    + L(0.5, `<g class="sc-drops">${Array.from({ length: 12 }, (_, i) => `<g class="sc-drop" style="animation-delay:${(i * 0.9) % 7}s;animation-duration:${5 + (i % 4)}s"><ellipse cx="${30 + ((i * 97) % 540)}" cy="${40 + ((i * 53) % 120)}" rx="3" ry="4.5"/></g>`).join('')}</g>`)
    + L(0.7, `<path d="M0 0 H600 V400 H0Z M28 24 V316 H572 V24Z" fill="var(--frame)" fill-rule="evenodd"/><path d="M300 24 V316 M28 170 H572" stroke="var(--frame)" stroke-width="10"/><rect x="0" y="316" width="600" height="84" fill="var(--sill)"/><rect x="0" y="312" width="600" height="10" fill="var(--frame)"/>`)
    + L(1, `<g transform="translate(150 316)"><path d="M-22 -40 h44 l-5 40 h-34z" fill="var(--cup)"/><path d="M22 -32 a10 10 0 0 1 0 18" stroke="var(--cup)" stroke-width="5" fill="none"/><ellipse cx="0" cy="-40" rx="22" ry="5" fill="var(--chai)"/>${steam(-6, -48)}</g>
      <g transform="translate(380 330) rotate(-8)"><rect x="-46" y="-110" width="92" height="120" rx="14" fill="var(--phone)"/><rect x="-40" y="-100" width="80" height="96" rx="8" fill="var(--screen)"/>
      <g class="sc-pop" style="animation-delay:.3s"><rect x="-34" y="-92" width="50" height="16" rx="8" fill="var(--green)"/></g><g class="sc-pop" style="animation-delay:1.3s"><rect x="-14" y="-70" width="48" height="16" rx="8" fill="var(--coral)"/></g><g class="sc-pop" style="animation-delay:2.3s"><rect x="-34" y="-48" width="40" height="16" rx="8" fill="var(--green)"/></g><g class="sc-pop" style="animation-delay:3.3s"><rect x="-6" y="-26" width="40" height="16" rx="8" fill="var(--coral)"/><circle cx="6" cy="-18" r="2" fill="#fff"/><circle cx="14" cy="-18" r="2" fill="#fff"/><circle cx="22" cy="-18" r="2" fill="#fff"/></g></g>`),

  // 5) ক্যাম্পাস আড্ডা — friends on steps under a krishnachura tree, red flowers falling
  campus: (u) => sky(u) + stars(34, 600, 170, 29) + sunMoon(520, 64)
    + L(0.15, `<rect x="40" y="170" width="300" height="90" fill="var(--far)"/>${Array.from({ length: 9 }, (_, i) => `<rect class="sc-win" x="${56 + i * 32}" y="${188 + (i % 2) * 34}" width="16" height="20" style="animation-delay:${(i % 5) * 0.7}s"/>`).join('')}<rect x="30" y="160" width="320" height="12" fill="var(--far)"/>`)
    + L(0.3, `<rect y="258" width="600" height="142" fill="var(--ground2)"/>`)
    + L(0.55, `<path d="M420 300 C424 250 414 214 430 180 L446 180 C456 214 448 252 452 300Z" fill="var(--trunk)"/><path d="M432 214 C410 196 390 192 370 194M444 206 C470 190 494 190 514 196" stroke="var(--trunk)" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="438" cy="148" rx="130" ry="66" fill="var(--flame)"/><ellipse cx="360" cy="182" rx="60" ry="34" fill="var(--flame2)"/><ellipse cx="520" cy="176" rx="64" ry="36" fill="var(--flame2)"/><ellipse cx="440" cy="114" rx="70" ry="34" fill="var(--flame3)"/>`)
    + L(0.8, `<rect x="60" y="300" width="420" height="20" fill="var(--step)"/><rect x="40" y="320" width="460" height="22" fill="var(--step2)"/><rect x="20" y="342" width="500" height="58" fill="var(--step)"/>${person(150, 300, 'green')}${person(206, 302, 'coral')}${person(300, 322, 'green', 0.95)}${bubble(128, 236, 'green', 'text')}${bubble(240, 240, 'coral', 'dots', 1.5)}<rect x="330" y="306" width="30" height="14" rx="3" fill="var(--sail)"/>`)
    + `<g class="sc-petals">${Array.from({ length: 14 }, (_, i) => `<path class="sc-petal" d="M${330 + ((i * 47) % 240)} ${110 + ((i * 29) % 60)} q4 -6 8 0 q-4 6 -8 0z" style="animation-delay:${(i * 0.7) % 8}s;animation-duration:${7 + (i % 4)}s"/>`).join('')}</g>`,

  // 6) শীতের সকাল — foggy village morning: bhapa pitha stall with steam, mustard field
  winter: (u) => sky(u) + stars(28, 600, 150, 31) + sunMoon(140, 84)
    + L(0.15, `<path class="sc-far" d="M0 210 Q90 190 180 204 T360 198 T600 206 V230 H0Z"/>${[[60, 196], [150, 202], [420, 196], [510, 200]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-18" y="-16" width="36" height="22" fill="var(--hut)"/><path d="M-24 -14 L0 -32 L24 -14Z" fill="var(--tin)"/></g>`).join('')}`)
    + L(0.3, `<rect y="226" width="600" height="174" fill="var(--field)"/>${Array.from({ length: 7 }, (_, i) => `<path d="M0 ${240 + i * 22} Q300 ${232 + i * 22} 600 ${242 + i * 22}" stroke="var(--field2)" stroke-width="7" fill="none"/>`).join('')}`)
    + `<g class="sc-fog"><rect class="sc-fogband" x="-200" y="186" width="1000" height="30" rx="15"/><rect class="sc-fogband" style="animation-delay:-8s" x="-200" y="230" width="1000" height="24" rx="12"/></g>`
    + L(0.75, `<g transform="translate(330 306)"><rect x="-90" y="-8" width="180" height="12" rx="4" fill="var(--wood)"/><path d="M-80 4 v34 M80 4 v34" stroke="var(--wood)" stroke-width="5"/><path d="M-40 -8 C-40 -36 0 -40 0 -40 C0 -40 40 -36 40 -8Z" fill="var(--clay)"/><ellipse cx="0" cy="-40" rx="22" ry="6" fill="var(--steel)"/>${steam(-6, -46)}${steam(10, -48)}<circle cx="58" cy="-14" r="7" fill="var(--pitha)"/><circle cx="72" cy="-14" r="7" fill="var(--pitha)"/><circle cx="65" cy="-24" r="7" fill="var(--pitha)"/></g>${person(218, 306, 'green', 1, '<path d="M-17 -18 h34 v6 h-34z" fill="var(--shawl)"/>')}${person(458, 312, 'coral', 0.95, '<path d="M-17 -18 h34 v6 h-34z" fill="var(--shawl)"/>')}`)
    + L(1, `<g class="sc-mustard">${Array.from({ length: 18 }, (_, i) => `<circle cx="${(i * 37) % 600}" cy="${360 + ((i * 13) % 34)}" r="${4 + (i % 3)}" fill="var(--flower)"/>`).join('')}</g>`),
};

let seq = 0;
/** one scene as an SVG string (fills its box edge to edge) */
export function sceneSvg(id, o = {}) {
  const u = 'sc' + (++seq);
  const s = SCENES.find((x) => x.id === id) || SCENES[0];
  const label = o.lang === 'en' ? s.en : s.bn;
  return `<svg class="scene-svg" data-scene="${s.id}" viewBox="0 0 600 400" preserveAspectRatio="${s.focus || 'xMidYMid'} slice" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${DRAW[s.id](u)}</svg>`;
}

/**
 * Put a live scene into `el` (a .scene box): time-of-day palette, crossfade to the next scene every `everyMs`,
 * mouse parallax (fine pointers only), paused while the tab is hidden; reduce motion → still picture, no rotation.
 */
export function mountScene(el, o = {}) {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let id = o.scene || pickScene();
  el.classList.add('scene');
  const paint = () => { el.dataset.tod = o.tod || bdTimeOfDay(); };
  paint();
  const layer = (sid) => { const d = document.createElement('div'); d.className = 'scene-layer'; d.innerHTML = sceneSvg(sid, o); return d; };
  let cur = layer(id); cur.classList.add('on'); el.prepend(cur);
  let timer = 0;
  const swap = () => {
    if (document.hidden || !el.isConnected) return;
    id = nextScene(id); paint();
    const nx = layer(id); el.prepend(nx);
    requestAnimationFrame(() => { nx.classList.add('on'); cur.classList.remove('on'); const old = cur; cur = nx; setTimeout(() => old.remove(), 1400); });
    el.dispatchEvent(new CustomEvent('scenechange', { detail: id }));
  };
  if (!reduce && o.everyMs !== 0) timer = setInterval(swap, o.everyMs || 20000);
  const vis = () => el.classList.toggle('paused', document.hidden);
  document.addEventListener('visibilitychange', vis);
  let onMove = null;
  if (!reduce && typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches) {
    let raf = 0;
    onMove = (e) => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const r = el.getBoundingClientRect(); el.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3)); el.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3)); }); };
    window.addEventListener('pointermove', onMove, { passive: true });
  }
  return {
    get scene() { return id; },
    next: swap,
    stop() { clearInterval(timer); document.removeEventListener('visibilitychange', vis); if (onMove) window.removeEventListener('pointermove', onMove); },
  };
}
