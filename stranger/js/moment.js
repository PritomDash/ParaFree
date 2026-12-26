// Stranger — "Share as image": a funny moment from a group chat as a styled card (1080 px wide), drawn on this device with a
// canvas. The group's emoji + name, the chosen message and up to two before it, the link. Other members' Mask names are
// blurred (only "You" is readable); nothing is uploaded anywhere.
const FONT = '"Noto Sans Bengali", "Hind Siliguri", "Nirmala UI", "Bangla Sangam MN", "Segoe UI", system-ui, sans-serif';

const svgImage = (svg) => new Promise((resolve) => {
  if (!svg) return resolve(null);
  const s = /xmlns=/.test(svg) ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })), img = new Image();
  const done = (v) => { URL.revokeObjectURL(url); resolve(v); };
  img.onload = () => done(img); img.onerror = () => done(null);
  img.src = url;
});
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
/** wrap text into lines that fit `width` (by words; very long words are cut by characters) */
function wrap(c, text, width, max = 8) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let cur = '';
    for (const w of para.split(/\s+/)) {
      const tryLine = cur ? cur + ' ' + w : w;
      if (c.measureText(tryLine).width <= width) { cur = tryLine; continue; }
      if (cur) out.push(cur);
      cur = w;
      while (c.measureText(cur).width > width && cur.length > 1) { let i = cur.length; while (i > 1 && c.measureText(cur.slice(0, i)).width > width) i--; out.push(cur.slice(0, i)); cur = cur.slice(i); }
    }
    out.push(cur);
  }
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/.{0,2}$/, '…'); }
  return out;
}

/**
 * → a PNG File. opts: { title, emoji, link, lines: [{ mine, name, text?, sticker? }], you: 'You', logo: svg string,
 *   stickerSvg: (id) => svg string }
 */
export async function momentImage(opts) {
  const W = 1080, PAD = 64, BW = W - PAD * 2 - 120;
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  // measure first
  c.font = `500 40px ${FONT}`;
  const items = opts.lines.slice(-3).map((l) => ({ ...l, wrapped: l.sticker ? null : wrap(c, l.text || '', BW - 56) }));
  const heights = items.map((l) => (l.sticker ? 220 : l.wrapped.length * 56 + 44) + 50);
  const H = Math.max(1080, 300 + heights.reduce((a, b) => a + b, 0) + 200);
  cv.width = W; cv.height = H;
  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#04291F'); bg.addColorStop(0.6, '#063D2E'); bg.addColorStop(1, '#0A6B4A');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.05)';
  for (const [x, y, r] of [[980, 140, 220], [60, H - 160, 260]]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  // header: emoji tile + group name
  c.textBaseline = 'middle';
  rr(c, PAD, 70, 120, 120, 32); c.fillStyle = 'rgba(242,251,246,.12)'; c.fill();
  c.font = `72px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(opts.emoji || '💬', PAD + 60, 134);
  c.textAlign = 'left'; c.fillStyle = '#F2FBF6';
  let ts = 56; do { c.font = `700 ${ts}px ${FONT}`; ts -= 2; } while (c.measureText(opts.title).width > W - PAD * 2 - 160 && ts > 30);
  c.fillText(opts.title, PAD + 150, 112);
  c.font = `400 30px ${FONT}`; c.fillStyle = 'rgba(242,251,246,.7)'; c.fillText(opts.subtitle || 'Stranger group chat', PAD + 150, 162);
  // messages
  let y = 260;
  for (const l of items) {
    const right = !!l.mine;
    // the name: mine readable ("You"), everyone else blurred
    c.font = `600 30px ${FONT}`; c.textAlign = right ? 'right' : 'left';
    const nx = right ? W - PAD : PAD;
    if (l.mine) { c.fillStyle = 'rgba(242,251,246,.85)'; c.fillText(opts.you || 'You', nx, y); }
    else { c.save(); c.filter = 'blur(9px)'; c.fillStyle = 'rgba(242,251,246,.9)'; c.fillText(l.name || 'Someone', nx, y); c.restore(); }
    y += 34;
    if (l.sticker) {
      const img = opts.stickerSvg ? await svgImage(opts.stickerSvg(l.sticker)) : null;
      if (img) c.drawImage(img, right ? W - PAD - 200 : PAD, y, 200, 200);
      y += 220;
    } else {
      c.font = `500 40px ${FONT}`;
      const bw = Math.min(BW, Math.max(...l.wrapped.map((t) => c.measureText(t).width)) + 56), bh = l.wrapped.length * 56 + 40;
      const bx = right ? W - PAD - bw : PAD;
      rr(c, bx, y, bw, bh, 34); c.fillStyle = right ? '#12936A' : '#F2FBF6'; c.fill();
      c.fillStyle = right ? '#fff' : '#13261E'; c.textAlign = 'left';
      l.wrapped.forEach((t, i) => c.fillText(t, bx + 28, y + 48 + i * 56));
      y += bh + 10;
    }
    y += 40;
  }
  // footer: logo + "Join anonymously" + the link
  const logo = await svgImage(opts.logo);
  if (logo) c.drawImage(logo, PAD, H - 150, 80, 80);
  c.textAlign = 'left'; c.fillStyle = '#F2FBF6'; c.font = `700 36px ${FONT}`; c.fillText(opts.cta || 'Join anonymously — no sign-up', PAD + 100, H - 128);
  c.font = `400 32px ${FONT}`; c.fillStyle = 'rgba(242,251,246,.8)'; c.fillText(opts.link, PAD + 100, H - 84);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  return new File([blob], 'stranger-moment.png', { type: 'image/png' });
}
