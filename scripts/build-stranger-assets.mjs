// Builds Stranger's static images with Playwright's Chromium (already a dev dependency) — no other tools:
//   stranger/assets/world-dots.svg   our own dot-matrix world map (rough continent outlines drawn for ParaFree), with
//                                     animated curved connection lines; CSS-only, honours prefers-reduced-motion
//   stranger/icons/icon-192.png, icon-512.png, icon-maskable-512.png
//   stranger/og-stranger.jpg         1200×630 Open Graph / Twitter image
// Usage: node scripts/build-stranger-assets.mjs
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (p) => join(ROOT, 'stranger', p);

// Rough continent outlines as [lon, lat] rings — deliberately simple, drawn for this map (not traced from any source)
const LAND = [
  // North America
  [[-168, 66], [-140, 70], [-110, 72], [-80, 70], [-62, 60], [-55, 50], [-66, 44], [-76, 35], [-81, 25], [-90, 29], [-97, 26], [-105, 20], [-95, 16], [-84, 10], [-78, 8], [-90, 15], [-106, 23], [-117, 32], [-124, 40], [-125, 49], [-135, 57], [-152, 59], [-165, 61]],
  // Greenland
  [[-52, 60], [-42, 60], [-20, 70], [-22, 80], [-50, 82], [-68, 77], [-56, 70]],
  // South America
  [[-80, 8], [-60, 11], [-50, 0], [-35, -6], [-39, -15], [-48, -27], [-58, -38], [-65, -46], [-70, -54], [-74, -46], [-72, -30], [-71, -18], [-77, -8], [-81, -2]],
  // Europe
  [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [10, 58], [5, 62], [14, 68], [25, 71], [40, 68], [40, 60], [30, 55], [28, 45], [22, 40], [12, 38], [15, 45], [8, 44], [3, 43], [-5, 36]],
  // Africa
  [[-17, 21], [-16, 12], [-8, 4], [5, 5], [9, 3], [12, -6], [13, -17], [19, -34], [27, -34], [33, -26], [40, -15], [40, -2], [51, 11], [43, 12], [36, 22], [33, 31], [22, 33], [10, 37], [-2, 35], [-10, 30]],
  // Asia
  [[28, 41], [36, 36], [35, 30], [43, 13], [52, 16], [57, 22], [60, 25], [67, 24], [72, 20], [77, 8], [80, 13], [88, 22], [92, 21], [98, 16], [100, 6], [104, 1], [106, 10], [109, 12], [110, 21], [120, 23], [122, 30], [121, 37], [126, 38], [130, 42], [140, 46], [143, 52], [160, 60], [170, 65], [180, 68], [180, 72], [140, 74], [110, 77], [80, 73], [60, 70], [50, 67], [40, 66], [42, 55], [50, 48], [48, 42], [40, 42]],
  // Japan
  [[130, 31], [134, 34], [140, 36], [142, 40], [141, 45], [139, 42], [136, 36], [131, 34]],
  // Indonesia / Malaysia (simplified)
  [[95, 5], [104, -5], [114, -8], [120, -9], [126, -8], [120, -4], [118, 1], [109, 2], [102, 1]],
  // Borneo + New Guinea
  [[109, 1], [116, 7], [119, 5], [117, -3], [111, -3]],
  [[131, -1], [141, -3], [150, -10], [142, -9], [134, -4]],
  // Australia
  [[114, -22], [122, -18], [130, -12], [137, -12], [142, -11], [146, -19], [153, -26], [151, -34], [146, -39], [138, -35], [130, -32], [116, -35], [114, -28]],
  // New Zealand
  [[172, -34], [178, -38], [174, -42], [168, -46], [171, -41]],
  // UK + Ireland
  [[-6, 50], [2, 51], [0, 54], [-3, 58], [-6, 57]], [[-10, 52], [-6, 52], [-6, 55], [-10, 54]],
  // Madagascar, Sri Lanka
  [[44, -25], [49, -15], [50, -13], [47, -24]], [[80, 6], [82, 7], [81, 9], [79, 8]],
];
function inside([x, y], ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const W = 600, H = 300, STEP = 4.5;
const px = (lon, lat) => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
const dots = [];
for (let lat = 80; lat >= -58; lat -= STEP) for (let lon = -175; lon <= 180; lon += STEP) if (LAND.some((r) => inside([lon, lat], r))) dots.push(px(lon, lat));
const dotPath = dots.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join('');

// people (cities) and curved connections — Dhaka is the hub
const CITY = { dhaka: [90.4, 23.8], london: [-0.1, 51.5], newyork: [-74, 40.7], lagos: [3.4, 6.5], sydney: [151.2, -33.9], dubai: [55.3, 25.2], saopaulo: [-46.6, -23.5], tokyo: [139.7, 35.7], cairo: [31.2, 30], delhi: [77.2, 28.6], toronto: [-79.4, 43.7], jakarta: [106.8, -6.2] };
const LINKS = [['dhaka', 'london'], ['dhaka', 'newyork'], ['dhaka', 'sydney'], ['dhaka', 'dubai'], ['lagos', 'london'], ['saopaulo', 'newyork'], ['tokyo', 'delhi'], ['cairo', 'jakarta'], ['toronto', 'london']];
const arc = (a, b) => {
  const [x1, y1] = px(...CITY[a]), [x2, y2] = px(...CITY[b]);
  const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - Math.hypot(x2 - x1, y2 - y1) * 0.28;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
};
const map = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="World map with people connecting">
<style>
.d{stroke:#52b788;stroke-width:2.6;stroke-linecap:round;opacity:.55}
.l{fill:none;stroke:#2d6a4f;stroke-width:1.6;stroke-linecap:round;stroke-dasharray:6 6;animation:flow 2.4s linear infinite}
.c{fill:#f4a261}.p{fill:#f4a261;opacity:.35;transform-box:fill-box;transform-origin:center;animation:ping 2.4s ease-out infinite}
@keyframes flow{to{stroke-dashoffset:-24}}@keyframes ping{0%{transform:scale(.6);opacity:.6}100%{transform:scale(2.6);opacity:0}}
@media (prefers-reduced-motion:reduce){.l,.p{animation:none}}
</style>
<path class="d" d="${dotPath}"/>
${LINKS.map(([a, b], i) => `<path class="l" style="animation-delay:-${(i * 0.37).toFixed(2)}s" d="${arc(a, b)}"/>`).join('\n')}
${Object.entries(CITY).map(([, c], i) => { const [x, y] = px(...c); return `<circle class="p" style="animation-delay:-${(i * 0.3).toFixed(1)}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/><circle class="c" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`; }).join('')}
</svg>`;
mkdirSync(out('assets'), { recursive: true });
writeFileSync(out('assets/world-dots.svg'), map);
console.log(`world-dots.svg: ${dots.length} dots, ${(map.length / 1024).toFixed(1)} KB`);

const icon = readFileSync(out('icons/icon.svg'), 'utf8');
const og = `<html><body style="margin:0"><div style="width:1200px;height:630px;background:linear-gradient(135deg,#0f2a1e,#2d6a4f 60%,#52b788);position:relative;overflow:hidden;font-family:'Segoe UI',system-ui,sans-serif">
<div style="position:absolute;right:-40px;top:70px;width:780px;opacity:.9">${map.replace('<svg ', '<svg width="780" ')}</div>
<div style="position:absolute;left:70px;top:90px;color:#fff;max-width:560px">
<div style="display:flex;align-items:center;gap:16px"><div style="width:84px">${icon}</div><div style="font-size:30px;font-weight:700;color:#d8f3dc">Stranger · by ParaFree</div></div>
<div style="font-size:74px;font-weight:900;line-height:1.02;margin-top:30px;letter-spacing:-2px">Talk to strangers.<br>Free.</div>
<div style="font-size:30px;margin-top:24px;color:#d8f3dc">Random text chat · Group chats · Friends</div>
<div style="font-size:24px;margin-top:30px;color:#fff;opacity:.85">No sign-up · Text only · 18+</div></div>
<div style="position:absolute;right:120px;top:120px;background:#fff;color:#1a1814;padding:14px 22px;border-radius:24px 24px 24px 6px;font-size:28px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.25)">Hi from Dhaka 👋</div>
<div style="position:absolute;right:220px;bottom:110px;background:#f4a261;color:#3b2205;padding:12px 20px;border-radius:24px 24px 6px 24px;font-size:26px;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.25)">Connected ✓</div>
</div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [size, file, pad] of [[192, 'icons/icon-192.png', 0], [512, 'icons/icon-512.png', 0], [512, 'icons/icon-maskable-512.png', 0.12]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:${pad ? '#2d6a4f' : 'transparent'}"><div style="padding:${size * pad}px;width:${size}px;height:${size}px;box-sizing:border-box">${icon.replace('<svg ', `<svg width="${size * (1 - 2 * pad)}" height="${size * (1 - 2 * pad)}" `)}</div></body></html>`);
  await page.screenshot({ path: out(file), omitBackground: !pad });
}
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(og);
await page.screenshot({ path: out('og-stranger.jpg'), type: 'jpeg', quality: 86 });
// the Bangla Open Graph image (same design, Bangla copy) for the Bangla pages and Bangla shares
const ogBn = og.replace('Talk to strangers.<br>Free.', `<span style="font-family:'Nirmala UI','Hind Siliguri','Noto Sans Bengali',sans-serif;letter-spacing:0">অচেনা মানুষের<br>সাথে চ্যাট। ফ্রি।</span>`)
  .replace('Random text chat · Group chats · Friends', `<span style="font-family:'Nirmala UI','Hind Siliguri',sans-serif">র‍্যান্ডম চ্যাট · গ্রুপ চ্যাট · বন্ধু</span>`)
  .replace('No sign-up · Text only · 18+', `<span style="font-family:'Nirmala UI','Hind Siliguri',sans-serif">সাইন-আপ নেই · শুধু টেক্সট · ১৮+</span>`)
  .replace('Connected ✓', `<span style="font-family:'Nirmala UI','Hind Siliguri',sans-serif">সংযুক্ত ✓</span>`)
  .replace('Hi from Dhaka 👋', `<span style="font-family:'Nirmala UI','Hind Siliguri',sans-serif">কেমন আছেন? 👋</span>`);
await page.setContent(ogBn);
await page.screenshot({ path: out('og-stranger-bn.jpg'), type: 'jpeg', quality: 86 });
// the card for "My anonymous link" pages (/m/<Mask>): the same picture for everyone, no names on it
const bnFont = "font-family:'Nirmala UI','Hind Siliguri','Noto Sans Bengali',sans-serif";
await page.setContent(`<html><body style="margin:0"><div style="width:1200px;height:630px;background:linear-gradient(135deg,#0f2a1e,#006A4E 60%,#1DB87A);color:#fff;font-family:'Segoe UI',system-ui,sans-serif;box-sizing:border-box;padding:64px 70px;display:flex;flex-direction:column;justify-content:space-between">
<div style="display:flex;align-items:center;gap:16px"><div style="width:72px">${icon}</div><div style="font-size:30px;font-weight:700;color:#d8f3dc">Stranger · by ParaFree</div></div>
<div><div style="${bnFont};font-size:68px;font-weight:800;line-height:1.25">আমার সাথে বেনামে চ্যাট করো 👀</div><div style="font-size:52px;font-weight:800;margin-top:10px;letter-spacing:-1px">Chat with me anonymously</div></div>
<div style="font-size:27px;color:#d8f3dc">Free · No sign-up · Text only · 18+ &nbsp; | &nbsp; stranger.parafree.app</div></div></body></html>`);
await page.screenshot({ path: out('og-link.jpg'), type: 'jpeg', quality: 86 });
await browser.close();
console.log('icons + og-stranger.jpg + og-stranger-bn.jpg written');
