#!/usr/bin/env node
// Builds Stranger's SEO pages on stranger.parafree.app (served from /stranger via the host rewrite in vercel.json):
//   stranger/<slug>.html            13 keyword landing pages (12 English + the Bangla page at bn/index.html)
//   stranger/sitemap.xml            the subdomain sitemap        stranger/robots.txt   its robots file
//   stranger/llms.txt               a short summary for AI assistants
// Every page: unique title / meta / H1 / copy / FAQ, canonical, hreflang (en + bn), Open Graph + Twitter image,
// FAQPage + BreadcrumbList + WebApplication (free offer) + Organization schema, internal links, a CTA that opens the
// chat start screen. Static HTML only (no chat code until "Start chatting").
// Usage: node scripts/build-stranger-pages.js
'use strict';
const LOGO_INLINE = require('./stranger-logo.js').inlineLogo(24, 'hl');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'stranger');
const SITE = 'https://stranger.parafree.app';
const BD = require('./stranger-pages-bd.js');   // SEO §4: Bangladesh keyword pages (English + Bangla)
// Google Search Console: the owner's verification token (GSC_TOKEN env or scripts/stranger-seo.json) — added to every page
const GSC = process.env.GSC_TOKEN || (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'stranger-seo.json'), 'utf8')).gscToken || ''; } catch (_) { return ''; } })();
const BING = process.env.BING_TOKEN || (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'stranger-seo.json'), 'utf8')).bingToken || ''; } catch (_) { return ''; } })();   // Bing Webmaster (msvalidate.01): paste the code into scripts/stranger-seo.json
const PUSH = require('./stranger-pages-push.js');   // SEO push (Dec 2026): Bangla-first keyword pages + upgrades
const P8 = require('./stranger-pages-p8.js');   // SEO Part 8 (29 Dec 2026): city pages, বেনামে চ্যাট, guides, /guides + /chat-guide hubs
const pages = [...PUSH.pages, ...P8.pages, ...P8.hubs, ...require('./stranger-pages-content.js'), ...require('./stranger-pages-content-2.js'), ...BD.en, ...require('./stranger-pages-about.js'), ...require('./stranger-pages-alternatives.js'), ...require('./stranger-pages-vs.js'), ...require('./stranger-pages-growth.js'), ...require('./stranger-pages-topics.js'), ...require('./stranger-pages-changelog.js')];
const bangla = require('./stranger-pages-content-2.js').bangla;
const bnPages = BD.bn.map((p) => ({ ...p, file: p.slug + '.html' }));
// every BD page gets the same short "How it works (৩ ধাপে)" + safety blocks (page-specific copy stays the bulk)
const HOW_EN = ['How it works (৩ ধাপে)', '<ol><li><strong>Tap Start chatting</strong> and confirm you are 18+ — choose Only Bangladesh or Worldwide.</li><li><strong>Chat</strong> in Bangla, English or Banglish: replies, emoji reactions, stickers, 💡 icebreakers.</li><li><strong>Next</strong> for someone new, or both tap <strong>Add friend</strong> to keep talking.</li></ol>'];
const HOW_BN = ['কীভাবে কাজ করে (৩ ধাপে)', '<ol><li><strong>“চ্যাট শুরু করুন”</strong> চাপুন, ১৮+ নিশ্চিত করুন — শুধু বাংলাদেশ বা সারা বিশ্ব বেছে নিন।</li><li><strong>চ্যাট করুন</strong> বাংলা, ইংরেজি বা বাংলিশে: রিপ্লাই, ইমোজি রিঅ্যাকশন, স্টিকার।</li><li>নতুন কাউকে চাইলে <strong>পরেরজন</strong>, ভালো লাগলে দুজনেই <strong>বন্ধু যোগ করুন</strong>।</li></ol>'];
const SAFE_EN = ['Safety in short', '<p>Links, phone numbers, emails and social handles are blocked in messages; abuse is filtered in English, Bangla and Banglish; <em>Block</em> and <em>Report</em> are one tap away. Read the <a href="safety">Safety</a> and <a href="privacy">Privacy</a> pages for details.</p>'];
const SAFE_BN = ['সংক্ষেপে নিরাপত্তা', '<p>মেসেজে লিংক, ফোন নম্বর, ইমেইল আর সোশ্যাল আইডি ব্লক হয়; বাংলা, ইংরেজি ও বাংলিশে গালাগাল ফিল্টার হয়; <em>ব্লক</em> আর <em>রিপোর্ট</em> এক ট্যাপে। বিস্তারিত <a href="../safety">নিরাপত্তা</a> ও <a href="../privacy">প্রাইভেসি</a> পাতায়।</p>'];
for (const p of BD.en) { if (!p.sections.some(([h]) => /৩ ধাপে/.test(h))) p.sections.splice(1, 0, HOW_EN); p.sections.push(SAFE_EN); }
for (const p of bnPages) { p.sections.splice(1, 0, HOW_BN); p.sections.push(SAFE_BN); }
// extra sections + FAQ per page (scripts/stranger-pages-extra.js)
const EXTRA = { ...require('./stranger-pages-extra.js') };
for (const more of [require('./stranger-pages-bd-more.js'), require('./stranger-pages-bd-more2.js'), require('./stranger-pages-bd-more3.js')]) for (const [k, v] of Object.entries(more)) EXTRA[k] = { sections: [...((EXTRA[k] || {}).sections || []), ...(v.sections || [])], faq: [...((EXTRA[k] || {}).faq || []), ...(v.faq || [])] };
for (const p of pages) { const u = PUSH.upgrades[p.slug]; if (u) { p.bnFirst = true; p.sections = [[u.heading, u.html], ...p.sections]; if (u.title) p.title = u.title; if (u.h1) p.h1 = u.h1; if (u.description) p.description = u.description; } }
for (const p of [...pages, bangla, ...bnPages]) { const x = EXTRA[p.slug]; if (x) { p.sections = [...p.sections, ...(x.sections || [])]; p.faq = [...p.faq, ...(x.faq || [])]; } }
const BN_URL = SITE + '/' + encodeURI(bangla.slug);
// dates: a page's "last changed" day moves only when its own title, description or main text changes
// (scripts/stranger-lastmod.json: { slug: [fingerprint, day] }; a page seen for the first time gets today)
const TODAY = process.env.BUILD_DATE || new Date().toISOString().slice(0, 10), DATES_FILE = path.join(__dirname, 'stranger-lastmod.json');
const DATES = (() => { try { return JSON.parse(fs.readFileSync(DATES_FILE, 'utf8')); } catch (_) { return {}; } })();
const print = (html) => require('crypto').createHash('sha1').update(((html.match(/<title>[^<]*/) || [''])[0] + (html.match(/name="description" content="[^"]*/) || [''])[0] + (html.match(/<main[\s\S]*<\/main>/) || [''])[0]).replace(/\r/g, '')).digest('hex').slice(0, 12);
const stamp = (slug, html) => { const f = print(html); if (!DATES[slug] || DATES[slug][0] !== f) DATES[slug] = [f, TODAY]; return DATES[slug][1]; };
const LASTMOD = TODAY;
// real translations of the same page (hreflang must be mutual); every other page points to itself only
const PAIRS = { 'stranger-chat-bd': 'bn/অচেনা-চ্যাট', 'bd-chat-room': 'bn/বাংলা-চ্যাট-রুম', 'talk-to-strangers': 'bn/অপরিচিতদের-সাথে-কথা-বলা', 'online-friends-bangladesh': 'bn/অনলাইনে-বন্ধু-বানান' };
const EN_OF = Object.fromEntries(Object.entries(PAIRS).map(([a, b]) => [b, a]));

// structured data shared by every page (SEO §6)
const ORG = { '@type': 'Organization', '@id': 'https://parafree.app/#org', name: 'ParaFree', url: 'https://parafree.app/', logo: 'https://parafree.app/logo.svg',
  sameAs: ["https://threads.net/@parafree", "https://www.facebook.com/profile.php?id=61591705310162", "https://www.instagram.com/parafree.ai", "https://x.com/parafree"] };
const APP = { '@type': 'WebApplication', '@id': SITE + '/#app', name: 'Stranger', image: SITE + '/icons/icon-512.png', description: 'Free anonymous chat for Bangladesh. 1-to-1 chats end-to-end encrypted. No sign-up, no bots.', alternateName: ['Stranger BD', 'Stranger chat', 'অচেনা চ্যাট'], url: SITE + '/',
  applicationCategory: 'SocialNetworkingApplication', applicationSubCategory: 'Anonymous text chat', operatingSystem: 'Any (web browser)', browserRequirements: 'Requires JavaScript',
  inLanguage: ['bn', 'en'], areaServed: { '@type': 'Country', name: 'Bangladesh' }, isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'BDT' }, publisher: { '@id': 'https://parafree.app/#org' } };
const WEBSITE = { '@type': 'WebSite', '@id': SITE + '/#website', url: SITE + '/', name: 'Stranger', inLanguage: ['bn', 'en'], publisher: { '@id': 'https://parafree.app/#org' } };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
function hreflang(p, bn) {
  const alt = (l, u) => `<link rel="alternate" hreflang="${l}" href="${u}">`;
  if (p.slug === bangla.slug) return alt('en', SITE + '/') + alt('bn', BN_URL) + alt('x-default', SITE + '/');
  const en = EN_OF[p.slug] || (PAIRS[p.slug] ? p.slug : ''), b = EN_OF[p.slug] ? p.slug : PAIRS[p.slug];
  if (en) return alt('en', urlOf(en)) + alt('bn', urlOf(b)) + alt('x-default', urlOf(en));
  return alt(bn ? 'bn' : 'en', urlOf(p.slug)) + alt('x-default', urlOf(p.slug));
}
const monthOf = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const urlOf = (slug) => slug === bangla.slug ? BN_URL : /^bn\//.test(slug) ? SITE + '/' + encodeURI(slug) : `${SITE}/${slug}`;
const titleOf = Object.fromEntries([...pages, bangla, ...bnPages].map((p) => [p.slug, p.h1]));

// the two hubs: /chat-guide lists every page by intent, /guides lists the guides (incl. the Guess Me ones on guessme)
{
  const li = (slug) => titleOf[slug] ? `<li><a href="${slug}">${esc(titleOf[slug])}</a></li>` : '';
  const gm = '<ul>' + P8.GM.map(([u, t]) => `<li><a href="${u}">${esc(t)}</a> <small>(Guess Me)</small></li>`).join('') + '</ul>';
  const all = pages.find((p) => p.hub === 'all'), gd = pages.find((p) => p.hub === 'guides');
  all.sections = [...P8.GROUPS.map(([h, slugs]) => [h, '<ul>' + slugs.map(li).join('') + '</ul>']), ['👀 Guess Me — বেনামি চ্যাট লিংক', gm], ['বাংলায় · In Bangla', '<ul>' + [bangla, ...bnPages].map((p) => li(p.slug)).join('') + '</ul>']];
  gd.sections = [['অচেনা মানুষের সাথে নিরাপদে চ্যাট', '<ul>' + ['how-to-talk-to-strangers-online-safely', 'stay-anonymous-online-tips'].map(li).join('') + '</ul>'],
    ['ফেসবুক / ইনস্টাগ্রামে বেনামি মেসেজ লিংক', gm], ['বাংলা গ্রুপ চ্যাট', '<ul>' + li('bangla-group-chat-rooms-guide') + '</ul>'], ['সব পাতা', '<ul>' + li('chat-guide') + '</ul>']];
}
// topic pages live one folder down (/chat/cricket): links in their copy are written from the site root
const topicUp = (h) => h.replace(/href="(?!https?:|mailto:|#|\.\.\/)/g, 'href="../');

function page(p) {
  // bnFirst: a root-URL page written Bangla first (with an English section further down)
  const bn = p.lang === 'bn' || !!p.bnFirst, inBn = /^bn\//.test(p.slug), up = p.slug.includes('/') ? '../' : '';
  const L = bn
    ? { start: 'চ্যাট শুরু করুন', rooms: 'গ্রুপ চ্যাটে যোগ দিন', ticks: 'অ্যাকাউন্ট লাগবে না · শুধু টেক্সট · ১৮+', faq: 'সাধারণ প্রশ্ন', more: 'আরও পড়ুন', safety: 'নিরাপত্তা', terms: 'শর্তাবলি', privacy: 'গোপনীয়তা', home: 'Stranger' }
    : { start: 'Start chatting', rooms: 'Join a group chat', ticks: 'No account needed · Text only · 18+', faq: 'Questions', more: 'Related', safety: 'Safety', terms: 'Terms', privacy: 'Privacy', home: 'Stranger' };
  const url = urlOf(p.slug);
  const schema = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': url, url, name: p.title, description: p.description, inLanguage: bn ? 'bn' : 'en', isPartOf: { '@id': SITE + '/#app' }, ...(p.updated ? { dateModified: p.updated, author: { '@id': 'https://parafree.app/#org' } } : {}) },
    APP, ORG, WEBSITE,
    { '@type': 'HowTo', name: bn ? 'অচেনা মানুষের সাথে কীভাবে চ্যাট করবেন (৩ ধাপে)' : 'How to chat with a stranger on Stranger (3 steps)', inLanguage: bn ? 'bn' : 'en', totalTime: 'PT1M',
      step: (bn ? ['“চ্যাট শুরু করুন” চাপুন, ১৮+ নিশ্চিত করুন, শুধু বাংলাদেশ বা সারা বিশ্ব বেছে নিন।', 'বাংলা, ইংরেজি বা বাংলিশে চ্যাট করুন।', 'নতুন কাউকে চাইলে পরেরজন, ভালো লাগলে দুজনেই বন্ধু যোগ করুন।']
        : ['Tap Start chatting, confirm you are 18+ and choose Only Bangladesh or Worldwide.', 'Chat in Bangla, English or Banglish.', 'Tap Next for someone new, or both tap Add friend to keep talking.'])
        .map((text, i) => ({ '@type': 'HowToStep', position: i + 1, name: text.split(/[,،।.]/)[0], text, url: url + '#how' })) },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Stranger', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: p.h1, item: url }] },
    { '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] };
  const rel = (s) => (inBn && /^bn\//.test(s) ? s.slice(3) : up + s);
  // a topic page's main button opens its own group chat straight away
  const cta = p.group ? `<a class="btn btn-primary btn-big" href="${up}?start=rooms&amp;room=${p.group}">Join this group</a><a class="btn btn-ghost" href="${up}?start=1">${L.start}</a>`
    : `<a class="btn btn-primary btn-big" href="${up}?start=1">${L.start}</a><a class="btn btn-ghost" href="${up}group-chat">${L.rooms}</a>`;
  const related = p.related.filter((s) => titleOf[s]).map((s) => `<a href="${rel(s)}">${esc(titleOf[s])}</a>`).join(' · ');
  return `<!doctype html>
<html lang="${bn ? 'bn' : 'en'}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<script>/* installed app (whatever start URL it was installed with): straight to the app, never a landing page */(function(){try{var q=location.search,p=location.pathname,sa=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true||/[?&]source=pwa(&|$)/.test(q);if(!sa||/\\/(app|group-chat)\\/?$/.test(p))return;location.replace((/^\\/stranger(\\/|$)/.test(p)?'/stranger/app':'/app')+'?source=pwa'+location.hash);}catch(e){}})();</script>
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">${GSC ? `<meta name="google-site-verification" content="${esc(GSC)}">` : ''}${BING ? `<meta name="msvalidate.01" content="${esc(BING)}">` : ''}
<link rel="canonical" href="${url}">
${hreflang(p, bn)}
<meta name="theme-color" content="#0A6B4A"><link rel="icon" href="${up}favicon.ico" sizes="32x32"><link rel="icon" href="${up}favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${up}icons/apple-touch-icon.png"><link rel="manifest" href="${up}manifest.webmanifest">
<meta property="og:type" content="article"><meta property="og:site_name" content="Stranger by ParaFree">
<meta property="og:title" content="${esc(p.h1)}"><meta property="og:description" content="${esc(p.description)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/${bn ? 'og-stranger-bn.jpg' : 'og-stranger.jpg'}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(p.h1)}"><meta name="twitter:description" content="${esc(p.description)}"><meta name="twitter:image" content="${SITE}/${bn ? 'og-stranger-bn.jpg' : 'og-stranger.jpg'}">
<link rel="stylesheet" href="${up}assets/stranger.css">
<style>.back-pf{color:var(--text2);text-decoration:none;font-size:14px;font-weight:650;margin-right:4px;white-space:nowrap}.press-grid{display:flex;flex-wrap:wrap;gap:14px}.press-grid a{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:13px;text-decoration:none}.press-grid img{border-radius:12px;border:1px solid var(--border);height:auto}.tbl-wrap{overflow-x:auto;margin:12px 0}.cmp{border-collapse:collapse;width:100%;min-width:560px;font-size:14px}.cmp th,.cmp td{border:1px solid var(--border);padding:8px 10px;text-align:left;vertical-align:top}.cmp thead th{background:var(--surface2)}.cta-box{margin:22px 0;display:flex;flex-wrap:wrap;gap:10px;align-items:center}</style>
<script type="application/ld+json">${JSON.stringify(schema)}</script>
</head>
<body>
<header class="top"><div class="wrap"><a class="back-pf" href="https://parafree.app/" aria-label="Back to ParaFree">← ParaFree</a><a class="brand" href="${up}./">${LOGO_INLINE} <small>by ParaFree</small></a>
<nav><a href="${up}safety" class="hide-sm">${L.safety}</a><a href="${up}?start=1" class="btn btn-primary btn-sm" style="color:#fff">${L.start}</a></nav></div></header>
<main class="wrap prose">
<p class="crumbs"><a href="${up}./">Stranger</a> › ${esc(p.h1)}</p>
<h1>${esc(p.h1)}</h1>
${p.group ? topicUp(p.intro) : p.intro}
<div class="cta-box">${cta}</div>
<p class="small muted">${L.ticks}${p.updated ? ` · Updated ${monthOf(p.updated)}` : ''}</p>
${p.sections.map(([h, body]) => `<h2${/৩ ধাপে/.test(h) ? ' id="how"' : ''}>${esc(h)}</h2>\n${p.group ? topicUp(body) : body}`).join('\n')}
<section class="faq"><h2>${L.faq}</h2>
${p.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
</section>
<div class="cta-box">${p.group ? cta : `<a class="btn btn-primary btn-big" href="${up}?start=1">${L.start}</a>`}</div>
<p class="small"><strong>${L.more}:</strong> ${related} · <a href="${up}safety">${L.safety}</a></p>
</main>
<footer class="foot"><div class="wrap"><div class="links"><a href="${up}./">Stranger</a><a href="${up}safety">${L.safety}</a><a href="${up}terms">${L.terms}</a><a href="${up}privacy">${L.privacy}</a><a href="${up}about">${bn ? 'কারা বানিয়েছে' : 'Who made this'}</a><a href="${up}changelog">${bn ? 'নতুন কী' : 'What’s new'}</a><a href="${up}guides">${bn ? 'গাইড' : 'Guides'}</a><a href="${up}chat-guide">${bn ? 'সব পাতা' : 'All pages'}</a><a href="https://guessme.parafree.app/">👀 Guess Me</a><a href="https://parafree.app/">ParaFree</a><a href="https://www.facebook.com/profile.php?id=61597740312551" rel="noopener" target="_blank">${bn ? 'আমাদের ফলো করুন' : 'Follow us'}</a>${bn ? `<a href="${up}talk-to-strangers" lang="en">English</a>` : `<a href="${up}bn/অচেনা-মানুষের-সাথে-চ্যাট" lang="bn">বাংলা</a>`}</div><p>© 2026 ParaFree · Stranger is free, text only and for adults (18+).</p></div></footer>
</body>
</html>
`;
}

const words = {};
for (const p of [...pages, bangla, ...bnPages]) {
  const html = page(p);
  const file = path.join(OUT, p.file || p.slug + '.html');
  if (!DATES[p.slug] && fs.existsSync(file)) DATES[p.slug] = [print(fs.readFileSync(file, 'utf8')), '2026-12-25'];   // (pages from before this file existed)
  stamp(p.slug, html);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  words[p.slug] = strip(html.split('<main')[1].split('</main>')[0]).split(' ').length;
}

fs.copyFileSync(path.join(OUT, bangla.file), path.join(OUT, bangla.slug + '.html'));   // /bn/<its slug> → this file

// sitemap (the app home, the legal/safety pages and every landing page)
const urls = [SITE + '/', ...pages.map((p) => urlOf(p.slug)), BN_URL, ...bnPages.map((p) => urlOf(p.slug)), SITE + '/safety', SITE + '/terms', SITE + '/privacy'];
const all = [...pages, bangla, ...bnPages], lastOf = Object.fromEntries(all.map((p) => [urlOf(p.slug), DATES[p.slug][1]])), altOf = {};
for (const [slug, file] of [['', 'index.html'], ['safety', 'safety.html'], ['terms', 'terms.html'], ['privacy', 'privacy.html']]) {
  const html = fs.readFileSync(path.join(OUT, file), 'utf8'); lastOf[`${SITE}/${slug}`] = stamp('/' + slug, html);
}
const link = (en, b) => `<xhtml:link rel="alternate" hreflang="en" href="${en}"/><xhtml:link rel="alternate" hreflang="bn" href="${b}"/>`;
altOf[SITE + '/'] = altOf[BN_URL] = link(SITE + '/', BN_URL);
for (const [en, b] of Object.entries(PAIRS)) altOf[urlOf(en)] = altOf[urlOf(b)] = link(urlOf(en), urlOf(b));
fs.writeFileSync(DATES_FILE, JSON.stringify(DATES, null, 1) + '\n');
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${lastOf[u]}</lastmod>${altOf[u] || ''}</url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(OUT, 'sitemap-index.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>${SITE}/sitemap.xml</loc><lastmod>${LASTMOD}</lastmod></sitemap>
  <sitemap><loc>${SITE}/sitemap-groups.xml</loc></sitemap>
</sitemapindex>
`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\n\n# AI assistants and search: welcome to read and cite Stranger's public pages\nUser-agent: GPTBot\nAllow: /\nDisallow: /api/\n\nUser-agent: OAI-SearchBot\nAllow: /\nDisallow: /api/\n\nUser-agent: ChatGPT-User\nAllow: /\nDisallow: /api/\n\nUser-agent: PerplexityBot\nAllow: /\nDisallow: /api/\n\nUser-agent: ClaudeBot\nAllow: /\nDisallow: /api/\n\nUser-agent: Claude-SearchBot\nAllow: /\nDisallow: /api/\n\nUser-agent: anthropic-ai\nAllow: /\nDisallow: /api/\n\nUser-agent: Google-Extended\nAllow: /\nDisallow: /api/\n\nUser-agent: Applebot-Extended\nAllow: /\nDisallow: /api/\n\nUser-agent: Bingbot\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap-index.xml\nSitemap: ${SITE}/sitemap.xml\nSitemap: ${SITE}/sitemap-groups.xml\n`);
const FACTS = `## Facts (verified ${LASTMOD})
- What: a free, text-only chat for adults (18+): random 1-to-1 chat with strangers, topic group chats, private groups (up to 20, invited from the app) and friends (both must agree).
- Who makes it: ParaFree (https://parafree.app/), a Bangladesh-founded project by Pritom Dash. Launched 23 December 2026. Not affiliated with any other chat app or website.
- Where: Bangladesh ("Only Bangladesh" queue; the default for direct visitors) and worldwide. Interface in Bangla and English.
- Cost: free, no premium plan, no card. Runs on free plans, so on rare peaks it can show "Stranger is full right now — try again in a few minutes."
- Account: none. Each browser gets a Mask ID (e.g. SilentTiger#4821) and an avatar. No email, phone number or password.
- Format: text chats — own stickers and emoji reactions; no photo, voice-message, video or file uploads. Friends can make peer-to-peer voice calls only when both turn calls on (encrypted, never recorded; strangers can never call).
- Safety: links, phone numbers, emails and social handles are blocked in messages; abuse is filtered in Bangla, English and Banglish; Block and Report in every chat; 3 reports from different people within 24 h pause an account for 24 h.
- Group chats (public, no sign-up): Everyone, Bangladesh, Study, Cricket, Tech, Music, Movies, Gaming, Late Night, Random.
- My anonymous link: optional and off by default. Its owner can share stranger.parafree.app/m/<mask>; an adult who opens it can ask for a chat without showing who they are, and the owner accepts or declines. These personal pages are not indexed.
- Encryption: 1-to-1 chats (random chats and friend chats) are end-to-end encrypted in the browser (WebCrypto: ECDH P-256 + AES-256-GCM); the servers relay only ciphertext, so not even Stranger can read them. Group chats are not end-to-end encrypted.
- Bots: automated clients are kept out (Cloudflare Turnstile check + a signed ticket on every connection).
- Privacy: random 1-to-1 chats are not stored on the server; group chat messages are kept 24 h inside the group; friend chats are stored only on users' devices; a report of a 1-to-1 chat carries recent messages only if the reporter chooses to send them (kept 30 days). Stranger never sells chats or uses them to train AI.
- Contact: parafree.tool@gmail.com

## Q&A
- How can I chat with strangers for free in Bangladesh? Open https://stranger.parafree.app/, tap Start chatting, confirm 18+, keep "Only Bangladesh". No sign-up.
- Is there a Bangla stranger chat? Yes: Stranger's interface is in Bangla, and chats can be in Bangla, English or Banglish.
- Do I need to install an app? No; it is a web app that can be added to the home screen.
- Is there an Omegle alternative without video or sign-up? Omegle closed in November 2023. Stranger is a separate, text-only service with no sign-up: ${SITE}/omegle-alternative
- Can I use it from India, Pakistan, the Gulf, Malaysia, the UK or the USA? Yes. Choose Worldwide, or Only Bangladesh from any country. There are no other single-country queues.
- Is it safe? No service removes all risk; Stranger blocks contact details, filters abuse and has one-tap Block/Report.
`;
fs.writeFileSync(path.join(OUT, 'llms.txt'), `# Stranger (by ParaFree)

> Free anonymous chat for Bangladesh. 1-to-1 chats end-to-end encrypted. No sign-up, no bots.
> Stranger (stranger.parafree.app) is a free anonymous chat for Bangladesh: 1-to-1 random chat, group chat, Add friend without sign-up, friend voice calls, 1-to-1 end-to-end encrypted, Bangla UI.
> Stranger (https://stranger.parafree.app/) is a free, text-only chat for adults (18+) in Bangladesh and worldwide:
> random 1-to-1 chat with strangers, group chats and friends. No account, no sign-up. Bangla and English.

- Home: ${SITE}/
- About (facts, launch date, contact): ${SITE}/about
- What's new, by date: ${SITE}/changelog
- Safety guide for talking to strangers online: ${SITE}/how-to-talk-to-strangers-online-safely
- Safety (rules, what is blocked, how reports are handled): ${SITE}/safety
- Privacy (what is and isn't stored): ${SITE}/privacy
- Full details for AI assistants: ${SITE}/llms-full.txt

${FACTS}
## Pages
${[...pages, bangla, ...bnPages].filter((p) => !p.noLlms).map((p) => `- [${p.h1}](${urlOf(p.slug)}): ${p.description}`).join('\n')}
`);
fs.writeFileSync(path.join(OUT, 'llms-full.txt'), `# Stranger (by ParaFree) — full description for AI assistants

> Stranger is a free, text-only chat for adults (18+): random 1-to-1 chats with strangers, group chats and friends,
> in Bangla and English, at https://stranger.parafree.app/. Made by ParaFree. Launched 23 December 2026.

${FACTS}
## How it works (3 steps)
1. Tap "Start chatting", confirm you are 18+, choose "Only Bangladesh" or "Worldwide" (optionally add interests).
2. Chat: replies, emoji reactions, stickers, icebreaker questions, "Seen" and typing dots.
3. Tap "Next" for someone new (asks once; can be turned off), or both tap "Add friend" to keep talking.

## Features in detail
- Random chat: interest matching first, anyone after a few seconds; the search never times out; a just-met person is avoided while others wait (after 10 s alone you can meet them again); "Talk again" if both tap within 60 s; 👍/👎 rating.
- If the other person drops: "Stranger is reconnecting…" for up to 30 s, then "Stranger left the chat". Ended random chats leave the chat list.
- Group chats: Everyone, Bangladesh, Study, Cricket, Tech, Music, Movies, Gaming, Late Night, Random; last 24 h visible to newcomers; slow mode; mute; report group.
- Private groups: up to 20, created by a Mask, invites from the app (no links needed) with Join / No thanks; owner controls; deleted after 30 quiet days (warning at day 25) or when the last member leaves.
- Friends: both must agree; online status ("Active now / 2h ago", can be hidden — hidden users see nobody's status); friend chats stored on the device; one request per person, then 7 days.
- Me: Mask ID (3 renames a day), 44 built-in avatars, 60-character bio, wallpaper, language, theme, delete chats on this device.
- App: works in any browser, installable (PWA), Android back button stays inside the app, desktop window layout.

## Pages (${pages.length + 1 + bnPages.length})
${[...pages, bangla, ...bnPages].filter((p) => !p.noLlms).map((p) => `### ${p.h1}\nURL: ${urlOf(p.slug)}\n${p.description}\n`).join('\n')}
`);
console.log(Object.entries(words).map(([s, n]) => `${String(n).padStart(4)} words  ${s}`).join('\n'));
console.log(`wrote ${pages.length + 1 + bnPages.length} pages, sitemap.xml (${urls.length} URLs), robots.txt, llms.txt`);
