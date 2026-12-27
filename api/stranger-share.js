// ═══════════════════════════════════════════════════
// Stranger — the pages behind shared links, with their link previews written into the HTML (crawlers don't run JS):
//   /m/<code>        someone's anonymous link (a 6-letter code) → m.html + their own preview picture /og/m/<code>.png
//   /m/<Name-1234>   an old link with the Mask name in it → 301 to /m/<code> (the name may be Bangla: long %E0… URLs)
//   /c/<id>          one shared Midnight Confession poster → the app (opens the confession feed) + /og/c/<id>.png
// Everyone gets the same HTML at once — Facebook / Messenger / WhatsApp / Telegram included: no redirect (except the
// old-name 301), no JS gate, no human check. Titles have no emoji (they'd show as boxes in some previews).
// ═══════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const SITE = 'https://stranger.parafree.app';
const httpBase = (u) => String(u || '').trim().replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/+$/, '');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CODE = /^[a-hjkmnp-z2-9]{6}$/;
const files = {};
const file = (n) => files[n] || (files[n] = fs.readFileSync(path.join(__dirname, '..', 'stranger', n), 'utf8'));

async function getJson(url, ms = 3000) {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/json' } }); return await r.json(); } catch (_) { return null; }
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

module.exports = async function handler(req, res) {
  const q = req.query || {}, api = httpBase(process.env.STRANGER_CF_URL);
  const host = String((req.headers && req.headers.host) || '');
  const pre = /(^|\.)stranger\.parafree\.app$/.test(host) || !host ? '/' : '/stranger/';   // parafree.app/stranger/… keeps working
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (q.kind === 'm') {
    const raw = String(q.id || '');
    let code = raw.toLowerCase();
    if (!CODE.test(code)) {   // an old /m/<Name-1234> link → its short code
      let id = ''; try { id = decodeURIComponent(raw).normalize('NFKC'); } catch (_) {}
      const j = id && /^[\p{L}\p{M}\p{N}_]{3,20}-\d{4}$/u.test(id) ? await getJson(api + '/mask-info?id=' + encodeURIComponent(id)) : null;
      if (j && j.ok && j.card && CODE.test(j.card.code)) {
        res.setHeader('Cache-Control', 'public, s-maxage=3600');
        res.setHeader('Location', pre + 'm/' + j.card.code + (q.ref ? '?ref=' + encodeURIComponent(String(q.ref).slice(0, 20)) : ''));
        return res.status(301).end();
      }
      res.setHeader('Cache-Control', 'public, s-maxage=60');
      return res.status(200).send(file('m.html'));   // the page says the link doesn't work
    }
    const j = await getJson(api + '/mask-info?code=' + code), c = j && j.ok ? j.card : null;
    const name = c ? nameOf(c.id) : '';
    const v = c ? encodeURIComponent(String(c.avatar) + '.' + c.color + '.' + c.id).slice(0, 80) : '0';
    const meta = {
      title: 'আমার সাথে বেনামে চ্যাট করো | Chat with me anonymously',
      desc: c ? `${name}-এর সাথে বেনামে চ্যাট করো — নাম বা সাইন-আপ লাগবে না। Stranger Chat BD` : 'বেনামে চ্যাট করো — নাম বা সাইন-আপ লাগবে না। Stranger Chat BD',
      url: `${SITE}/m/${code}`, image: `${SITE}/og/m/${code}.png?v=${v}`, alt: 'Chat with me anonymously — Stranger',
      script: c ? `window.__STRANGER_MASK=${JSON.stringify(c.id.replace('#', '-')).replace(/</g, '\\u003c')};` : 'window.__STRANGER_GONE=1;',   // no such code: the page says so at once
    };
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.status(200).send(withMeta(file('m.html'), meta, ''));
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
