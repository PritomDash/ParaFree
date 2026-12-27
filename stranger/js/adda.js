// Stranger — our own home illustration: "চায়ের দোকান আড্ডা" (a tea-stall hangout by the river at night). Drawn for
// Stranger Chat BD — a small tea stall with a kettle and cups, string lights, a banyan tree, a river with a boat and the
// moon, two simple anonymous characters chatting (speech bubbles in the logo's green and red). Light theme = dusk, dark
// theme = night with twinkling stars (colours come from CSS variables, see .adda in stranger.css). The steam rises, the
// lights flicker and the boat drifts — all CSS, switched off for "reduce motion".
const STARS = [[28, 22], [64, 40], [102, 16], [150, 34], [196, 12], [238, 30], [292, 18], [338, 42], [372, 14], [410, 30], [452, 20], [486, 44], [520, 12], [118, 54], [264, 52], [430, 58]];
const BULBS = Array.from({ length: 9 }, (_, i) => { const x = 188 + i * 22, y = 112 + Math.sin((i / 8) * Math.PI) * 12; return [x, y]; });

let seq = 0;
/** @param {{ small?: boolean, label?: string, night?: boolean }} o */
export function addaSvg(o = {}) {
  const u = 'ad' + (++seq);   // gradient ids are per picture: two pictures on one page must not share them
  const stars = STARS.map(([x, y], i) => `<circle class="ad-star" cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 1.8}" style="animation-delay:${(i * 0.37) % 3}s"/>`).join('');
  const bulbs = BULBS.map(([x, y], i) => `<circle class="ad-bulb" cx="${x}" cy="${y + 4}" r="3.2" style="animation-delay:${(i * 0.29) % 2}s"/>`).join('');
  const wire = 'M180 108 ' + BULBS.map(([x, y]) => `L${x} ${y}`).join(' ') + ' L376 108';
  return `<svg class="adda${o.small ? ' adda-sm' : ''}${o.night ? ' adda-night' : ''}" viewBox="0 0 540 260" role="img" aria-label="${o.label || 'চায়ের দোকান আড্ডা — a tea stall by the river at night'}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="${u}Sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ad-sky1"/><stop offset="1" class="ad-sky2"/></linearGradient>
    <linearGradient id="${u}River" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ad-river1"/><stop offset="1" class="ad-river2"/></linearGradient>
    <radialGradient id="${u}Glow" cx=".5" cy=".5" r=".5"><stop offset="0" class="ad-glow1"/><stop offset="1" class="ad-glow2"/></radialGradient>
  </defs>
  <rect width="540" height="260" rx="22" fill="url(#${u}Sky)"/>
  <g class="ad-stars">${stars}</g>
  <circle class="ad-moon" cx="462" cy="58" r="20"/><circle class="ad-moon-cut" cx="471" cy="52" r="17"/>
  <path class="ad-far" d="M0 168 Q60 150 120 160 T240 156 T360 162 T540 154 V176 H0Z"/>
  <rect y="172" width="540" height="88" fill="url(#${u}River)"/>
  <path class="ad-ripple" d="M40 196h40M300 206h56M420 192h34M150 222h44M380 236h50"/>
  <path class="ad-moonpath" d="M448 182h30M444 194h38M452 206h22"/>
  <g transform="translate(20 22)"><g class="ad-boat"><path class="ad-boat-hull" d="M330 198 Q362 212 404 198 L396 206 Q362 216 338 206Z"/><path class="ad-boat-roof" d="M346 198 Q364 184 384 198Z"/><path class="ad-boat-pole" d="M404 170 L396 210"/></g></g>
  <g class="ad-tree"><path class="ad-trunk" d="M70 176 C72 150 66 128 76 108 L86 108 C92 130 88 152 92 176Z"/>
    <path class="ad-root" d="M74 140 C66 152 64 166 62 176M88 136 C96 150 98 164 100 176M80 120 C70 128 60 142 54 168"/>
    <ellipse class="ad-leaves" cx="80" cy="86" rx="66" ry="42"/><ellipse class="ad-leaves2" cx="40" cy="104" rx="36" ry="24"/><ellipse class="ad-leaves2" cx="124" cy="100" rx="40" ry="26"/></g>
  <ellipse class="ad-ground" cx="290" cy="178" rx="210" ry="14"/>
  <circle cx="282" cy="150" r="70" fill="url(#${u}Glow)"/>
  <g class="ad-stall">
    <rect class="ad-stall-back" x="196" y="118" width="172" height="58" rx="6"/>
    <path class="ad-awning" d="M186 118 L378 118 L368 98 L196 98Z"/>
    <path class="ad-awning-stripe" d="M214 98 L208 118M244 98 L240 118M274 98 L272 118M304 98 L304 118M334 98 L336 118M362 98 L366 118"/>
    <rect class="ad-counter" x="190" y="146" width="184" height="12" rx="4"/>
    <rect class="ad-post" x="196" y="118" width="5" height="58"/><rect class="ad-post" x="363" y="118" width="5" height="58"/>
    <g class="ad-kettle"><path class="ad-kettle-body" d="M226 146 C224 132 248 132 246 146Z"/><path class="ad-kettle-spout" d="M246 140 L256 134"/><path class="ad-kettle-lid" d="M232 133 h8"/></g>
    <g class="ad-steam"><path d="M256 128 C252 120 260 116 256 108"/><path d="M262 130 C258 122 266 118 262 110" style="animation-delay:.8s"/></g>
    <rect class="ad-cup" x="272" y="138" width="9" height="9" rx="2"/><rect class="ad-cup" x="286" y="138" width="9" height="9" rx="2"/><rect class="ad-jar" x="320" y="128" width="16" height="19" rx="4"/><rect class="ad-jar" x="340" y="132" width="12" height="15" rx="3"/>
  </g>
  <path class="ad-wire" d="${wire}"/>
  <g class="ad-bulbs">${bulbs}</g>
  <rect class="ad-bench" x="402" y="160" width="74" height="7" rx="3"/><path class="ad-bench-leg" d="M410 167v12M468 167v12"/>
  <g class="ad-person ad-p1"><circle cx="420" cy="134" r="10"/><path d="M406 162 C406 146 434 146 434 162Z"/></g>
  <g class="ad-person ad-p2"><circle cx="458" cy="136" r="10"/><path d="M444 162 C444 148 472 148 472 162Z"/></g>
  <rect class="ad-cup ad-held" x="433" y="150" width="7" height="7" rx="2"/>
  <g class="ad-bubble ad-b1"><rect x="380" y="90" width="44" height="26" rx="12"/><path d="M402 116 l6 8 l2-8Z"/><circle class="ad-dot" cx="392" cy="103" r="2.4"/><circle class="ad-dot" cx="402" cy="103" r="2.4"/><circle class="ad-dot" cx="412" cy="103" r="2.4"/></g>
  <g class="ad-bubble ad-b2"><rect x="462" y="94" width="44" height="26" rx="12"/><path d="M470 120 l-2 8 l8-8Z"/><path class="ad-heart" d="M484 112 l-5-5 a3 3 0 0 1 5-4 a3 3 0 0 1 5 4z"/></g>
</svg>`;
}
