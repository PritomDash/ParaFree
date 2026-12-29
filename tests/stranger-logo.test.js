// Stranger logo: the new two-bubble logo is everywhere, the old green bubble + red dot is gone, icon files are right.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), S = (p) => path.join(ROOT, 'stranger', p);
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log('  ✅ ' + name); } else { fail++; console.log('  ❌ FAIL: ' + name); } };
const L = require('../scripts/stranger-logo.js');

for (const f of ['brand/logo-light.svg', 'brand/logo-dark.svg', 'brand/mark.svg', 'brand/icon.svg', 'favicon.svg', 'favicon.ico', 'icons/icon.svg'])
  ok(`${f} exists`, fs.existsSync(S(f)));
const light = fs.readFileSync(S('brand/logo-light.svg'), 'utf8'), dark = fs.readFileSync(S('brand/logo-dark.svg'), 'utf8');
ok('light logo: green gradient #12936A → #0A6B4A, red #F2545B, wordmark #13261E', /#12936A/.test(light) && /#0A6B4A/.test(light) && /#F2545B/.test(light) && /#13261E/.test(light));
ok('dark logo: green #4ADE9E, red #FF6B6F, wordmark #F2FBF6', /#4ADE9E/.test(dark) && /#FF6B6F/.test(dark) && /#F2FBF6/.test(dark));
ok('app icon: bubbles on a #063D2E rounded square, no wordmark', /fill="#063D2E"/.test(fs.readFileSync(S('brand/icon.svg'), 'utf8')) && !/stroke-linecap/.test(fs.readFileSync(S('brand/icon.svg'), 'utf8')));
ok('favicon: flat (no gradient), thicker gap', !/linearGradient/.test(fs.readFileSync(S('favicon.svg'), 'utf8')) && /stroke-width="6.8"/.test(fs.readFileSync(S('favicon.svg'), 'utf8')));

// PNG sizes
const pngSize = (f) => { const b = fs.readFileSync(S(f)); return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); };
for (const [f, s] of [['icons/icon-192.png', '192x192'], ['icons/icon-512.png', '512x512'], ['icons/icon-maskable-512.png', '512x512'], ['icons/apple-touch-icon.png', '180x180'], ['press/stranger-logo-512.png', '512x512']])
  ok(`${f} is ${s}`, pngSize(f) === s);
const jpgSize = (f) => { const b = fs.readFileSync(S(f)); for (let i = 2; i < b.length;) { const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc2) return b.readUInt16BE(i + 7) + 'x' + b.readUInt16BE(i + 5); i += 2 + len; } };
for (const f of ['og-stranger.jpg', 'og-stranger-bn.jpg', 'og-link.jpg']) ok(`${f} is 1200x630`, jpgSize(f) === '1200x630');
const ico = fs.readFileSync(S('favicon.ico'));
ok('favicon.ico holds 16, 32 and 48', ico.readUInt16LE(4) === 3 && [0, 1, 2].map((i) => ico[6 + 16 * i]).join() === '16,32,48');

// maskable: everything drawn must sit inside the 80 % safe circle (radius 0.4 of the size around the centre)
{
  const pad = 0.215, sc = 1 - 2 * pad, pts = [];
  for (const d of [L.BACK, L.FRONT]) for (const m of d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)) pts.push([+m[1], +m[2]]);
  const far = Math.max(...pts.map(([x, y]) => Math.hypot((64 * pad + x * sc) / 64 - 0.5, (64 * pad + 0.6 + y * sc) / 64 - 0.5)));
  ok(`maskable icon: bubbles inside the safe circle (farthest point ${far.toFixed(3)} ≤ 0.40)`, far <= 0.4);
}

// manifest
const man = JSON.parse(fs.readFileSync(S('manifest.webmanifest'), 'utf8'));
ok('manifest: 192, 512, maskable 512 and the SVG icon, files present', ['192x192', '512x512'].every((s) => man.icons.some((i) => i.sizes === s && i.purpose === 'any')) && man.icons.some((i) => i.purpose === 'maskable') && man.icons.every((i) => fs.existsSync(S(i.src.slice(1)))));
ok('manifest theme colour is the logo green', man.theme_color === '#0A6B4A');
ok('service worker version bumped (installed apps pick up the new icon)', !/stranger-v5'/.test(fs.readFileSync(S('sw.js'), 'utf8')));

// the old logo is gone everywhere (pages, scripts, app code)
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else if (/\.(html|js|mjs|css|svg|webmanifest)$/.test(e.name)) out.push(p); } return out; };
const files = [...walk(path.join(ROOT, 'stranger')), ...walk(path.join(ROOT, 'scripts')).filter((f) => /stranger/.test(f)), path.join(ROOT, 'index.html')];
const old = files.filter((f) => /M14 7h36a11 11|<circle cx="28\.5" cy="28\.5" r="11\.5"/.test(fs.readFileSync(f, 'utf8')));
ok('no old logo (green bubble + red dot) left: ' + (old.map((f) => path.relative(ROOT, f)).join(', ') || 'none'), old.length === 0);
const pages = walk(path.join(ROOT, 'stranger')).filter((f) => /\.html$/.test(f) && !/[\\/]gm[\\/]|gm-visit\.html$/.test(f));   // (Guess Me pages — stranger/gm and the visitor page — use the Guess Me icons)
const noFav = pages.filter((f) => !/href="[^"]*favicon\.svg"/.test(fs.readFileSync(f, 'utf8')));
ok('every Stranger page links favicon.svg + favicon.ico + apple-touch-icon: ' + (noFav.map((f) => path.relative(ROOT, f)).join(', ') || 'all'), noFav.length === 0
  && pages.every((f) => { const s = fs.readFileSync(f, 'utf8'); return /favicon\.ico/.test(s) && /apple-touch-icon\.png/.test(s); }));
ok('page headers show the new logo (mark + wordmark)', ['index.html', 'm.html', 'omegle-alternative.html', 'privacy.html', 'status.html'].every((f) => /class="lg-full"/.test(fs.readFileSync(S(f), 'utf8'))));
ok('app bar shows the new mark', /lg-mark/.test(fs.readFileSync(S('js/app.js'), 'utf8')));
ok('parafree.app: Stranger tab, switch and card show the new logo, no 💬 there', !/💬 Talk to Strangers/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')) && /class="sv-logo"/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')));
const vr = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).routes.find((r) => r.has && r.dest === '/stranger/$1' && /icons/.test(r.src));
ok('stranger host serves /favicon.ico, /favicon.svg and /brand/*', vr && new RegExp('^' + vr.src + '$').test('/favicon.ico') && new RegExp('^' + vr.src + '$').test('/brand/logo-light.svg'));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
