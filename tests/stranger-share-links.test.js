// Share link previews: /m/<code> (short, English-only; old /m/<Name-1234> → 301), /c/<id> (one confession poster) and their
// 1200×630 pictures /og/m/<code>.png, /og/c/<id>.png. The worker is mocked (no network).
const path = require('path');
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ✅ ' + name); } else { fail++; console.log('  ❌ FAIL: ' + name + (extra ? ' — ' + extra : '')); } };
process.env.STRANGER_CF_URL = 'https://worker.test';
const CARD = { id: 'হাসিখুশি_বাঘ#4821', avatar: 'panda', color: 1, code: 'k7x2p9' };
const POST = { id: 'a1b2c3d4e5f6', tpl: 'love', size: 22, text: 'আজ এখানে লিখলাম, অন্তত কেউ তো পড়লো। 🥹', alias: 'ভোরের শিশির', at: Date.now() };
const seen = [];
global.fetch = async (url) => {
  const u = new URL(url); seen.push(u.pathname + u.search);
  if (u.host !== 'worker.test') return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
  if (u.pathname === '/mask-info') {
    const hit = u.searchParams.get('code') === CARD.code || u.searchParams.get('id') === 'হাসিখুশি_বাঘ-4821';
    return { ok: hit, status: hit ? 200 : 404, json: async () => (hit ? { ok: true, card: CARD } : { ok: false }) };
  }
  if (u.pathname === '/confess-info') { const hit = u.searchParams.get('id') === POST.id; return { ok: hit, json: async () => (hit ? { ok: true, post: POST } : { ok: false, error: 'gone' }) }; }
  return { ok: false, status: 404, json: async () => ({}) };
};
const share = require(path.join(__dirname, '..', 'api', 'stranger-share.js'));
const og = require(path.join(__dirname, '..', 'api', 'stranger-og.js'));
const call = (h, query, host = 'stranger.parafree.app') => new Promise((done) => {
  const res = { code: 200, h: {}, setHeader(k, v) { this.h[k] = v; return this; }, status(c) { this.code = c; return this; }, send(b) { done({ code: this.code, h: this.h, body: String(b) }); }, end() { done({ code: this.code, h: this.h, body: '' }); } };
  h({ query, headers: { host } }, res);
});
const meta = (html, k) => { const m = html.match(new RegExp(`<meta (?:property|name)="${k}" content="([^"]*)"`)); return m ? m[1].replace(/&amp;/g, '&') : null; };
const EMOJI = /\p{Extended_Pictographic}/u;

(async () => {
  console.log('Share link previews');
  let r = await call(share, { kind: 'm', id: 'k7x2p9' });
  ok('/m/<code>: 200 HTML, noindex', r.code === 200 && r.h['X-Robots-Tag'] === 'noindex' && /<html/i.test(r.body));
  ok('og:title exact, no emoji', meta(r.body, 'og:title') === 'আমার সাথে বেনামে চ্যাট করো | Chat with me anonymously' && !EMOJI.test(meta(r.body, 'og:title')));
  ok('og:description names the Mask', meta(r.body, 'og:description') === 'হাসিখুশি বাঘ-এর সাথে বেনামে চ্যাট করো — নাম বা সাইন-আপ লাগবে না। Stranger Chat BD', meta(r.body, 'og:description'));
  ok('og:image = the per-user PNG (absolute https, ?v=)', /^https:\/\/stranger\.parafree\.app\/og\/m\/k7x2p9\.png\?v=/.test(meta(r.body, 'og:image')));
  ok('og:image 1200×630, og:type website, og:url short, twitter large', meta(r.body, 'og:image:width') === '1200' && meta(r.body, 'og:image:height') === '630' && meta(r.body, 'og:type') === 'website'
    && meta(r.body, 'og:url') === 'https://stranger.parafree.app/m/k7x2p9' && meta(r.body, 'twitter:card') === 'summary_large_image');
  ok('one set of tags (the generic ones are replaced)', (r.body.match(/property="og:image"/g) || []).length === 1 && (r.body.match(/<title>/g) || []).length === 1);
  ok('<title> has no emoji', !EMOJI.test((r.body.match(/<title>([^<]*)/) || [])[1] || 'x'));
  ok('the page knows the Mask (no extra lookup needed)', r.body.includes('window.__STRANGER_MASK="হাসিখুশি_বাঘ-4821"'));
  r = await call(share, { kind: 'm', id: encodeURIComponent('হাসিখুশি_বাঘ-4821'), ref: 'story' });
  ok('old /m/<Bangla-name> → 301 /m/<code> (ref kept)', r.code === 301 && r.h.Location === '/m/k7x2p9?ref=story', JSON.stringify(r.h));
  r = await call(share, { kind: 'm', id: encodeURIComponent('হাসিখুশি_বাঘ-4821') }, 'parafree.app');
  ok('…on parafree.app/stranger too', r.code === 301 && r.h.Location === '/stranger/m/k7x2p9');
  r = await call(share, { kind: 'm', id: 'zzzzzz' });
  ok('unknown code: the page says the link does not work', r.code === 200 && !r.body.includes('window.__STRANGER_MASK="') && r.body.includes('window.__STRANGER_GONE=1;'));
  r = await call(share, { kind: 'm', id: '%3Cimg%20src=x%3E' });
  ok('a junk link never reaches the worker as a lookup', r.code === 200 && !seen.some((s) => s.includes('img')));
  r = await call(share, { kind: 'c', id: POST.id });
  ok('/c/<id>: 200, the poster\'s picture, short og:url', r.code === 200 && meta(r.body, 'og:image') === 'https://stranger.parafree.app/og/c/a1b2c3d4e5f6.png' && meta(r.body, 'og:url') === 'https://stranger.parafree.app/c/a1b2c3d4e5f6');
  ok('/c/<id>: opens the confession feed with that poster first', r.body.includes("sessionStorage.setItem('stranger_cf_focus',\"a1b2c3d4e5f6\")") && r.body.includes('/confess?ref=share&c=') && r.body.includes('<base href="/">'));
  ok('/c/<id>: no emoji in the title', !EMOJI.test(meta(r.body, 'og:title')));
  r = await call(share, { kind: 'c', id: 'ffffffffffff' });
  ok('/c/<gone>: 404 with the plain confession picture', r.code === 404 && /\/og\/c\/none\.png$/.test(meta(r.body, 'og:image')));

  console.log('Share pictures');
  const size = (b) => [b.readUInt32BE(16), b.readUInt32BE(20)];
  const pm = await og._png(CARD, 'm'), pc = await og._png(POST, 'c'), pg = await og._png({ title: 'আড্ডা 🎉', emoji: '🎉', pub: true, slug: 'adda' }, 'g'), pn = await og._png(null, 'm');
  ok('mask / confession / group / fallback: 1200×630 PNGs', [pm, pc, pg, pn].every((b) => b.slice(1, 4).toString() === 'PNG' && size(b).join('x') === '1200x630'));
  const sm = await og._maskSvg(CARD), sc = await og._confessSvg(POST);
  ok('mask picture: no <text> (Bangla shaped into outlines), the avatar drawn, the short link in the pill', !/<text/.test(sm) && /<svg x="116" y="196"/.test(sm) && sm.includes('#F2545B'));
  ok('confession picture: the poster colours of its template', sc.includes('#ff7aa2') && !/<text/.test(sc));
  r = await new Promise((done) => og({ query: { mask: 'k7x2p9' } }, { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.c = c; return this; }, send(b) { done({ c: this.c, h: this.h, b }); }, end() { done({ c: this.c, h: this.h }); } }));
  ok('/og/m/<code>.png: PNG, a day at the CDN', r.c === 200 && r.h['Content-Type'] === 'image/png' && /s-maxage=86400/.test(r.h['Cache-Control']));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
