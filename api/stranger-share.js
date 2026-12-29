// ═══════════════════════════════════════════════════
// Stranger — the pages behind shared links, with their link previews written into the HTML (crawlers don't run JS):
//   guessme.parafree.app/<handle>   someone's personal anonymous link (kind=h) → m.html + their own preview
//                    picture /og/<handle>.png. The handle is chosen in Me (else it is the 6-letter code). Not indexed.
//   guessme.parafree.app/           → the Guess Me landing (api/stranger-cwm.js); /app = the Guess Me app
//   stranger.parafree.app/m/<code|Name-1234>, /chat-with-me/<x>, /anon-chat/<x>, /chat-with-me-anonymously/<x>
//                    → 301 to the personal link (kind=m / kind=old). /m/<code>?go=ask|leave|own is the same page on the main
//                    site, where the visitor's tap continues (18+ rules, then the app) so everything stays one app / one device.
//   /c/<id>          one shared Midnight Confession poster → the app (opens the confession feed) + /og/c/<id>.png
// Everyone gets the same HTML at once — Facebook / Messenger / WhatsApp / Telegram included: no redirect (except the
// old-name 301), no JS gate, no human check. Titles have no emoji (they'd show as boxes in some previews).
// ═══════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const SITE = 'https://stranger.parafree.app';
const LINK_HOST = 'guessme.parafree.app';
const linkBase = () => process.env.STRANGER_LINK_BASE || `https://${LINK_HOST}/`;   // (tests point these at the local server)
const goBase = () => process.env.STRANGER_GO_BASE || `https://${LINK_HOST}/`;   // a personal link's taps continue on guessme.parafree.app (the whole Guess Me app runs there)
const HANDLE = /^[a-z0-9._]{1,20}$/;
const httpBase = (u) => String(u || '').trim().replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/+$/, '');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CODE = /^[a-hjkmnp-z2-9]{6}$/;
const files = {};
const file = (n) => files[n] || (files[n] = fs.readFileSync(path.join(__dirname, '..', 'stranger', n), 'utf8'));

async function getJson(url, ms = 3000) {
  for (let i = 0; i < 2; i++) {   // one quick retry: a dropped keep-alive connection shouldn't make a live link look dead
    try { const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/json' } }); return await r.json(); } catch (_) { /* again */ }
  }
  return null;
}
/** the page's own title / description / og / twitter tags are replaced by `m`; `base` makes relative paths work at /c/<id> */
function withMeta(html, m, base) {
  let out = html
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+(?:name|property)="(?:description|og:[^"]*|twitter:[^"]*)"[^>]*>\s*/gi, '');
  const tags = `<title>${esc(m.title)}</title>
<meta name="description" content="${esc(m.desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Stranger Chat BD">
<meta property="og:locale" content="bn_BD"><meta property="og:locale:alternate" content="en_US">
<meta property="og:title" content="${esc(m.title)}">
<meta property="og:description" content="${esc(m.desc)}">
<meta property="og:url" content="${esc(m.url)}">
<meta property="og:image" content="${esc(m.image)}"><meta property="og:image:secure_url" content="${esc(m.image)}"><meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(m.alt)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(m.title)}"><meta name="twitter:description" content="${esc(m.desc)}"><meta name="twitter:image" content="${esc(m.image)}">
<link rel="canonical" href="${esc(m.url)}">
${base ? `<base href="${base}">` : ''}${m.script ? `<script>${m.script}</script>` : ''}`;
  return out.replace(/(<meta charset="utf-8">)/i, `$1\n${tags}`);
}
const nameOf = (id) => String(id || '').replace(/#\d{4}$/, '').replace(/_/g, ' ');
const linkData = (c) => JSON.stringify({ mask: c.id.replace('#', '-'), code: c.code, handle: c.handle || c.code, avatar: c.avatar, color: c.color }).replace(/</g, '\\u003c');
/** the personal link page's meta: the title / description the spec asks for, og:url = the subdomain link */
function linkMeta(c, handle) {
  const h = c ? c.handle || c.code : handle;
  return {
    title: c ? `${h}-এর সাথে বেনামে চ্যাট করো — গেস করো তো কে?` : 'বেনামে চ্যাট করো — Stranger Chat BD',
    desc: 'লাইভ বেনামি চ্যাট। অফলাইনে থাকলে মেসেজ রেখে যাও। নাম বা সাইন-আপ লাগবে না। Stranger Chat BD',
    url: `https://${LINK_HOST}/${h}`, image: `https://${LINK_HOST}/og/${c ? h : 'none'}.png?v=${c ? encodeURIComponent(String(c.avatar) + '.' + c.color + '.' + h).slice(0, 80) : '0'}`,
    alt: c ? `${h}-এর সাথে বেনামে চ্যাট করো — Stranger` : 'Stranger Chat BD',
  };
}
const redirect = (res, to, code = 301) => { res.setHeader('Cache-Control', code === 301 ? 'public, s-maxage=3600' : 'no-store'); res.setHeader('Location', to); return res.status(code).end(); };

module.exports = async function handler(req, res) {
  const q = req.query || {}, api = httpBase(process.env.STRANGER_CF_URL);
  const host = String((req.headers && req.headers.host) || '');
  const pre = /(^|\.)(stranger|guessme)\.parafree\.app$/.test(host) || !host ? '/' : '/stranger/';   // parafree.app/stranger/… keeps working
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (q.kind === 'h') {   // guessme.parafree.app/<handle>
    const raw = String(q.id || ''), handle = raw.toLowerCase();
    if (!HANDLE.test(handle)) return redirect(res, SITE + '/', 302);
    const j = await getJson(api + '/mask-info?h=' + encodeURIComponent(handle)), c = j && j.ok ? j.card : null;
    if (c && (c.handle || c.code) !== raw) return redirect(res, linkBase() + (c.handle || c.code));   // /Pritom, or a code whose owner chose a name → the one link
    const meta = { ...linkMeta(c, handle), script: (c ? `window.__STRANGER_LINK=${linkData(c)};` : 'window.__STRANGER_GONE=1;') + `window.__STRANGER_GO=${JSON.stringify(goBase())};` };
    res.setHeader('Cache-Control', c ? 'public, s-maxage=300, stale-while-revalidate=3600' : 'public, s-maxage=60');
    return res.status(c ? 200 : 404).send(withMeta(file('gm-visit.html'), meta, '/'));   // the premium Guess Me visitor page
  }
  if (q.kind === 'm' || q.kind === 'old') {   // the older link formats → 301 to the personal link (crawlers included)
    const raw = String(q.id || '');
    let id = ''; try { id = decodeURIComponent(raw).normalize('NFKC'); } catch (_) {}
    const low = id.toLowerCase();
    const j = HANDLE.test(low) ? await getJson(api + '/mask-info?h=' + encodeURIComponent(low))
      : /^[\p{L}\p{M}\p{N}_]{3,20}-\d{4}$/u.test(id) ? await getJson(api + '/mask-info?id=' + encodeURIComponent(id)) : null;
    const c = j && j.ok ? j.card : null;
    const go = String(q.go || '');
    if (q.kind === 'm' && c && ['ask', 'leave', 'own'].includes(go)) {   // a tap on the personal link page: continue here, on the main site
      const meta = { ...linkMeta(c), script: `window.__STRANGER_LINK=${linkData(c)};` };
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(withMeta(file('m.html'), meta, pre));
    }
    if (c) return redirect(res, linkBase() + (c.handle || c.code));
    if (HANDLE.test(low)) return redirect(res, linkBase() + low);   // (the link page itself says "This link isn't active")
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    return res.status(404).send(withMeta(file('m.html'), { ...linkMeta(null, ''), script: 'window.__STRANGER_GONE=1;' }, pre));
  }
  if (q.kind === 'c') {
    const id = String(q.id || '').toLowerCase().slice(0, 20);
    const j = /^[0-9a-z]{6,20}$/.test(id) ? await getJson(api + '/confess-info?id=' + id) : null, p = j && j.ok ? j.post : null;
    const meta = {
      title: 'মাঝরাতের কনফেশন | Midnight Confession — Stranger Chat BD',
      desc: p ? 'বেনামে লেখা একটা মাঝরাতের কনফেশন। পড়ো, রিয়েক্ট করো — প্রতি রাত ১২টায় নতুন কনফেশন। Stranger Chat BD' : 'প্রতি রাত ১২:০০–১২:৩০ বেনামে মনের কথা — পড়ো, রিয়েক্ট করো। Stranger Chat BD',
      url: `${SITE}/c/${id}`, image: `${SITE}/og/c/${p ? id : 'none'}.png`, alt: 'Midnight Confession — Stranger',
      // the app opens the confession feed (the shared poster on top) at /confess
      script: `try{sessionStorage.setItem('stranger_cf_focus',${JSON.stringify(id)});history.replaceState(null,'',${JSON.stringify(pre + 'confess?ref=share&c=')}+${JSON.stringify(id)})}catch(e){}`,
    };
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.status(p ? 200 : 404).send(withMeta(file('index.html'), meta, pre));
  }
  return res.status(404).send('not found');
};
module.exports._withMeta = withMeta;
