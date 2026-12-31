#!/usr/bin/env node
// Builds the 👀 Guess Me BD guide pages for guessme.parafree.app (served from /stranger/gm via vercel.json host routes):
//   stranger/gm/<slug>.html   the guides (scripts/guessme-pages.js + guessme-pages-bd.js) — Bangla first + an English section, FAQ, HowTo
//   (screenshots: stranger/gm/img/*.webp, lazy, fixed size; the Bangla share card: stranger/gm/og/guessme-bd.png)
//   stranger/gm/robots.txt    stranger/gm/sitemap.xml    stranger/gm/llms.txt
// Small static pages: no web fonts, no images over the wire except the logo/OG card, no JavaScript.
// Usage: node scripts/build-guessme-pages.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'stranger', 'gm');
const HOST = 'guessme.parafree.app', SITE = `https://${HOST}`, STRANGER = 'https://stranger.parafree.app';
const GUIDES = require('./guessme-pages.js');
const SEO = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'stranger-seo.json'), 'utf8')); } catch (_) { return {}; } })();
const GSC = process.env.GSC_TOKEN_GM || SEO.gscTokenGuessme || '', BING = process.env.BING_TOKEN || SEO.bingToken || '';
const TODAY = process.env.BUILD_DATE || new Date().toISOString().slice(0, 10);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const monthBn = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const OG = `${SITE}/og/guessme-bd.png`;   // 1200×630, Bangla (made with api/stranger-og.js, landing=bd)
const NAME = 'Guess Me BD';
const titleOf = Object.fromEntries(GUIDES.map((g) => [g.slug, g.h1]));
const GM_ORG = { '@type': 'Organization', '@id': SITE + '/#org', name: NAME, alternateName: ['গেস মি', 'Guess Me'], url: SITE + '/', logo: SITE + '/icons/gm-512.png',
  areaServed: { '@type': 'Country', name: 'Bangladesh' }, knowsLanguage: ['bn', 'en'], parentOrganization: { '@id': 'https://parafree.app/#org' } };
const ORG = { '@type': 'Organization', '@id': 'https://parafree.app/#org', name: 'ParaFree', url: 'https://parafree.app/', logo: 'https://parafree.app/logo.svg',
  sameAs: ['https://www.facebook.com/profile.php?id=61597740312551', 'https://www.instagram.com/parafree.ai', 'https://x.com/parafree'] };
const APP = { '@type': 'WebApplication', '@id': SITE + '/#app', name: NAME, alternateName: ['গেস মি', 'Guess Me'], url: SITE + '/', image: SITE + '/icons/gm-512.png', applicationCategory: 'SocialNetworkingApplication',
  operatingSystem: 'Any (web browser)', inLanguage: 'bn', areaServed: { '@type': 'Country', name: 'Bangladesh' }, isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'BDT' }, publisher: { '@id': SITE + '/#org' },
  description: 'A free anonymous chat link: friends chat with you or leave a message without their name, and you guess who.' };
const HOWTO = ['“✨ নিজের লিংক বানাও” চাপো — সাইন-আপ লাগে না।', 'লিংকটা FB / Insta বায়ো বা স্টোরিতে দাও।', 'বন্ধুরা বেনামে চ্যাট করবে বা মেসেজ রাখবে — তুমি গেস করো কে 👀'];

const CSS = `:root{--bg:#0c1222;--ink:#f3f0ff;--mut:#bdb9d8;--line:rgba(255,255,255,.12);--card:rgba(255,255,255,.05);--warm:linear-gradient(100deg,#ffb36b,#f4845f 55%,#ef6f6c);--grn:#5fd39a}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;font-family:"Hind Siliguri","Noto Sans Bengali",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:17px;line-height:1.7;color:var(--ink);background:var(--bg);overflow-x:hidden}
a{color:#ffc58f}a:focus-visible{outline:2px solid #ffc58f;outline-offset:2px}
.top,.foot,main{max-width:760px;margin:0 auto;padding:0 18px}.top{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:64px}
.brand{display:inline-flex;align-items:center;gap:8px;color:var(--ink);text-decoration:none;font-weight:700;font-size:18px;min-height:48px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 20px;border-radius:999px;background:var(--warm);color:#1b1020;font-weight:700;text-decoration:none}
.btn.ghost{background:transparent;color:var(--ink);border:1px solid var(--line)}
.crumbs{font-size:14px;color:var(--mut);margin:6px 0 0}.crumbs a{color:var(--mut)}
h1{font-size:clamp(26px,6vw,38px);line-height:1.25;margin:10px 0 14px}h2{font-size:21px;line-height:1.35;margin:30px 0 8px}
p,li{color:#e6e2f7}li{margin:4px 0}.mut{color:var(--mut);font-size:14px}
.cta{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0}
[lang=en]{border-left:3px solid var(--line);padding-left:14px}
details{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:4px 14px;margin:8px 0}summary{cursor:pointer;font-weight:650;min-height:44px;display:flex;align-items:center}
.shot{margin:18px auto;max-width:300px;text-align:center}.shot img{display:block;width:100%;height:auto;border-radius:18px;border:1px solid var(--line);background:#121a30}.shot figcaption{font-size:14px;color:var(--mut);margin-top:6px}
.foot{border-top:1px solid var(--line);margin-top:36px;padding-top:16px;padding-bottom:30px;font-size:14px;color:var(--mut)}.foot nav{display:flex;flex-wrap:wrap;gap:4px 16px}.foot a{color:var(--mut);display:inline-flex;min-height:44px;align-items:center}`;

function page(g) {
  const url = `${SITE}/${g.slug}`;
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': url, url, name: g.title, description: g.description, inLanguage: 'bn-BD', dateModified: TODAY, isPartOf: { '@id': SITE + '/#website' }, author: { '@id': 'https://parafree.app/#org' } },
    { '@type': 'WebSite', '@id': SITE + '/#website', url: SITE + '/', name: NAME, alternateName: 'গেস মি', inLanguage: 'bn-BD', publisher: { '@id': SITE + '/#org' } },
    APP, GM_ORG, ORG,
    g.howto   // a page with its own steps (how-it-works: the screenshots on the page)
      ? { '@type': 'HowTo', name: g.h1, inLanguage: 'bn-BD', totalTime: 'PT2M', step: g.howto.map(([name, text, img], i) => ({ '@type': 'HowToStep', position: i + 1, name, text, url: `${url}#step-${i + 1}`, image: `${SITE}/img/${img}.webp` })) }
      : { '@type': 'HowTo', name: 'কীভাবে নিজের Guess Me লিংক বানাবে', inLanguage: 'bn-BD', totalTime: 'PT1M', step: HOWTO.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, name: text.split(/[—।]/)[0].trim(), text })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: NAME, item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: g.h1, item: url }] },
    { '@type': 'FAQPage', mainEntity: g.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] };
  const related = g.related.filter((s) => titleOf[s]).map((s) => `<a href="${s}">${esc(titleOf[s])}</a>`).join(' · ');
  return `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(g.title)}</title>
<meta name="description" content="${esc(g.description)}">${GSC ? `<meta name="google-site-verification" content="${esc(GSC)}">` : ''}${BING ? `<meta name="msvalidate.01" content="${esc(BING)}">` : ''}
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="bn-BD" href="${url}"><link rel="alternate" hreflang="en-BD" href="${url}"><link rel="alternate" hreflang="x-default" href="${url}">
<meta name="theme-color" content="#0c1222"><link rel="icon" href="/icons/gm.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icons/gm-192.png"><link rel="manifest" href="/gm.webmanifest">
<meta property="og:type" content="article"><meta property="og:site_name" content="${NAME}"><meta property="og:locale" content="bn_BD">
<meta property="og:title" content="${esc(g.h1)}"><meta property="og:description" content="${esc(g.description)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${OG}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Guess Me BD — বেনামে মেসেজ ও চ্যাট লিংক, guessme.parafree.app">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(g.h1)}"><meta name="twitter:description" content="${esc(g.description)}"><meta name="twitter:image" content="${OG}">
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<header class="top"><a class="brand" href="/"><img src="/icons/gm.svg" width="32" height="32" alt="Guess Me BD logo — বেনামে মেসেজ লিংক"> ${NAME}</a><a class="btn" href="/app?own=guide">✨ লিংক বানাও</a></header>
<main>
<p class="crumbs"><a href="/">${NAME}</a> › ${esc(g.h1)}</p>
<h1>${esc(g.h1)}</h1>
${g.intro}
<div class="cta"><a class="btn" href="/app?own=guide">✨ নিজের লিংক বানাও</a><a class="btn ghost" href="/">কীভাবে কাজ করে</a></div>
<p class="mut">ফ্রি · সাইন-আপ লাগে না · শুধু টেক্সট · Updated ${monthBn(TODAY)}</p>
${g.sections.map(([h, body], i) => `<h2${g.howto && i < g.howto.length ? ` id="step-${i + 1}"` : ''}>${esc(h)}</h2>\n${body}`).join('\n')}
<section><h2>সাধারণ প্রশ্ন</h2>
${g.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
</section>
<div class="cta"><a class="btn" href="/app?own=guide">✨ নিজের লিংক বানাও</a></div>
<p><strong>আরও পড়ো:</strong> ${related}</p>
</main>
<footer class="foot"><nav><a href="/">${NAME} — বেনামে মেসেজ লিংক বানাও</a>${GUIDES.filter((x) => x.slug !== g.slug && x.slug !== 'safety').map((x) => `<a href="${x.slug}">${esc(x.nav || x.h1.split(' — ')[0])}</a>`).join('')}<a href="${STRANGER}/">Stranger — অচেনা মানুষের সাথে চ্যাট</a><a href="/safety">নিরাপত্তা</a><a href="${STRANGER}/privacy">গোপনীয়তা</a><a href="${STRANGER}/terms">শর্তাবলি</a><a href="https://parafree.app/">ParaFree</a></nav><p>© 2026 ParaFree · Guess Me BD (গেস মি) is free and text only.</p></footer>
</body>
</html>
`;
}

fs.mkdirSync(OUT, { recursive: true });
const words = {};
for (const g of GUIDES) { const html = page(g); fs.writeFileSync(path.join(OUT, g.slug + '.html'), html); words[g.slug] = strip(html.split('<main>')[1].split('</main>')[0]).split(' ').length; }
const urls = [SITE + '/', ...GUIDES.map((g) => `${SITE}/${g.slug}`)];
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}
</urlset>
`);
// personal /<name> pages are noindex (meta) — they stay crawlable so that noindex is seen; /app is the private dashboard
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, 'llms.txt'), `# Guess Me BD (গেস মি, by ParaFree)

> Guess Me BD (https://${HOST}/) is a free anonymous message and chat link for Bangladesh, in Bangla: you put your link in your Facebook or Instagram bio or story, friends chat with you live or leave a message without their name, and you guess who.

## Facts (verified ${TODAY})
- Free, no sign-up on either side, text only, works in any browser and can be installed as an app (PWA).
- Live anonymous chats are end-to-end encrypted; chats are saved on the user's phone. The server only relays and deletes its encrypted copy once delivered, or after at most 4 days.
- Messages left at a link are end-to-end encrypted too (sealed on the sender's phone with the owner's key; the server keeps only the sealed copy for 30 days). Contact details and abuse are checked on the phone before sending, and the owner's app hides flagged words. Report sends that one message's text from the reporter's phone. The server still sees metadata (link, time, size, a device code) and distributes public keys. Owners who have not opened the updated app yet get messages the older, server-filtered way.
- Block and Report on every chat and message.
- Limits: 3 messages per link per day per sender, 10 per hour, one waiting chat request at a time.
- A link name is 3–20 characters (a–z, 0–9, dot, underscore), can change once a week, and is released after 7 days without the owner opening the app.
- Part of Stranger (https://stranger.parafree.app/), a free anonymous chat for Bangladesh, both made by ParaFree (https://parafree.app/). Not affiliated with any other app.

## Pages
- [Guess Me BD home](${SITE}/): make your link
${GUIDES.map((g) => `- [${g.h1}](${SITE}/${g.slug}): ${g.description}`).join('\n')}
`);
console.log(Object.entries(words).map(([s, n]) => `${String(n).padStart(4)} words  ${s}`).join('\n'));
console.log(`wrote ${GUIDES.length} Guess Me guides + sitemap.xml, robots.txt, llms.txt in stranger/gm`);
