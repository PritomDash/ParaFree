// Share link previews: the personal link chatwithme-anonymously.parafree.app/<handle> (every older format → 301 to it),
// /c/<id> (one confession poster) and their 1200×630 pictures /og/<handle>.png, /og/c/<id>.png. The worker is mocked.
const path = require('path');
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ✅ ' + name); } else { fail++; console.log('  ❌ FAIL: ' + name + (extra ? ' — ' + extra : '')); } };
process.env.STRANGER_CF_URL = 'https://worker.test';
const CARD = { id: 'হাসিখুশি_বাঘ#4821', avatar: 'panda', color: 1, code: 'k7x2p9', handle: 'pritom' };
const LINK = 'https://chatwithme-anonymously.parafree.app/';
const POST = { id: 'a1b2c3d4e5f6', tpl: 'love', size: 22, text: 'আজ এখানে লিখলাম, অন্তত কেউ তো পড়লো। 🥹', alias: 'ভোরের শিশির', at: Date.now() };
const seen = [];
global.fetch = async (url) => {
  const u = new URL(url); seen.push(u.pathname + u.search);
  if (u.host !== 'worker.test') return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
  if (u.pathname === '/mask-info') {
    const hit = u.searchParams.get('code') === CARD.code || ['k7x2p9', 'pritom'].includes(u.searchParams.get('h')) || u.searchParams.get('id') === 'হাসিখুশি_বাঘ-4821';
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
  const SUB = 'chatwithme-anonymously.parafree.app';
  let r = await call(share, { kind: 'h', id: 'pritom' }, SUB);
  ok('<handle>: 200 HTML, noindex', r.code === 200 && r.h['X-Robots-Tag'] === 'noindex' && /<html/i.test(r.body));
  ok('og:title exact', meta(r.body, 'og:title') === 'pritom-এর সাথে বেনামে চ্যাট করো — গেস করো তো কে?', meta(r.body, 'og:title'));
  ok('og:description exact', meta(r.body, 'og:description') === 'লাইভ বেনামি চ্যাট। অফলাইনে থাকলে মেসেজ রেখে যাও। নাম বা সাইন-আপ লাগবে না। Stranger Chat BD', meta(r.body, 'og:description'));
  ok('og:image = the per-user PNG on the subdomain (absolute https, ?v=)', /^https:\/\/chatwithme-anonymously\.parafree\.app\/og\/pritom\.png\?v=/.test(meta(r.body, 'og:image')), meta(r.body, 'og:image'));
  ok('og:image 1200×630, og:type website, og:url + canonical = the link, twitter large', meta(r.body, 'og:image:width') === '1200' && meta(r.body, 'og:image:height') === '630' && meta(r.body, 'og:type') === 'website'
    && meta(r.body, 'og:url') === LINK + 'pritom' && r.body.includes('<link rel="canonical" href="' + LINK + 'pritom">') && meta(r.body, 'twitter:card') === 'summary_large_image');
  ok('one set of tags (the generic ones are replaced)', (r.body.match(/property="og:image"/g) || []).length === 1 && (r.body.match(/<title>/g) || []).length === 1);
  ok('<title> / og tags: no emoji, no 18+', !EMOJI.test((r.body.match(/<title>([^<]*)/) || [])[1] || 'x') && !/18\+|১৮\+/.test(r.body.split('</head>')[0]),);
  ok('the page knows the person (no extra lookup) and where a tap continues', r.body.includes('window.__STRANGER_LINK={"mask":"হাসিখুশি_বাঘ-4821","code":"k7x2p9","handle":"pritom"') && r.body.includes('window.__STRANGER_GO="https://stranger.parafree.app/"') && r.body.includes('<base href="/">'));
  r = await call(share, { kind: 'h', id: 'k7x2p9' }, SUB);
  ok('the code of someone who chose a name → 301 to the name', r.code === 301 && r.h.Location === LINK + 'pritom', JSON.stringify(r.h));
  r = await call(share, { kind: 'h', id: 'Pritom' }, SUB);
  ok('capitals → 301 to the lower-case link', r.code === 301 && r.h.Location === LINK + 'pritom');
  r = await call(share, { kind: 'h', id: 'zzzzzz' }, SUB);
  ok('unknown handle: 404, the page says the link isn\'t active', r.code === 404 && r.body.includes('window.__STRANGER_GONE=1;') && !r.body.includes('window.__STRANGER_LINK='));
  r = await call(share, { kind: 'h', id: 'a<b>' }, SUB);
  ok('a junk address: 302 to stranger.parafree.app, never looked up', r.code === 302 && r.h.Location === 'https://stranger.parafree.app/' && !seen.some((x) => x.includes('%3C') || x.includes('<')));
  for (const [kind, id, what] of [['m', 'k7x2p9', '/m/<code>'], ['m', encodeURIComponent('হাসিখুশি_বাঘ-4821'), '/m/<Bangla-name>'], ['old', 'k7x2p9', '/chat-with-me/<code>'], ['old', 'pritom', '/anon-chat/<handle>'], ['old', 'Pritom', '/chat-with-me-anonymously/<Handle>']]) {
    r = await call(share, { kind, id });
    ok(`${what} → 301 to the personal link`, r.code === 301 && r.h.Location === LINK + 'pritom', JSON.stringify(r.h));
  }
  r = await call(share, { kind: 'm', id: encodeURIComponent('হাসিখুশি_বাঘ-4821') }, 'parafree.app');
  ok('…from parafree.app/stranger/m/ too', r.code === 301 && r.h.Location === LINK + 'pritom');
  r = await call(share, { kind: 'm', id: 'k7x2p9', go: 'ask' });
  ok('/m/<code>?go=ask (a tap on the link page): the page on the main site, not cached', r.code === 200 && r.h['Cache-Control'] === 'no-store' && r.body.includes('window.__STRANGER_LINK=') && !r.body.includes('window.__STRANGER_GO="'));
  r = await call(share, { kind: 'm', id: '%3Cimg%20src=x%3E' });
  ok('a junk link never reaches the worker as a lookup', r.code === 404 && !seen.some((x) => x.includes('img')));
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
  ok('link picture: no <text> (Bangla shaped into outlines), the avatar in the gold circle, the red link pill, no 18+', !/<text/.test(sm) && /<svg x="116" y="206"/.test(sm) && sm.includes('#FFCF6E') && sm.includes('#F2545B'));
  ok('every share picture: no 18+ line', ![sm, sc, await og._svg({ title: 'আড্ডা', emoji: '', pub: true, slug: 'adda' })].some((x) => /১৮/.test(x)) && !/১৮\+/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'api', 'stranger-og.js'), 'utf8')));
  ok('confession picture: the poster colours of its template', sc.includes('#ff7aa2') && !/<text/.test(sc));
  r = await new Promise((done) => og({ query: { mask: 'k7x2p9' } }, { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.c = c; return this; }, send(b) { done({ c: this.c, h: this.h, b }); }, end() { done({ c: this.c, h: this.h }); } }));
  ok('/og/m/<code>.png: PNG, a day at the CDN', r.c === 200 && r.h['Content-Type'] === 'image/png' && /s-maxage=86400/.test(r.h['Cache-Control']));
  r = await new Promise((done) => og({ query: { h: 'pritom' } }, { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.c = c; return this; }, send(b) { done({ c: this.c, h: this.h, b }); }, end() { done({ c: this.c, h: this.h }); } }));
  ok('/og/<handle>.png on the subdomain: PNG 1200×630', r.c === 200 && r.h['Content-Type'] === 'image/png' && size(r.b).join('x') === '1200x630');
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
