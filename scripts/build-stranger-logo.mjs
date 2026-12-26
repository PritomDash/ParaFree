// Stranger logo — two overlapping speech bubbles (green back-left, coral-red front-right, both tails bottom-left,
// a thin gap between them) + a rounded "Stranger" wordmark drawn as round-capped strokes (no font file, so it looks
// the same on every device). Writes stranger/brand/*.svg, stranger/icons/*.png, favicon.svg/.ico and the OG images.
// Usage: node scripts/build-stranger-logo.mjs   (Playwright's Chromium renders the PNGs — no other tools)
import { chromium } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (p) => join(ROOT, 'stranger', p);

const require = createRequire(import.meta.url);
const { mark, logo, markSvg, iconSvg, faviconSvg: favSvg } = require('./stranger-logo.js');
const faviconSvg = favSvg();

/** an .ico holding PNG images (16, 32, 48) — the PNG-in-ICO format every current browser reads */
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let off = head.length;
  pngs.forEach(({ size, buf }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e); head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(buf.length, e + 8); head.writeUInt32LE(off, e + 12);
    off += buf.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.buf)]);
}

{
  mkdirSync(out('brand'), { recursive: true });
  const files = {
    'brand/logo-light.svg': logo('light'),
    'brand/logo-dark.svg': logo('dark'),
    'brand/mark.svg': markSvg({ id: 'm' }),
    'brand/icon.svg': iconSvg(),
    'icons/icon.svg': iconSvg(),
    'favicon.svg': faviconSvg,
  };
  for (const [f, s] of Object.entries(files)) writeFileSync(out(f), s);

  const browser = await chromium.launch();
  const page = await browser.newPage();
  const shot = async (svg, size, opts = {}) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    return page.screenshot({ omitBackground: true, ...opts });
  };
  // PWA + Apple icons: the full rounded tile for "any"; maskable = a square tile with the bubbles inside the 80 % safe circle
  writeFileSync(out('icons/icon-192.png'), await shot(iconSvg(), 192));
  writeFileSync(out('icons/icon-512.png'), await shot(iconSvg(), 512));
  writeFileSync(out('icons/icon-maskable-512.png'), await shot(iconSvg({ pad: 0.215, radius: 0 }), 512));
  writeFileSync(out('icons/apple-touch-icon.png'), await shot(iconSvg({ pad: 0.17, radius: 0 }), 180));   // iOS rounds the corners itself
  const fav = [];
  for (const size of [16, 32, 48]) fav.push({ size, buf: await shot(size <= 32 ? markSvg({ theme: 'fav', gap: 3.6, gradient: false, id: 'x' }) : markSvg({ theme: 'fav', gap: 3, gradient: false, id: 'x' }), size) });
  writeFileSync(out('favicon.ico'), ico(fav));

  // Open Graph / Twitter share image 1200×630: the new logo + the line + the address
  const card = (headline, sub, font = '') => `<html><body style="margin:0"><div style="width:1200px;height:630px;box-sizing:border-box;padding:70px 80px;background:radial-gradient(circle at 85% 20%,#0E5A41 0,#063D2E 55%,#04291F 100%);color:#F2FBF6;font-family:'Segoe UI',system-ui,sans-serif;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden">
<svg viewBox="0 0 64 64" width="560" height="560" style="position:absolute;right:-90px;bottom:-120px;opacity:.13">${mark({ theme: 'dark', id: 'bg' })}</svg>
<div>${logo('dark').replace(/width="\d+" height="128"/, 'height="96"')}</div>
<div style="font-size:76px;font-weight:800;line-height:1.12;letter-spacing:${font ? '0' : '-1.5px'};max-width:900px;${font}">${headline}</div>
<div style="font-size:34px;font-weight:600;color:#4ADE9E">${sub}</div></div></body></html>`;
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(card('Talk to strangers —<br>free, no sign-up', 'stranger.parafree.app'));
  writeFileSync(out('og-stranger.jpg'), await page.screenshot({ type: 'jpeg', quality: 88 }));
  await page.setContent(card('অচেনা মানুষের সাথে চ্যাট —<br>ফ্রি, সাইন-আপ নেই', 'stranger.parafree.app', "font-family:'Nirmala UI','Hind Siliguri','Noto Sans Bengali',sans-serif;"));
  writeFileSync(out('og-stranger-bn.jpg'), await page.screenshot({ type: 'jpeg', quality: 88 }));
  await page.setContent(card('আমার সাথে বেনামে চ্যাট করো 👀<br><span style="font-family:\'Segoe UI\',system-ui,sans-serif;font-size:50px;letter-spacing:-1px">Chat with me anonymously</span>', 'Free · No sign-up · 18+ · stranger.parafree.app', "font-family:'Nirmala UI','Hind Siliguri','Noto Sans Bengali',sans-serif;font-size:58px;max-width:1060px;"));
  writeFileSync(out('og-link.jpg'), await page.screenshot({ type: 'jpeg', quality: 88 }));
  await browser.close();
  console.log('logo: brand/*.svg, icons (192, 512, maskable 512, apple 180), favicon.svg + favicon.ico (16/32/48), og-stranger(.bn).jpg, og-link.jpg');
}
