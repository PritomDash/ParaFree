// Stranger — our own built-in avatars (inline SVG, drawn here; only the id + colour index travel). No photo uploads.
// Must stay in sync with AVATAR_IDS / COLORS in stranger-core/masks.js (a test checks it).
export const COLORS = ['#2d6a4f', '#52b788', '#f4a261', '#e76f51', '#e9c46a', '#2a9d8f', '#457b9d', '#8e7dbe', '#d977a0', '#6c757d', '#bc6c25', '#3a86ff'];

const K = '#1d1b18', W = '#ffffff', F = '#fff4e6', P = '#f7a8b8';
const eyes = (y = 20, dx = 5, r = 1.8) => `<circle cx="${20 - dx}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${20 + dx}" cy="${y}" r="${r}" fill="${K}"/>`;
const smile = (y = 25, w = 4) => `<path d="M${20 - w} ${y}q${w} ${w * 0.8} ${w * 2} 0" fill="none" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>`;
const blush = (y = 24) => `<circle cx="12.5" cy="${y}" r="2" fill="${P}" opacity=".8"/><circle cx="27.5" cy="${y}" r="2" fill="${P}" opacity=".8"/>`;
const face = (fill = F, r = 12, cy = 22) => `<circle cx="20" cy="${cy}" r="${r}" fill="${fill}"/>`;
const catHead = (fill = F) => `<path d="M9 14l2-8 7 5zM31 14l-2-8-7 5z" fill="${fill}"/>${face(fill)}`;
const catFace = () => `${eyes(21)}<path d="M19 24h2l-1 1.3z" fill="${K}"/><path d="M20 25.3q-1.5 1.8-3 .8M20 25.3q1.5 1.8 3 .8" fill="none" stroke="${K}" stroke-width="1.2" stroke-linecap="round"/><path d="M8 23h6M8 26l6-1M32 23h-6M32 26l-6-1" stroke="${K}" stroke-width=".8"/>`;
const yellow = '#ffd166';

const A = {
  cat: () => catHead() + catFace(),
  fox: () => `<path d="M8 12l4-7 6 7zM32 12l-4-7-6 7z" fill="#f08a3c"/><path d="M8 13q12-6 24 0l-4 12q-8 8-16 0z" fill="#f08a3c"/><path d="M12 22q8 10 16 0q-8 5-16 0z" fill="${W}"/>${eyes(19)}<circle cx="20" cy="26" r="1.6" fill="${K}"/>`,
  bear: () => `<circle cx="11" cy="12" r="4.5" fill="#a0714f"/><circle cx="29" cy="12" r="4.5" fill="#a0714f"/>${face('#a0714f')}<ellipse cx="20" cy="26" rx="5" ry="3.6" fill="${F}"/>${eyes(20)}<ellipse cx="20" cy="24.6" rx="1.8" ry="1.2" fill="${K}"/>`,
  panda: () => `<circle cx="11" cy="12" r="4.5" fill="${K}"/><circle cx="29" cy="12" r="4.5" fill="${K}"/>${face(W)}<ellipse cx="15" cy="20.5" rx="3" ry="3.6" fill="${K}"/><ellipse cx="25" cy="20.5" rx="3" ry="3.6" fill="${K}"/><circle cx="15.4" cy="20" r="1" fill="${W}"/><circle cx="25.4" cy="20" r="1" fill="${W}"/><ellipse cx="20" cy="25.5" rx="1.8" ry="1.2" fill="${K}"/>`,
  rabbit: () => `<ellipse cx="15" cy="9" rx="3" ry="8" fill="${W}"/><ellipse cx="25" cy="9" rx="3" ry="8" fill="${W}"/><ellipse cx="15" cy="9" rx="1.4" ry="5.5" fill="${P}"/><ellipse cx="25" cy="9" rx="1.4" ry="5.5" fill="${P}"/>${face(W, 11, 24)}${eyes(23)}<path d="M19 26h2l-1 1.2z" fill="${P}"/>${blush(27)}`,
  owl: () => `<path d="M9 12l4 4M31 12l-4 4" stroke="#8a5a3b" stroke-width="3" stroke-linecap="round"/>${face('#8a5a3b', 13, 22)}<circle cx="15" cy="20" r="5" fill="${W}"/><circle cx="25" cy="20" r="5" fill="${W}"/><circle cx="15" cy="20" r="2.3" fill="${K}"/><circle cx="25" cy="20" r="2.3" fill="${K}"/><path d="M18.5 25h3l-1.5 3z" fill="#f4a261"/>`,
  frog: () => `<circle cx="13" cy="13" r="5" fill="#7cc36a"/><circle cx="27" cy="13" r="5" fill="#7cc36a"/>${face('#7cc36a', 12, 23)}<circle cx="13" cy="13" r="2.2" fill="${K}"/><circle cx="27" cy="13" r="2.2" fill="${K}"/><path d="M12 25q8 6 16 0" fill="none" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>${blush(25)}`,
  dog: () => `${face('#d9a066')}<path d="M8 14q-1 10 4 12l2-12zM32 14q1 10-4 12l-2-12z" fill="#8a5a3b"/><ellipse cx="20" cy="26" rx="5" ry="3.5" fill="${F}"/>${eyes(20)}<ellipse cx="20" cy="24.5" rx="2" ry="1.4" fill="${K}"/><path d="M20 27v1.5" stroke="${K}" stroke-width="1.2"/>`,
  tiger: () => `<circle cx="11" cy="12" r="4" fill="#f08a3c"/><circle cx="29" cy="12" r="4" fill="#f08a3c"/>${face('#f08a3c')}<path d="M20 10v4M14 11l1 3M26 11l-1 3M8.5 21h4M8.5 24h3.5M31.5 21h-4M31.5 24h-3.5" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="20" cy="26" rx="5" ry="3.4" fill="${W}"/>${eyes(20)}<path d="M18.6 24h2.8l-1.4 1.5z" fill="${K}"/>`,
  lion: () => `<circle cx="20" cy="21" r="16" fill="#c9822c"/>${face('#f3c26b', 11, 22)}${eyes(20, 4.5)}<path d="M18.6 24h2.8l-1.4 1.5z" fill="${K}"/>${smile(26, 3)}`,
  koala: () => `<circle cx="10" cy="15" r="6" fill="#9aa3ab"/><circle cx="30" cy="15" r="6" fill="#9aa3ab"/><circle cx="10" cy="15" r="3.4" fill="${P}"/><circle cx="30" cy="15" r="3.4" fill="${P}"/>${face('#b8c0c7', 11, 22)}${eyes(19.5, 4.5)}<ellipse cx="20" cy="24" rx="2.8" ry="3.6" fill="${K}"/>`,
  penguin: () => `${face(K, 13, 21)}<path d="M11 22q0-8 9-6q9-2 9 6q0 9-9 9t-9-9z" fill="${W}"/>${eyes(21, 4)}<path d="M18 24h4l-2 2.4z" fill="#f4a261"/>`,
  mouse: () => `<circle cx="10" cy="13" r="6" fill="#9aa3ab"/><circle cx="30" cy="13" r="6" fill="#9aa3ab"/><circle cx="10" cy="13" r="3.5" fill="${P}"/><circle cx="30" cy="13" r="3.5" fill="${P}"/>${face('#b8c0c7', 11, 23)}${eyes(22, 4)}<circle cx="20" cy="26" r="1.5" fill="${P}"/><path d="M11 25h5M11 27.5l5-1M29 25h-5M29 27.5l-5-1" stroke="${K}" stroke-width=".7"/>`,
  pig: () => `<path d="M10 12l4 4-5 1zM30 12l-4 4 5 1z" fill="#f4a3b4"/>${face('#f7b8c4')}${eyes(19.5)}<ellipse cx="20" cy="25" rx="4.5" ry="3.2" fill="#ef8fa3"/><circle cx="18.4" cy="25" r="1" fill="${K}"/><circle cx="21.6" cy="25" r="1" fill="${K}"/>`,
  monkey: () => `<circle cx="8.5" cy="21" r="4" fill="#8a5a3b"/><circle cx="31.5" cy="21" r="4" fill="#8a5a3b"/>${face('#8a5a3b')}<path d="M12 21q0-6 8-5q8-1 8 5q0 9-8 9t-8-9z" fill="#e8c39e"/>${eyes(20, 3.5)}${smile(25.5, 3)}`,
  chick: () => `<path d="M18 9q2-4 4 0" fill="none" stroke="#f4a261" stroke-width="1.6"/>${face(yellow, 13, 22)}${eyes(20, 4.5)}<path d="M17.5 23.5h5l-2.5 3z" fill="#f08a3c"/>${blush(24)}`,
  'mask-domino': () => `${face(F, 13)}<path d="M7 18q13-6 26 0q-2 7-7 6l-4-2h-4l-4 2q-5 1-7-6z" fill="${K}"/><ellipse cx="14.5" cy="19.6" rx="2.6" ry="1.8" fill="${F}"/><ellipse cx="25.5" cy="19.6" rx="2.6" ry="1.8" fill="${F}"/>${smile(28, 3)}`,
  'mask-carnival': () => `<path d="M12 12q-3-7 1-9M20 10q0-7 3-8M28 12q3-7-1-9" stroke="#e9c46a" stroke-width="2" fill="none" stroke-linecap="round"/>${face(F, 12)}<path d="M7 19q13-8 26 0q-3 8-8 6l-5-3-5 3q-5 2-8-6z" fill="#8e44ad"/><path d="M7 19q13-8 26 0" fill="none" stroke="#e9c46a" stroke-width="1.4"/><ellipse cx="14.5" cy="20" rx="2.4" ry="1.6" fill="${K}"/><ellipse cx="25.5" cy="20" rx="2.4" ry="1.6" fill="${K}"/>${smile(28, 3)}`,
  ninja: () => `${face(K, 13, 21)}<rect x="9" y="17" width="22" height="7" rx="3.5" fill="${F}"/>${eyes(20.5, 4.5, 1.7)}<path d="M31 18l5-3M31 21l5 1" stroke="${K}" stroke-width="2" stroke-linecap="round"/>`,
  hero: () => `${face(F, 13)}<path d="M8 17q12-5 24 0v5q-6-3-12 0q-6-3-12 0z" fill="#e63946"/>${eyes(19.5, 5, 1.6)}${smile(27, 3.5)}<path d="M20 7l1.2 2.6 2.8.3-2.1 1.8.6 2.8L20 13l-2.5 1.5.6-2.8-2.1-1.8 2.8-.3z" fill="#e9c46a"/>`,
  'mask-fox': () => `<path d="M8 12l4-8 6 8zM32 12l-4-8-6 8z" fill="${W}"/><path d="M8 13q12-6 24 0l-3 11q-9 9-18 0z" fill="${W}"/><path d="M10 13l3-6M30 13l-3-6M13 16q2 2 5 1M27 16q-2 2-5 1" stroke="#e63946" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M13.5 19.5q2-1.5 4 0M22.5 19.5q2-1.5 4 0" stroke="${K}" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="20" cy="27" r="1.4" fill="${K}"/>`,
  oni: () => `<path d="M12 12l-2-6 5 4zM28 12l2-6-5 4z" fill="#f3e3c3"/>${face('#ef6f6c')}<path d="M13 17.5l4 1.5M27 17.5l-4 1.5" stroke="${K}" stroke-width="1.5" stroke-linecap="round"/>${eyes(21, 4.5)}<path d="M14 26q6 4 12 0" fill="none" stroke="${K}" stroke-width="1.5"/><path d="M15.5 26.3l1 2 1-1.5M24.5 26.3l-1 2-1-1.5" fill="${W}"/>`,
  robot: () => `<path d="M20 5v5" stroke="#9aa3ab" stroke-width="1.6"/><circle cx="20" cy="5" r="2" fill="#e63946"/><rect x="9" y="10" width="22" height="20" rx="5" fill="#cfd6dc"/><rect x="12" y="15" width="16" height="7" rx="3.5" fill="${K}"/><circle cx="16" cy="18.5" r="1.8" fill="#7ce0ff"/><circle cx="24" cy="18.5" r="1.8" fill="#7ce0ff"/><path d="M15 26h10" stroke="${K}" stroke-width="1.6" stroke-dasharray="2 1.4"/>`,
  ghost: () => `<path d="M10 33V18a10 10 0 0 1 20 0v15l-3.3-2.5-3.4 2.5-3.3-2.5-3.3 2.5-3.4-2.5z" fill="${W}"/>${eyes(18, 4, 2)}<ellipse cx="20" cy="24" rx="2" ry="2.6" fill="${K}"/>${blush(21)}`,
  alien: () => `<path d="M20 7c8 0 12 6 12 12 0 7-6 13-12 13S8 26 8 19C8 13 12 7 20 7z" fill="#93d873"/><ellipse cx="14.5" cy="20" rx="3.6" ry="2.4" transform="rotate(25 14.5 20)" fill="${K}"/><ellipse cx="25.5" cy="20" rx="3.6" ry="2.4" transform="rotate(-25 25.5 20)" fill="${K}"/>${smile(27, 2.5)}`,
  pumpkin: () => `<path d="M20 9q1-4 4-4" stroke="#2d6a4f" stroke-width="2" fill="none"/><ellipse cx="20" cy="22" rx="13" ry="11" fill="#f08a3c"/><path d="M20 11v22M14 12q-4 10 0 20M26 12q4 10 0 20" stroke="#d96f22" stroke-width="1" fill="none"/><path d="M13 19l3-2.5 3 2.5zM21 19l3-2.5 3 2.5z" fill="${K}"/><path d="M13 25q7 5 14 0l-2 1.5-2-1-2 1-2-1-2 1z" fill="${K}"/>`,
  star: () => `<path d="M20 5l4.4 9 9.9 1.4-7.2 7 1.7 9.8L20 27.6l-8.8 4.6 1.7-9.8-7.2-7 9.9-1.4z" fill="${yellow}"/>${eyes(19, 3.4, 1.5)}${smile(23, 2.5)}`,
  cloud: () => `<path d="M11 29a6 6 0 0 1-1-12 8 8 0 0 1 15-3 6.5 6.5 0 0 1 5 12 5 5 0 0 1-2 3z" fill="${W}"/>${eyes(21, 4, 1.6)}${smile(24.5, 2.5)}${blush(24)}`,
  smile: () => `${face(yellow, 13, 20)}${eyes(17.5)}${smile(23, 5)}`,
  wink: () => `${face(yellow, 13, 20)}<circle cx="15" cy="17.5" r="1.8" fill="${K}"/><path d="M23 17.5h4" stroke="${K}" stroke-width="1.8" stroke-linecap="round"/>${smile(23, 5)}`,
  cool: () => `${face(yellow, 13, 20)}<path d="M9 15h22l-1 4q-1 3-4.5 3t-4-3h-3q-.5 3-4 3T10 19z" fill="${K}"/><path d="M14 24q6 3 11-1" fill="none" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>`,
  sleepy: () => `${face(yellow, 13, 20)}<path d="M12 18q3 2 6 0M22 18q3 2 6 0" stroke="${K}" stroke-width="1.6" fill="none" stroke-linecap="round"/><ellipse cx="20" cy="25" rx="2" ry="1.4" fill="${K}"/><text x="29" y="10" font-size="7" font-family="sans-serif" font-weight="700" fill="${W}">z</text>`,
  laugh: () => `${face(yellow, 13, 20)}<path d="M12 17l3-2 3 2M22 17l3-2 3 2" stroke="${K}" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M13 21h14q-1 7-7 7t-7-7z" fill="${K}"/><path d="M15.5 25.5q4.5-2 9 0q-2 2.5-4.5 2.5t-4.5-2.5z" fill="#ef6f6c"/>`,
  wow: () => `${face(yellow, 13, 20)}${eyes(17, 5, 2.2)}<ellipse cx="20" cy="25" rx="2.6" ry="3.2" fill="${K}"/>`,
  love: () => `${face(yellow, 13, 20)}<path d="M15 19.5l-3-3a1.8 1.8 0 0 1 3-2 1.8 1.8 0 0 1 3 2zM25 19.5l-3-3a1.8 1.8 0 0 1 3-2 1.8 1.8 0 0 1 3 2z" fill="#e63946"/>${smile(23.5, 4.5)}`,
  nerd: () => `${face(yellow, 13, 20)}<circle cx="15" cy="18" r="3.6" fill="${W}" stroke="${K}" stroke-width="1.4"/><circle cx="25" cy="18" r="3.6" fill="${W}" stroke="${K}" stroke-width="1.4"/><path d="M18.6 18h2.8" stroke="${K}" stroke-width="1.4"/>${eyes(18, 5, 1.3)}<path d="M15 24q5 3 10 0" fill="none" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/><rect x="18.5" y="24.5" width="3" height="2" fill="${W}"/>`,
  tongue: () => `${face(yellow, 13, 20)}${eyes(17.5)}<path d="M14 23q6 3 12 0" fill="none" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/><path d="M18 24.5h4v2a2 2 0 0 1-4 0z" fill="#ef6f6c"/>`,
  calm: () => `${face(yellow, 13, 20)}<path d="M12.5 18q2.5-2 5 0M22.5 18q2.5-2 5 0" stroke="${K}" stroke-width="1.6" fill="none" stroke-linecap="round"/>${smile(23, 3.5)}`,
  shy: () => `${face(yellow, 13, 20)}${eyes(18, 5, 1.6)}<path d="M17 24q3 1.5 6 0" fill="none" stroke="${K}" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="12.5" cy="22" rx="3" ry="1.8" fill="#ef6f6c" opacity=".55"/><ellipse cx="27.5" cy="22" rx="3" ry="1.8" fill="#ef6f6c" opacity=".55"/>`,
  starry: () => `${face(yellow, 13, 20)}<path d="M15 14.5l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3zM25 14.5l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="#e76f51"/><path d="M13.5 23h13q-1 5-6.5 5t-6.5-5z" fill="${K}"/>`,
  // dancing cats (animated in the app with the .dance class)
  'cat-dance': () => `<g class="bob">${catHead('#f6b26b')}${catFace()}</g>`,
  'cat-dance-2': () => `<g class="bob">${catHead('#9aa3ab')}${catFace()}<path d="M13 9q7-6 14 0" fill="none" stroke="${K}" stroke-width="2"/><rect x="9.5" y="9" width="4" height="6" rx="2" fill="#e63946"/><rect x="26.5" y="9" width="4" height="6" rx="2" fill="#e63946"/></g>`,
  'cat-dance-3': () => `<g class="bob">${catHead(W)}${catFace()}<path d="M16 9l4-8 4 8z" fill="#e9c46a"/><circle cx="20" cy="1.8" r="1.4" fill="#e63946"/></g>`,
  'cat-dance-4': () => `<g class="bob">${catHead('#3b3b3b')}<g>${eyes(21).replace(/#1d1b18/g, '#e9c46a')}</g><path d="M19 24h2l-1 1.3z" fill="${P}"/><path d="M8 23h6M8 26l6-1M32 23h-6M32 26l-6-1" stroke="${W}" stroke-width=".8"/><path d="M14 30l-3 4M26 30l3 4" stroke="#3b3b3b" stroke-width="3" stroke-linecap="round"/></g>`,
};

/** id → { label }; labels are for the picker's aria-labels */
export const AVATARS = Object.keys(A);
export const isAvatar = (id) => Object.prototype.hasOwnProperty.call(A, id);
export const isDancing = (id) => typeof id === 'string' && id.startsWith('cat-dance');
const label = (id) => id.replace(/^mask-/, '').replace(/-/g, ' ') + (id.startsWith('mask-') ? ' mask' : '');
export const avatarLabel = label;

/** The SVG for an avatar id + colour index (background circle in that colour). */
export function avatarSvg(id, color = 0, size = 40) {
  const bg = COLORS[Number(color)] || COLORS[0];
  const inner = (A[id] || A.smile)();
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${bg}"/><g clip-path="circle(20px at 20px 20px)">${inner}</g></svg>`;
}
