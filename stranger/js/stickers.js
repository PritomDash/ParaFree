// Stranger — our own sticker pack (inline SVG, drawn for ParaFree; includes the dancing cats). Only the sticker id is
// sent over the network — the server accepts the ids in stranger-core/protocol.js STICKERS and nothing else, so there
// are no uploads of any kind.
const INK = '#2b2622';

function cat({ fur = '#f2a65a', dark = '#d9822b', belly = '#fde3c4', eyes = 'open', mouth = 'smile', paws = 'down', extra = '', dance = false }) {
  const eye = (x) => eyes === 'closed' ? `<path d="M${x - 4} 51q4 3 8 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`
    : eyes === 'heart' ? `<path d="M${x} 54l-4-4a2.5 2.5 0 0 1 4-3 2.5 2.5 0 0 1 4 3z" fill="#e63946"/>`
    : eyes === 'laugh' ? `<path d="M${x - 4} 52q4-5 8 0" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="${x}" cy="51" rx="3.4" ry="4.4" fill="${INK}"/><circle cx="${x + 1.2}" cy="49.4" r="1.1" fill="#fff"/>`;
  const mouthSvg = mouth === 'open' ? `<path d="M40 60q5 7 10 0z" fill="#e2747f" stroke="${INK}" stroke-width="1.2"/>`
    : mouth === 'o' ? `<ellipse cx="45" cy="62" rx="3" ry="3.5" fill="${INK}"/>`
    : `<path d="M45 60q-3 4-7 1M45 60q3 4 7 1" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>`;
  const pawL = paws === 'up' ? 'M29 82L14 64' : paws === 'wave' ? 'M29 82L12 70' : 'M29 82L15 100';
  const pawR = paws === 'up' ? 'M61 82L76 64' : paws === 'hold' ? 'M61 82L52 92' : 'M61 82L75 100';
  const end = (d) => d.split('L')[1].split(' ').map(Number);
  const [lx, ly] = end(pawL), [rx, ry] = end(pawR);
  return `<g${dance ? ' class="dance-cat"' : ''}>
    <path d="M62 104C86 100 90 76 80 60" fill="none" stroke="${dark}" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="33" cy="117" rx="10" ry="5.5" fill="${fur}"/><ellipse cx="57" cy="117" rx="10" ry="5.5" fill="${fur}"/>
    <ellipse cx="45" cy="94" rx="24" ry="25" fill="${fur}"/><ellipse cx="45" cy="99" rx="13" ry="16" fill="${belly}"/>
    <path d="${pawL}" stroke="${fur}" stroke-width="9" stroke-linecap="round"/><circle cx="${lx}" cy="${ly}" r="5.5" fill="${belly}"/>
    <path d="${pawR}" stroke="${fur}" stroke-width="9" stroke-linecap="round"/><circle cx="${rx}" cy="${ry}" r="5.5" fill="${belly}"/>
    <path d="M23 42L21 14L40 31ZM67 42L69 14L50 31Z" fill="${fur}"/><path d="M26 36L25 21L35 30ZM64 36L65 21L55 30Z" fill="#f6b6c1"/>
    <ellipse cx="45" cy="51" rx="27" ry="22" fill="${fur}"/>
    <path d="M45 30v8M38 32l2 6M52 32l-2 6" stroke="${dark}" stroke-width="2.6" stroke-linecap="round"/>
    ${eye(36)}${eye(54)}
    <circle cx="30" cy="59" r="4" fill="#f6a5b5" opacity=".55"/><circle cx="60" cy="59" r="4" fill="#f6a5b5" opacity=".55"/>
    <path d="M42.5 57h5l-2.5 3z" fill="#e2747f"/>${mouthSvg}
    ${extra}
  </g>`;
}
const GREY = { fur: '#a3adb8', dark: '#5f6b78', belly: '#e6e9ed' };
const svg = (inner, vb = '0 0 90 125') => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${inner}</svg>`;
const word = (text, bg, fg = '#fff', emoji = '') => svg(`<g transform="rotate(-6 60 50)"><rect x="8" y="22" width="104" height="56" rx="22" fill="${bg}"/>
  <rect x="8" y="22" width="104" height="56" rx="22" fill="none" stroke="#fff" stroke-width="4"/>
  <text x="60" y="${emoji ? 57 : 61}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="${text.length > 5 ? 22 : 28}" fill="${fg}">${text}</text>
  ${emoji ? `<text x="98" y="30" font-size="24">${emoji}</text>` : ''}</g>`, '0 0 120 100');

export const STICKERS = {
  'cat-dance': { label: 'Dancing cat', svg: svg(cat({ paws: 'up', mouth: 'open', dance: true, extra: '<text x="70" y="22" font-size="14" fill="#2d6a4f">♪</text>' })) },
  'cat-dance-2': { label: 'Dancing grey cat', svg: svg(cat({ ...GREY, paws: 'wave', eyes: 'closed', mouth: 'open', dance: true, extra: '<text x="4" y="24" font-size="14" fill="#2d6a4f">♫</text>' })) },
  'cat-wave': { label: 'Cat waving hello', svg: svg(cat({ paws: 'wave' })) },
  'cat-love': { label: 'Cat with heart eyes', svg: svg(cat({ ...GREY, eyes: 'heart', extra: '<path d="M72 30l-5-5a3 3 0 0 1 5-4 3 3 0 0 1 5 4z" fill="#e63946"/>' })) },
  'cat-laugh': { label: 'Cat laughing', svg: svg(cat({ eyes: 'laugh', mouth: 'open', extra: '<path d="M18 48q-3 4 0 7" stroke="#4dabf7" stroke-width="2.5" fill="none" stroke-linecap="round"/>' })) },
  'cat-sleepy': { label: 'Sleepy cat', svg: svg(cat({ ...GREY, eyes: 'closed', mouth: 'o', extra: '<text x="66" y="24" font-size="13" font-weight="800" fill="#6b6660">z z</text>' })) },
  'cat-study': { label: 'Cat studying', svg: svg(cat({ paws: 'hold', extra: '<rect x="44" y="84" width="26" height="18" rx="2" fill="#2d6a4f"/><path d="M57 84v18" stroke="#d8f3dc" stroke-width="1.5"/><circle cx="36" cy="51" r="8" fill="none" stroke="#2b2622" stroke-width="1.6"/><circle cx="54" cy="51" r="8" fill="none" stroke="#2b2622" stroke-width="1.6"/><path d="M44 51h2" stroke="#2b2622" stroke-width="1.6"/>' })) },
  'cat-party': { label: 'Party cat', svg: svg(cat({ ...GREY, paws: 'up', mouth: 'open', extra: '<path d="M38 12L45 -6L52 12Z" fill="#f4a261" transform="translate(0 8)"/><circle cx="45" cy="2" r="3" fill="#e63946"/><circle cx="12" cy="30" r="2.5" fill="#52b788"/><circle cx="80" cy="40" r="2.5" fill="#f4a261"/><circle cx="76" cy="14" r="2" fill="#4dabf7"/>' })) },
  hi: { label: 'Hi!', svg: word('Hi!', '#2d6a4f', '#fff', '👋') },
  thanks: { label: 'Thanks', svg: word('Thanks', '#52b788', '#0b2a1c', '🙏') },
  lol: { label: 'LOL', svg: word('LOL', '#f4a261', '#3b2205', '😂') },
  gg: { label: 'GG', svg: word('GG', '#4c6ef5', '#fff', '🎮') },
  wow: { label: 'Wow', svg: word('WOW', '#7048e8', '#fff', '✨') },
  sorry: { label: 'Sorry', svg: word('Sorry', '#868e96', '#fff', '🥺') },
  bye: { label: 'Bye', svg: word('Bye!', '#e8590c', '#fff', '👋') },
  tea: { label: 'Tea?', svg: word('Tea?', '#a0522d', '#fff', '🍵') },
};
export const stickerSvg = (id) => (STICKERS[id] ? STICKERS[id].svg : '');
