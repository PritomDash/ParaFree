// Stranger — the 9:16 picture for "My anonymous link" (Instagram story / Facebook story / WhatsApp status). Drawn on this
// device with a canvas: the Mask's cartoon avatar, one line in Bangla + English and the link. Nothing is uploaded.
const FONT = '"Noto Sans Bengali", "Hind Siliguri", "Nirmala UI", "Bangla Sangam MN", "Segoe UI", system-ui, sans-serif';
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
  const [logo, face] = await Promise.all([svgImage(LOGO), svgImage(avatar)]);
  if (logo) c.drawImage(logo, W / 2 - 185, 292, 84, 84);
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = `800 64px ${FONT}`; c.fillText('Stranger', W / 2 - 86, 336); c.textAlign = 'center';
  c.fillStyle = '#fff'; c.beginPath(); c.arc(W / 2, 600, 158, 0, Math.PI * 2); c.fill();
  if (face) { c.save(); c.beginPath(); c.arc(W / 2, 600, 146, 0, Math.PI * 2); c.clip(); c.drawImage(face, W / 2 - 146, 454, 292, 292); c.restore(); }
  else { c.font = `150px ${FONT}`; c.fillText('🎭', W / 2, 606); }
  // the message, in a chat bubble
  c.fillStyle = '#fff'; pill(c, 80, 830, W - 160, 430, 56); c.fill();
  c.beginPath(); c.moveTo(W / 2 - 40, 832); c.lineTo(W / 2, 786); c.lineTo(W / 2 + 40, 832); c.fill();
  c.fillStyle = '#0c2a20'; fit(c, 'আমার সাথে বেনামে চ্যাট করো 👀', 800, 76, W - 250); c.fillText('আমার সাথে বেনামে চ্যাট করো 👀', W / 2, 970);
  c.fillStyle = '#0A6B4A'; fit(c, 'Chat with me anonymously', 700, 62, W - 250); c.fillText('Chat with me anonymously', W / 2, 1110);
  // the link
  c.fillStyle = '#F2545B'; pill(c, 80, 1340, W - 160, 130, 65); c.fill();
  c.fillStyle = '#fff'; fit(c, link, 700, 50, W - 250); c.fillText(link, W / 2, 1407);
  c.fillStyle = 'rgba(255,255,255,.85)'; c.font = `500 38px ${FONT}`;
  c.fillText('নাম লাগবে না · সাইন-আপ লাগবে না · ১৮+', W / 2, 1550);
  c.fillText('No name · No sign-up · 18+', W / 2, 1606);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.92));
  return blob ? new File([blob], 'stranger-link.jpg', { type: 'image/jpeg' }) : null;
}
