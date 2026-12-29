'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const dir = path.join(root, 'stranger', 'twostrangerbd');
const routes = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).routes;
const host = 'twostrangerbd.parafree.app';
const slugs = ['', 'bangla-stranger-chat', 'ochena-manush-chat', 'aguntok-chat',
  'anonymous-chat-bangladesh', 'bangla-group-chat', 'two-stranger-bd'];
function resolve(hostname, pathname) {
  for (const r of routes) {
    if (!r.src || r.continue) continue;
    if ((r.has || []).some(h => h.type === 'host' && h.value !== hostname)) continue;
    if ((r.missing || []).some(h => h.type === 'host' && h.value === hostname)) continue;
    const match = pathname.match(new RegExp('^(?:' + r.src + ')$'));
    if (!match) continue;
    if (!r.dest) return r.status || null;
    return r.dest.replace(/\$(\d+)/g, (_, n) => match[Number(n)] || '');
  }
  return null;
}
const sitemap = fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8');
const titles = new Set();
for (const slug of slugs) {
  const pathname = slug ? '/' + slug : '/';
  const file = (slug || 'index') + '.html';
  const html = fs.readFileSync(path.join(dir, file), 'utf8');
  const canonical = 'https://' + host + pathname;
  assert.equal(resolve(host, pathname), '/stranger/twostrangerbd/' + file);
  assert.ok(html.includes('<link rel="canonical" href="' + canonical + '">'), file);
  assert.ok(sitemap.includes('<loc>' + canonical + '</loc>'), file);
  assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1, file);
  const title = (html.match(/<title>(.*?)<\/title>/) || [])[1];
  assert.ok(title && !titles.has(title), file);
  titles.add(title);
}
for (const file of ['sitemap.xml', 'sitemap-index.xml', 'robots.txt']) {
  assert.equal(resolve(host, '/' + file), '/stranger/twostrangerbd/' + file);
}
assert.ok(!sitemap.includes('https://stranger.parafree.app/'));
assert.equal(resolve(host, '/app'), '/stranger/index.html');
assert.equal(resolve('stranger.parafree.app', '/'), '/stranger/index.html');
const home = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
for (const marker of ['id="startBtn" data-open="chat"', 'id="installHero"',
  'id="installBtn"', 'id="langBtn"', 'id="rules"', 'id="agreeBtn"', 'id="app"',
  'src="/js/twostrangerbd-hero.js"', 'class="two-map"']) {
  assert.ok(home.includes(marker), 'missing original landing feature: ' + marker);
}
assert.ok(home.includes("gate(b.dataset.open)"), 'chat actions must use the original in-page gate');
console.log('TwoStrangerBD routes, canonicals and sitemap passed.');
