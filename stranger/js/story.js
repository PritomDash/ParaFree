// 👀 Guess Me — the 9:16 picture for "My Guess Me link" (Instagram story / Facebook story / WhatsApp status). Drawn on this
// device with a canvas: the green card, the Mask's cartoon avatar in a gold circle, the two lines of the link preview, three
// small pills and the link in a red pill. Nothing is uploaded; nothing on it says 18+ (the age gate is inside the app).
import { GM, gmLogo } from './guessme-ui.js';
const GM_NAME = GM.name + ' BD';   // "Guess Me BD" on the picture people share
const GM_LOGO = gmLogo(120).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
const FONT = '"Hind Siliguri", "Noto Sans Bengali", "Nirmala UI", "Bangla Sangam MN", "Segoe UI", system-ui, sans-serif';
export const LOGO = '<svg width="120" height="120" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Stranger"><title>Stranger</title><defs><mask id="stm" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/><path d="M35 21H48A13 13 0 0 1 61 34V37A13 13 0 0 1 48 50H39L26.2 59.4Q24.4 60.6 24.9 58.6L27.6 48.8A13 13 0 0 1 22 37V34A13 13 0 0 1 35 21Z" fill="#000" stroke="#000" stroke-width="4.8" stroke-linejoin="round"/></mask></defs><path d="M16 5H28A13 13 0 0 1 41 18V21A13 13 0 0 1 28 34H20L7.2 43.4Q5.4 44.6 5.9 42.6L8.6 32.8A13 13 0 0 1 3 21V18A13 13 0 0 1 16 5Z" fill="#4ADE9E" mask="url(#stm)"/><path d="M35 21H48A13 13 0 0 1 61 34V37A13 13 0 0 1 48 50H39L26.2 59.4Q24.4 60.6 24.9 58.6L27.6 48.8A13 13 0 0 1 22 37V34A13 13 0 0 1 35 21Z" fill="#FF6B6F"/></svg>';

const svgImage = (svg) => new Promise((resolve) => {
  if (!svg) return resolve(null);
  const s = /xmlns=/.test(svg) ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })), img = new Image();
  const done = (v) => { URL.revokeObjectURL(url); resolve(v); };
  img.onload = () => done(img); img.onerror = () => done(null);
  img.src = url;
});
function pill(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
/** the biggest font size (≤ max) at which `text` fits `width` */
function fit(c, text, weight, max, width) { let s = max; do { c.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (c.measureText(text).width > width && s > 20); return s + 2; }

/** → a JPEG File, 1080 × 1920. `link` = the link as people read it; `avatar` = an SVG string (optional) */
export async function storyImage(link, avatar = '') {
  const W = 1080, H = 1920, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#04291F'); bg.addColorStop(0.55, '#063D2E'); bg.addColorStop(1, '#0A6B4A');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.06)';
  for (const [x, y, r] of [[120, 330, 230], [1000, 620, 300], [90, 1560, 280], [980, 1700, 180]]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  // the top and bottom 250 px stay free: story apps put their own buttons there
  try { await Promise.race([Promise.all([document.fonts.load(`700 60px "Hind Siliguri"`), document.fonts.load(`600 40px "Hind Siliguri"`)]), new Promise((r) => setTimeout(r, 1500))]); } catch (_) { /* the fallbacks draw it */ }   // never wait long for a font
  const [logo, face] = await Promise.all([svgImage(GM_LOGO), svgImage(avatar)]);
  c.font = `800 66px ${FONT}`; const nw = c.measureText(GM_NAME).width, lx = W / 2 - (nw + 104) / 2;
  if (logo) c.drawImage(logo, lx, 288, 90, 90);
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(GM_NAME, lx + 104, 336); c.textAlign = 'center';
  c.fillStyle = '#FFCF6E'; c.beginPath(); c.arc(W / 2, 590, 172, 0, Math.PI * 2); c.fill();   // the gold circle
  c.fillStyle = '#fff'; c.beginPath(); c.arc(W / 2, 590, 158, 0, Math.PI * 2); c.fill();
  if (face) { c.save(); c.beginPath(); c.arc(W / 2, 590, 146, 0, Math.PI * 2); c.clip(); c.drawImage(face, W / 2 - 146, 444, 292, 292); c.restore(); }
  else { c.font = `150px ${FONT}`; c.fillText('🎭', W / 2, 596); }
  // the two lines, in a chat bubble
  c.fillStyle = '#fff'; pill(c, 80, 830, W - 160, 340, 56); c.fill();
  c.beginPath(); c.moveTo(W / 2 - 40, 832); c.lineTo(W / 2, 786); c.lineTo(W / 2 + 40, 832); c.fill();
  c.fillStyle = '#0c2a20'; fit(c, 'আমার সাথে বেনামে চ্যাট করো', 700, 78, W - 240); c.fillText('আমার সাথে বেনামে চ্যাট করো', W / 2, 950);
  c.fillStyle = '#0A6B4A'; fit(c, 'তুমি কে, আমি গেস করবো 👀', 600, 60, W - 260); c.fillText('তুমি কে, আমি গেস করবো 👀', W / 2, 1066);
  // three small pills (two rows when they don't fit one)
  const PILLS = ['লাইভ চ্যাট', 'অফলাইনে থাকলে মেসেজ রেখে যাও', 'নাম লাগবে না'], PS = 36, PH = 74, GAP = 16, MAXW = W - 160;
  c.font = `600 ${PS}px ${FONT}`;
  const pw = PILLS.map((t) => c.measureText(t).width + 56), rows = [[]];
  let used = 0;
  PILLS.forEach((t, i) => { if (rows[rows.length - 1].length && used + GAP + pw[i] > MAXW) { rows.push([]); used = 0; } used += (rows[rows.length - 1].length ? GAP : 0) + pw[i]; rows[rows.length - 1].push(i); });
  let py = 1220;
  for (const r of rows) {
    let x = (W - (r.reduce((a, i) => a + pw[i], 0) + GAP * (r.length - 1))) / 2;
    for (const i of r) {
      c.fillStyle = 'rgba(255,255,255,.14)'; pill(c, x, py, pw[i], PH, PH / 2); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#F2FBF6'; c.fillText(PILLS[i], x + pw[i] / 2, py + PH / 2 + 2);
      x += pw[i] + GAP;
    }
    py += PH + GAP;
  }
  // the link
  const ly = Math.max(1420, py + 34);
  c.fillStyle = '#F2545B'; pill(c, 80, ly, W - 160, 130, 65); c.fill();
  c.fillStyle = '#fff'; fit(c, link, 700, 50, W - 240); c.fillText(link, W / 2, ly + 67);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.92));
  return blob ? new File([blob], 'stranger-link.jpg', { type: 'image/jpeg' }) : null;
}
