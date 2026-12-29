// ═══════════════════════════════════════════════════
// Stranger — a group's link page: /g/<slug> (public, indexable) and /j/<code> (private, noindex), plus
// /sitemap-groups.xml (?sitemap=1). Light and fast: name, emoji, vibe, members, joined this week, last active, the 18+
// box and one big [Join] that goes straight into the group chat. Real numbers from the worker only.
// A public group that has rested 7 days says so and is noindexed; a group that is gone (deleted / hidden / no such link)
// says "This group is no longer available" and lists similar open groups. Never member lists or messages.
// ═══════════════════════════════════════════════════
const LOGO = require('../scripts/stranger-logo.js');
const SITE = 'https://stranger.parafree.app';
const httpBase = (u) => String(u || '').trim().replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/+$/, '');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bnNum = (n) => Number(n || 0).toLocaleString('bn-BD');
const WORKER_ORIGIN = () => { try { return new URL(httpBase(process.env.STRANGER_CF_URL)).origin; } catch (_) { return SITE; } };

async function getJson(url, ms = 3500) {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/json' } }); return await r.json(); } catch (_) { return null; }
}
function ago(at, now = Date.now()) {
  const s = Math.max(0, (now - at) / 1000);
  if (s < 60) return { bn: 'এইমাত্র', en: 'just now' };
  if (s < 3600) { const m = Math.round(s / 60); return { bn: bnNum(m) + ' মিনিট আগে', en: m + ' min ago' }; }
  if (s < 86400) { const h = Math.round(s / 3600); return { bn: bnNum(h) + ' ঘণ্টা আগে', en: h + (h === 1 ? ' hour ago' : ' hours ago') }; }
  const d = Math.round(s / 86400); return { bn: bnNum(d) + ' দিন আগে', en: d + (d === 1 ? ' day ago' : ' days ago') };
}
const card = (g, base) => `<a class="sim" href="${base}/g/${esc(g.slug)}"><span class="se">${esc(g.emoji)}</span><span><b>${esc(g.title)}</b><small>${g.online > 0 ? '● ' + bnNum(g.online) + ' জন এখন আছে · ' + g.online + ' here now' : bnNum(g.members) + ' সদস্য · ' + g.members + ' members'}</small></span></a>`;

function page({ g, similar, kind, base, ref, gone }) {
  const pub = kind === 'g';
  const canonical = pub && g ? `${SITE}/g/${g.slug}` : '';
  const noindex = !pub || gone || (g && g.resting);
  const title = g ? `${g.emoji} ${g.title} — বেনামি গ্রুপ চ্যাট | Anonymous group chat | Stranger` : 'This group is no longer available | Stranger';
  const desc = g ? (g.vibe ? `${g.vibe} — ` : '') + `“${g.title}”: an anonymous group chat on Stranger. Join with one tap — no sign-up, no name, 18+.` : 'This group is no longer available. Find another open group on Stranger — anonymous, no sign-up, 18+.';
  const og = g ? `${base}/og/${pub ? 'g/' + encodeURIComponent(g.slug) : 'j/' + encodeURIComponent(g.code)}.png?v=${encodeURIComponent((g.title + g.emoji + (g.vibe || '')).length + '-' + (g.created || 0))}` : `${base}/og-stranger.jpg`;
  const ogAbs = og.startsWith('http') ? og : SITE + og.replace(/^\/stranger/, '');
  const joinHash = g ? '#group=' + g.id + (pub ? '' : '.' + g.code) : '';
  const last = g && g.last ? ago(g.last) : null;
  const lang = g && /[ঀ-৿]/.test(g.title + (g.vibe || '')) ? 'bn' : 'bn';
  const theme = LOGO.inlineLogo(26, 'gl');
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}${canonical ? `<link rel="canonical" href="${canonical}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="Stranger"><meta property="og:title" content="${esc(g ? g.emoji + ' ' + g.title : 'Stranger')}">
<meta property="og:description" content="${esc(g ? 'বেনামে যোগ দাও — নাম লাগে না · Join anonymously — no sign-up' : desc)}"><meta property="og:image" content="${esc(ogAbs)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
${canonical ? `<meta property="og:url" content="${canonical}">` : ''}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(ogAbs)}">
<meta name="theme-color" content="#0A6B4A">${g ? `<link rel="preconnect" href="${esc(WORKER_ORIGIN())}" crossorigin><link rel="preconnect" href="https://challenges.cloudflare.com">` + ['app', 'i18n', 'store', 'avatars', 'stickers', 'icebreakers', 'call', 'contact-filter', 'tips', 'e2e', 'filters', 'groups'].map((m) => `<link rel="modulepreload" href="${base}/js/${m}.js">`).join('') + `<link rel="prefetch" href="${base}/assets/stranger.css" as="style">` : ''}<link rel="icon" href="${base}/favicon.ico" sizes="32x32"><link rel="icon" href="${base}/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${base}/icons/apple-touch-icon.png"><link rel="manifest" href="${base}/manifest.webmanifest">
<style>
:root{--bg:#f7f5f0;--surface:#fff;--text:#13261E;--text2:#4b5b53;--border:#e2ddd4;--accent:#0A6B4A;--accent2:#12936A;--red:#F2545B}
@media (prefers-color-scheme:dark){:root{--bg:#0f1311;--surface:#171c19;--text:#F2FBF6;--text2:#aab5af;--border:#2b3430;--accent:#12936A;--accent2:#4ADE9E}}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.55 system-ui,-apple-system,"Segoe UI","Noto Sans Bengali","Hind Siliguri",Roboto,sans-serif}
header{padding:14px 16px;border-bottom:1px solid var(--border)}header a{display:inline-flex;align-items:center;color:inherit;text-decoration:none}
main{max-width:560px;margin:0 auto;padding:22px 16px 48px}
.tile{width:96px;height:96px;border-radius:28px;background:var(--surface);border:1px solid var(--border);display:grid;place-items:center;font-size:54px;line-height:1}
h1{font-size:28px;line-height:1.35;margin:16px 0 6px;overflow-wrap:anywhere}.vibe{color:var(--text2);margin:0 0 12px;overflow-wrap:anywhere}
.stats{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 18px;padding:0;list-style:none}.stats li{background:var(--surface);border:1px solid var(--border);border-radius:999px;padding:4px 12px;font-size:14px}
.live{color:var(--accent2);font-weight:700}
.rest{background:color-mix(in srgb,var(--accent2) 14%,var(--surface));border:1px solid var(--border);border-radius:14px;padding:12px 14px;margin:0 0 16px}
.check{display:flex;gap:10px;align-items:flex-start;margin:6px 0 12px;font-size:15px}.check input{width:22px;height:22px;margin-top:2px;accent-color:var(--accent);flex:none}
.join{display:flex;width:100%;min-height:56px;align-items:center;justify-content:center;border:0;border-radius:999px;background:var(--accent);color:#fff;font:inherit;font-weight:800;font-size:19px;cursor:pointer;box-shadow:0 8px 24px rgba(10,107,74,.35)}
.join:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
.small{font-size:13px;color:var(--text2)}.links a{color:var(--accent2)}
ul.notes{padding-left:18px;color:var(--text2);font-size:14px;margin:18px 0}
h2{font-size:18px;margin:28px 0 10px}.sims{display:flex;flex-direction:column;gap:10px}
.sim{display:flex;gap:12px;align-items:center;padding:12px;border-radius:16px;background:var(--surface);border:1px solid var(--border);color:inherit;text-decoration:none;min-height:60px}
.sim .se{font-size:28px;width:44px;text-align:center}.sim b{display:block;overflow-wrap:anywhere}.sim small{color:var(--text2)}
.gone{font-size:22px;margin:8px 0}
</style>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-0QEEGS0DZQ"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-0QEEGS0DZQ');</script>
<script>/* a tap here counts for the app page this tab opens next (no human-check box for people who just tapped) */['pointerdown','keydown','touchstart'].forEach(function(e){addEventListener(e,function(){try{sessionStorage.setItem('pf_it','1')}catch(_){}},{capture:true,passive:true,once:true})})</script></head><body>
<header><a href="${base}/" aria-label="Stranger">${theme}</a></header>
<main>
${g ? `<div class="tile" aria-hidden="true">${esc(g.emoji)}</div>
<h1>${esc(g.title)}</h1>
${g.vibe ? `<p class="vibe">${esc(g.vibe)}</p>` : ''}
<ul class="stats">
${g.online > 0 ? `<li class="live">● ${bnNum(g.online)} জন এখন আছে · ${g.online} here now</li>` : last ? `<li>🕒 শেষ সক্রিয় ${last.bn} · active ${last.en}</li>` : ''}
<li>👥 ${bnNum(g.members)} সদস্য · ${g.members} members</li>
${g.joinsWeek ? `<li>✨ এই সপ্তাহে ${bnNum(g.joinsWeek)} জন যোগ দিয়েছে · ${g.joinsWeek} joined this week</li>` : ''}
${pub ? '' : '<li>🔒 প্রাইভেট গ্রুপ · Private group</li>'}
</ul>
${g.resting ? '<p class="rest">💤 এই গ্রুপটা এখন বিশ্রামে — যোগ দিয়ে জাগিয়ে তোলো!<br><span class="small">This group is resting — join to wake it up.</span></p>' : ''}
<label class="check" id="ageRow"><input type="checkbox" id="age"> <span>আমার বয়স ১৮+ এবং আমি <a href="${base}/terms" target="_blank">শর্তাবলি</a> মানছি<br><span class="small">I'm 18+ and agree to the Terms</span></span></label>
<button class="join" id="join" type="button" disabled>যোগ দাও · Join</button>
<p class="small" style="text-align:center;margin:10px 0 0">নাম লাগে না, সাইন-আপ নেই · No sign-up — you get a random Mask name</p>
<ul class="notes">
<li>${pub ? 'পাবলিক গ্রুপে ফোন নম্বর আর লিংক আটকে দেওয়া হয় · Phone numbers and links are blocked in public groups.' : 'শুধু লিংক যাদের কাছে আছে তারাই আসতে পারে · Only people with this link can join.'}</li>
<li>গ্রুপ চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড নয়; রিপোর্ট আর ব্লক সবসময় আছে · Group chats are not end-to-end encrypted; report and block are always there.</li>
</ul>
<p class="small links"><a href="${base}/terms">Terms</a> · <a href="${base}/privacy">Privacy</a> · <a href="${base}/safety">Safety</a></p>`
    : `<p class="gone">😕 এই গ্রুপটা আর নেই</p><h1>This group is no longer available</h1><p class="vibe">It may have been deleted by its owner or hidden after reports. Here are some open groups instead:</p>`}
${similar && similar.length ? `<h2>${g ? 'এমন আরও গ্রুপ · Similar groups' : 'খোলা গ্রুপ · Open groups'}</h2><div class="sims">${similar.map((s) => card(s, base)).join('')}</div>` : ''}
${!g ? `<p style="margin-top:20px"><a class="join" href="${base}/group-chat" style="text-decoration:none">সব গ্রুপ দেখো · See all groups</a></p>` : ''}
</main>
${g ? `<script>
(function(){
  var age=document.getElementById('age'),join=document.getElementById('join'),row=document.getElementById('ageRow');
  var ok=false;try{ok=localStorage.getItem('stranger_rules_v1')==='yes';}catch(e){}
  if(ok){row.hidden=true;join.disabled=false;}
  try{fetch('/api/stranger-config',{cache:'no-store'}).then(function(r){return r.json();}).then(function(c){if(c&&c.configured&&c.ws)localStorage.setItem('stranger_config',JSON.stringify(c));}).catch(function(){});}catch(e){}
  age.addEventListener('change',function(){join.disabled=!age.checked;});
  join.addEventListener('click',function(){
    if(!ok&&!age.checked)return;
    try{localStorage.setItem('stranger_rules_v1','yes');}catch(e){}
    try{gtag('event','group_link_join',{kind:${JSON.stringify(pub ? 'public' : 'private')}});}catch(e){}
    location.href=${JSON.stringify(base + '/?ref=' + encodeURIComponent(ref || (pub ? 'glink' : 'jlink')))}+${JSON.stringify(joinHash)};
  });
})();
</script>` : ''}
</body></html>`;
}

async function sitemap(res) {
  const base = httpBase(process.env.STRANGER_CF_URL);
  const j = base ? await getJson(base + '/groups-sitemap', 4000) : null;
  const rows = (j && j.groups) || [];
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + rows.map((r) => `  <url><loc>${SITE}/g/${esc(r.slug)}</loc><lastmod>${new Date(r.last || Date.now()).toISOString().slice(0, 10)}</lastmod></url>`).join('\n') + '\n</urlset>\n';
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
  return res.status(200).send(xml);
}

module.exports = async function handler(req, res) {
  const q = req.query || {};
  if (q.sitemap) return sitemap(res);
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const base = /^stranger\.parafree\.app$/i.test(host) ? '' : '/stranger';   // parafree.app/stranger/… and previews
  const slug = String(q.slug || '').toLowerCase().slice(0, 60), code = String(q.code || '').slice(0, 32);
  const kind = q.code !== undefined ? 'j' : 'g';
  const ref = /^[A-Za-z0-9_-]{1,40}$/.test(String(q.ref || '')) ? String(q.ref) : '';
  const api = httpBase(process.env.STRANGER_CF_URL);
  const valid = kind === 'g' ? /^[a-z0-9-]{1,60}$/.test(slug) : /^[a-z0-9]{6,32}$/.test(code);
  const j = api && valid ? await getJson(api + '/group-info?' + (kind === 'g' ? 'slug=' + slug : 'code=' + code)) : null;
  const g = j && j.ok ? j.group : null;
  if (g && kind === 'j') g.code = code;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', kind === 'g' ? 'public, s-maxage=30, stale-while-revalidate=120' : 'private, no-store');
  if (kind === 'j' || !g || g.resting) res.setHeader('X-Robots-Tag', 'noindex');
  if (kind === 'j') res.setHeader('Referrer-Policy', 'no-referrer');
  return res.status(g ? 200 : 404).send(page({ g, similar: (j && j.similar) || [], kind, base, ref, gone: !g }));
};
module.exports._page = page;
