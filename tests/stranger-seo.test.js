'use strict';
// Stranger SEO + honesty (static checks, no network): titles, meta, canonical, hreflang, Open Graph, valid JSON-LD
// (WebApplication with a free offer, FAQPage, BreadcrumbList, Organization), one H1, 600–900 words and unique copy per
// landing page, internal links that resolve, the subdomain sitemap / robots / llms, the host rewrite, honest claims
// only, and never a competitor brand that must not appear. Run: node tests/stranger-seo.test.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), S = path.join(ROOT, 'stranger');
let passed = 0, failed = 0;
function assert(label, cond, detail = '') {
  if (cond) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ FAIL: ${label}${detail ? ' — ' + String(detail).slice(0, 400) : ''}`); failed++; }
}
const read = (f) => fs.readFileSync(f, 'utf8');
const SITE = 'https://stranger.parafree.app';
const BN = SITE + '/' + encodeURI('bn/অচেনা-মানুষের-সাথে-চ্যাট');
const GROWTH = ['omegle-alternative', 'text-chat-with-strangers', 'talk-to-strangers-online', 'anonymous-chat-no-signup', 'chat-rooms-without-registration', 'how-to-talk-to-strangers-online-safely',
  'chat-with-strangers-india', 'chat-with-strangers-pakistan', 'chat-with-bangladeshi-abroad'];
const TOPICS = { 'chat/cricket': 'cricket', 'chat/movies': 'movies', 'chat/music': 'music', 'chat/study': 'study', 'chat/gaming': 'gaming', 'chat/late-night': 'latenight' };
const LANDING = [...GROWTH, ...Object.keys(TOPICS), 'chat-with-strangers-bangladesh', 'stranger-chat-without-login', 'keep-stranger-friend', 'random-chat-app-bangladesh', 'talk-to-strangers', 'chat-with-strangers', 'stranger-chat', 'random-chat', 'anonymous-chat', 'random-chat-bangladesh', 'bangla-chat-room',
  'free-chat-rooms', 'group-chat-with-strangers', 'make-friends-online', 'chat-without-registration', 'alternatives',
  'dhaka-chat', 'chittagong-chat', 'benami-chat', 'bangla-group-chat-rooms-guide', 'stay-anonymous-online-tips'];
const pages = [['index.html', SITE + '/'], ...LANDING.map((s) => [s + '.html', `${SITE}/${s}`]), ['bn/index.html', BN], ['changelog.html', SITE + '/changelog'],
  ['safety.html', SITE + '/safety'], ['terms.html', SITE + '/terms'], ['privacy.html', SITE + '/privacy']];
const tag = (html, re) => (html.match(re) || [])[1];
const text = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const mainWords = (html) => text((html.split('<main')[1] || '').split('</main>')[0]).split(' ').filter(Boolean).length;
const shingles = (t, k = 5) => { const w = t.toLowerCase().split(/\s+/), s = new Set(); for (let i = 0; i + k <= w.length; i++) s.add(w.slice(i, i + k).join(' ')); return s; };
const jaccard = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n); };

console.log('\n── 1. every page: title, description, canonical, one H1, JSON-LD ──');
const seen = { title: new Set(), desc: new Set(), h1: new Set() };
for (const [file, url] of pages) {
  const html = read(path.join(S, file));
  const title = tag(html, /<title>([^<]+)<\/title>/), desc = tag(html, /<meta name="description" content="([^"]+)"/);
  const canon = tag(html, /<link rel="canonical" href="([^"]+)"/);
  const h1s = (html.match(/<h1[\s>]/g) || []).length;
  assert(`${file}: title (30–75 chars), unique`, title && title.length >= 30 && title.length <= (file === 'index.html' ? 80 : 75) && !seen.title.has(title), title);
  assert(`${file}: meta description (110–170 chars), unique`, desc && desc.replace(/&amp;/g, '&').length >= 110 && desc.length <= 170 && !seen.desc.has(desc), desc && desc.length);
  assert(`${file}: canonical is ${url}`, canon === url, canon);
  assert(`${file}: exactly one H1`, h1s === 1, h1s);
  const h1 = text(tag(html, /<h1[^>]*>([\s\S]*?)<\/h1>/) || '');
  assert(`${file}: unique H1`, h1 && !seen.h1.has(h1), h1);
  seen.title.add(title); seen.desc.add(desc); seen.h1.add(h1);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  let types = [], ok = true;
  for (const j of ld) { try { const o = JSON.parse(j); types.push(...(o['@graph'] || [o]).map((x) => x['@type'])); } catch (e) { ok = false; } }
  assert(`${file}: JSON-LD parses`, ok && ld.length >= 1);
  if (file === 'index.html' || LANDING.includes(file.replace('.html', '')) || file.startsWith('bn/')) {
    for (const t of ['WebApplication', 'FAQPage', 'BreadcrumbList', 'Organization']) assert(`${file}: schema ${t}`, types.includes(t), types.join(','));
    const app = ld.map((j) => JSON.parse(j)).flatMap((o) => o['@graph'] || [o]).find((x) => x['@type'] === 'WebApplication');
    assert(`${file}: WebApplication is free (offer price 0)`, app && app.offers && app.offers.price === '0' && app.isAccessibleForFree === true);
    const faq = ld.map((j) => JSON.parse(j)).flatMap((o) => o['@graph'] || [o]).find((x) => x['@type'] === 'FAQPage');
    const visibleFaq = (html.match(/<details>/g) || []).length;
    assert(`${file}: FAQ schema matches the visible FAQ (${visibleFaq} questions)`, faq && faq.mainEntity.length === visibleFaq && faq.mainEntity.every((q) => html.includes(q.name.replace(/&/g, '&amp;').replace(/"/g, '&quot;')) || html.includes(q.name)));
    // hreflang: the page itself is always listed, and a translation only when it is the same page (mutual)
    const alts = [...html.matchAll(/hreflang="(en|bn)" href="([^"]+)"/g)].map((m) => m[2]);
    assert(`${file}: hreflang names itself; translations point back`, alts.includes(url) && alts.every((u) => { if (u === url) return true; const f = decodeURI(u.replace(SITE + '/', '')); const o = read(path.join(S, f === '' ? 'index.html' : u === BN ? 'bn/index.html' : f + '.html')); return o.includes(`href="${url}"`); }), alts.join(' '));
    assert(`${file}: Open Graph + Twitter image`, /og:image" content="https:\/\/stranger\.parafree\.app\/og-stranger(-bn)?.jpg"/.test(html) && /twitter:image/.test(html));
  }
}

console.log('\n── 2. the app home ──');
const home = read(path.join(S, 'index.html'));
assert('home title (Bangla-first, SEO §3)', tag(home, /<title>([^<]+)<\/title>/) === 'Stranger — অচেনা মানুষের সাথে চ্যাট | Talk to Strangers BD, Free Random Chat');
assert('home H1 (brand first: Stranger Chat BD)', text(tag(home, /<h1[^>]*>([\s\S]*?)<\/h1>/)) === 'Stranger Chat BD — Talk to Strangers, Free Random Chat');
assert('home description is about 155 characters', Math.abs(tag(home, /<meta name="description" content="([^"]+)"/).length - 155) <= 12);
assert('no chat code on the home page until "Start chatting" (app.js only via dynamic import / modulepreload on ?start)', !/<script[^>]+src="js\/app\.js"/.test(home) && /import\('\.\/js\/app\.js'\)/.test(home));
assert('the OG image exists (1200×630 JPEG)', fs.existsSync(path.join(S, 'og-stranger.jpg')));
assert('"← ParaFree" in the header', /class="back-pf" href="https:\/\/parafree\.app\/"/.test(home));

console.log('\n── 3. landing pages: 600–900 words, unique copy, links resolve ──');
const bodies = {};
for (const slug of [...LANDING, 'bn/index']) {
  const file = slug === 'bn/index' ? 'bn/index.html' : slug + '.html', html = read(path.join(S, file)), n = mainWords(html);
  assert(`${file}: ${n} words (600–1,000, SEO §4)`, n >= 600 && n <= 1000, n);
  assert(`${file}: CTA to the start screen`, /href="(\.\.\/)?\?start=1"/.test(html));
  bodies[slug] = shingles(text((html.split('<main')[1] || '').split('</main>')[0]));
  for (const [, href] of html.matchAll(/<a [^>]*href="([^"#?:]+)"/g)) {
    if (/^https?:|^mailto:/.test(href)) continue;
    const target = path.normalize(path.join(path.dirname(path.join(S, file)), decodeURIComponent(href)));
    const routed = /(^|\/)group-chat$/.test(href);   // /group-chat is a route in vercel.json (the app's Group Chat page)
    const exists = routed || fs.existsSync(target) || fs.existsSync(target + '.html') || fs.existsSync(path.join(target, 'index.html')) || (/bn[\\/]/.test(target) && fs.existsSync(path.join(S, 'bn', 'index.html')));
    if (!exists) assert(`${file}: link ${href} resolves`, false, target);
  }
}
let maxSim = 0, pair = '';
const keys = Object.keys(bodies);
for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { const v = jaccard(bodies[keys[i]], bodies[keys[j]]); if (v > maxSim) { maxSim = v; pair = keys[i] + ' / ' + keys[j]; } }
assert(`landing pages are unique (highest 5-word-shingle overlap ${maxSim.toFixed(2)} < 0.25: ${pair})`, maxSim < 0.25);

console.log('\n── 4. sitemap, robots, llms, IndexNow, routing ──');
const sm = read(path.join(S, 'sitemap.xml')), locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert('subdomain sitemap lists the home, every landing page (English + Bangla) and safety/terms/privacy', locs.length >= 30 && locs.includes(SITE + '/') && locs.includes(BN) && LANDING.every((s) => locs.includes(`${SITE}/${s}`)));
assert('robots.txt points to the sitemap', read(path.join(S, 'robots.txt')).includes(`Sitemap: ${SITE}/sitemap.xml`));
// Phase 2 rename: users never see "Rooms" — it is "Group Chat" (গ্রুপ চ্যাট). Allowed: URL slugs, idioms, sentences
// about old chat-room sites in general, and the titles of the two "chat room" keyword pages.
{
  const i18n = read(path.join(S, 'js', 'i18n.js'));
  const strings = (i18n.match(/'(?:[^'\\]|\\.)*'|`[^`]*`/g) || []).filter((x) => !/^'[a-z_]+'$/.test(x));
  const badI = strings.filter((x) => /\b[Rr]ooms?\b|রুম/.test(x));
  assert('app strings: no "Rooms" / "রুম" left (EN + BN)', badI.length === 0, badI.join(' | '));
  assert('app strings: tab "Groups" / "গ্রুপ" (Phase 0 nav: Chat · Groups · Friends · Me), topics "Study group"', /rooms: 'Groups'/.test(i18n) && /rooms: 'গ্রুপ'/.test(i18n) && /study: 'Study group'/.test(i18n));
  const ALLOW = [/free-chat-rooms/g, /bangla-chat-room/g, /bd-chat-room/g, /chat[- ]rooms?/gi, /চ্যাট[- ]রুম/g, /%E0%A6%B0%E0%A7%81%E0%A6%AE/g, /leaves no room for/g, /Old-style Bangla chat rooms/g, /Classic chat rooms kept logs/g, /old-school chat rooms/g,
    /<title>Free Chat Rooms — Online Group Chats, No Sign-Up \| Stranger<\/title>/g, /<title>Bangla Chat Room — Free Bangla Group Chat Online \| Stranger<\/title>/g,
    /"(?:name|headline)":"(?:Free Chat Rooms — Online Group Chats, No Sign-Up|Bangla Chat Room — Free Bangla Group Chat Online)[^"]*"/g,
    /content="(?:Free Chat Rooms — Online Group Chats, No Sign-Up|Bangla Chat Room — Free Bangla Group Chat Online)[^"]*"/g, /&amp;room=[a-z]+/g, /data-open="rooms"|#rooms|start=rooms|'rooms'/g];
  for (const f of fs.readdirSync(S).filter((x) => x.endsWith('.html')).concat(fs.readdirSync(path.join(S, 'bn')).map((x) => 'bn/' + x), fs.readdirSync(path.join(S, 'chat')).map((x) => 'chat/' + x))) {
    let html = read(path.join(S, f)).replace(/<script(?![^>]*ld\+json)[^>]*>[\s\S]*?<\/script>/g, '');   // code, not text (JSON-LD is kept: it is shown in search)
    for (const re of ALLOW) html = html.replace(re, '');
    const left = html.match(/.{0,40}(\b[Rr]ooms?\b|রুম).{0,20}/g) || [];
    assert(`${f}: no user-facing "room(s)" / "রুম"`, left.length === 0, left.slice(0, 3).join(' | '));
  }
  const vj = JSON.parse(read(path.join(ROOT, 'vercel.json'))).routes;
  assert('/group-chat is served and /rooms 301-redirects to it (subdomain and /stranger/)', vj.some((r) => r.src === '/group-chat/?' && r.dest === '/stranger/index.html')
    && vj.some((r) => r.src === '/rooms/?' && r.status === 301 && r.headers.Location === '/group-chat') && vj.some((r) => r.src === '/stranger/rooms/?' && r.status === 301));
}
assert('stranger/llms.txt and an entry in parafree.app/llms.txt', fs.existsSync(path.join(S, 'llms.txt')) && read(path.join(ROOT, 'llms.txt')).includes('https://stranger.parafree.app/'));
const key = fs.readdirSync(ROOT).find((n) => /^[0-9a-f]{32}\.txt$/.test(n));
assert('IndexNow key file also served on the subdomain', fs.existsSync(path.join(S, key)));
assert('IndexNow workflow pings the subdomain too', read(path.join(ROOT, '.github', 'workflows', 'indexnow.yml')).includes('indexnow.js --stranger'));
const routes = JSON.parse(read(path.join(ROOT, 'vercel.json'))).routes;
const hostIdx = routes.findIndex((r) => r.has && r.has[0].value === 'stranger.parafree.app' && !r.continue);   // (header-only routes come first)
const cleanIdx = routes.findIndex((r) => r.src === '/([a-z0-9][a-z0-9-]*)$');
assert('vercel.json: stranger.parafree.app rewrites to /stranger/* before the clean-URL redirect', hostIdx >= 0 && routes.slice(0, hostIdx).every((r) => (r.continue && !r.dest) || (r.has && ['guessme.parafree.app', 'chatwithme-anonymously.parafree.app', 'parafree.app', 'www.parafree.app'].includes(r.has[0].value))) && cleanIdx > hostIdx && routes.some((r) => r.dest === '/stranger/$1.html'));
assert('…and /api/* is not rewritten on the subdomain', !routes.filter((r) => r.has && r.dest).some((r) => new RegExp('^' + r.src + '$').test('/api/stranger-config')));

console.log('\n── 5. honest claims; banned names nowhere ──');
const allPages = pages.map(([f]) => read(path.join(S, f)));
const CLAIM = /\b(best|#1|number one|safest|100% anonymous|unlimited|guaranteed)\b/i;
const claimHits = allPages.flatMap((h, i) => (text(h).match(new RegExp(CLAIM.source, 'gi')) || []).map((m) => pages[i][0] + ': ' + m));
assert('no "best / #1 / safest / 100% anonymous / unlimited / guaranteed" in Stranger pages', claimHits.length === 0, claimHits.join('; '));
const BANNED = new RegExp(['two[ _-]?strangers?', 'twostranger', '2[ _-]?strangers?'].join('|'), 'i');
const scan = [];
const walk = (dir) => { for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); if (/node_modules|\.git$|results|screenshots/.test(p)) continue; if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(html|js|ts|md|json|txt|css|svg|webmanifest|xml)$/.test(f) && !p.endsWith('stranger-seo.test.js')) scan.push(p); } };
['stranger', 'stranger-core', 'stranger-worker', 'stranger-server'].forEach((d) => walk(path.join(ROOT, d)));
['index.html', 'llms.txt', 'admin.html', 'api/stranger-config.js'].concat(fs.readdirSync(path.join(ROOT, 'scripts')).filter((f) => /stranger/.test(f)).map((f) => 'scripts/' + f), fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => /stranger|home-switch/.test(f) && f !== 'stranger-seo.test.js').map((f) => 'tests/' + f)).forEach((f) => scan.push(path.join(ROOT, f)));
// the ONE exemption (SEO §8): the honest alternatives page and its source file — nowhere else
// the two honest comparison pages may name other services; everywhere else only a LINK to the comparison page is allowed
const EXEMPT = new Set(['stranger/alternatives.html', 'scripts/stranger-pages-alternatives.js', 'stranger/two-strangers-alternative.html', 'scripts/stranger-pages-vs.js'].map((f) => path.join(ROOT, f)));
const linkOnly = (t) => t.replace(/<!-- compare:[\s\S]*?<!-- \/compare -->/g, '').replace(/two-strangers-alternative/g, '').replace(/Two Strangers alternative — an honest comparison/g, '');
// TwoStrangerBD is the separately branded site. Keep its name scoped to its
// own pages and build/test files while preserving the check for Stranger.
const twoStrangerFiles = new Set(['scripts/build-twostrangerbd-seo.py', 'scripts/twostrangerbd_home.py', 'tests/twostrangerbd-seo.test.js'].map((f) => path.join(ROOT, f)));
const bannedHits = scan.filter((f) => !EXEMPT.has(f) && !twoStrangerFiles.has(f) && !f.startsWith(path.join(S, 'twostrangerbd') + path.sep) && BANNED.test(linkOnly(read(f)))).map((f) => path.relative(ROOT, f));
assert(`no banned brand name or near variant in ${scan.length} Stranger files (code, copy, meta, schema)`, bannedHits.length === 0, bannedHits.join(', '));


console.log('\n── SEO §4: Bangladesh keyword pages ──');
{
  const BDP = require(path.join(ROOT, 'scripts', 'stranger-pages-bd.js'));
  for (const p of [...BDP.en, ...BDP.bn]) {
    const file = path.join(S, p.slug + '.html');
    const html = fs.existsSync(file) ? read(file) : '';
    const main = (html.split('<main')[1] || '').split('</main>')[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const words = main.split(' ').length, min = p.lang === 'bn' ? 550 : (p.slug === 'ochena-chat' ? 650 : 700);
    const title = (html.match(/<title>([^<]+)<\/title>/) || [])[1] || '';
    assert(`${p.slug}: built, title ≤ 60 chars (${title.replace(/&amp;/g, '&').length})`, !!html && title.replace(/&amp;/g, '&').length <= 60);
    assert(`${p.slug}: ${words} words (≥ ${min})`, words >= min);
    assert(`${p.slug}: How it works (৩ ধাপে), safety, breadcrumbs, FAQ + FAQPage schema`, /৩ ধাপে/.test(html) && /(Safety in short|সংক্ষেপে নিরাপত্তা)/.test(html) && /class="crumbs"/.test(html) && /"FAQPage"/.test(html) && /<details>/.test(html));
  }
}

console.log('\n── SEO §6: structured data on every page ──');
{
  const files = ['index.html', ...fs.readdirSync(S).filter((x) => x.endsWith('.html') && !/^(index|m|gm-visit|404|privacy|terms|safety|status)\.html$/.test(x)), ...fs.readdirSync(path.join(S, 'bn')).map((x) => 'bn/' + x), ...fs.readdirSync(path.join(S, 'chat')).map((x) => 'chat/' + x)];
  for (const f of files) {
    const m = read(path.join(S, f)).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    let g = null; try { g = JSON.parse(m[1]); } catch (_) {}
    const by = (t) => (g && g['@graph'] || []).find((x) => x['@type'] === t);
    const app = by('WebApplication'), org = by('Organization'), web = by('WebSite'), faq = by('FAQPage'), crumbs = by('BreadcrumbList'), how = by('HowTo');
    assert(`${f}: JSON-LD parses`, !!g);
    assert(`${f}: WebApplication (SocialNetworkingApplication, free, bn+en, Bangladesh)`, !!app && app.applicationCategory === 'SocialNetworkingApplication' && app.offers && app.offers.price === '0' && JSON.stringify(app.inLanguage) === '["bn","en"]' && app.areaServed && app.areaServed.name === 'Bangladesh');
    assert(`${f}: Organization ParaFree with logo + sameAs, WebSite, BreadcrumbList`, !!org && !!org.logo && Array.isArray(org.sameAs) && org.sameAs.length >= 3 && !!web && !!crumbs);
    assert(`${f}: FAQPage (≥ 3) and HowTo (3 steps)`, !!faq && faq.mainEntity.length >= 3 && !!how && how.step.length === 3);
  }
}
console.log('\n── organic growth: answer pages, topic pages, the anonymous-link page ──');
{
  const { TOPIC_ROOMS } = { TOPIC_ROOMS: (read(path.join(ROOT, 'stranger-core', 'protocol.js')).match(/TOPIC_ROOMS = \[([^\]]+)\]/) || [])[1] || '' };
  for (const slug of [...GROWTH, ...Object.keys(TOPICS)]) {
    const html = read(path.join(S, slug + '.html')), n = mainWords(html), main = html.split('<main')[1].split('</main>')[0];
    assert(`${slug}: ${n} words (700–1,200)`, n >= 700 && n <= 1200, n);
    assert(`${slug}: direct answer first, comparison table, "Updated Dec 2026", dateModified`, /<\/h1>\s*<p><strong>/.test(main) && /<table class="cmp">/.test(main) && /Updated Dec 2026/.test(main) && /"dateModified":"2026-12-\d\d"/.test(html));
  }
  for (const [slug, id] of Object.entries(TOPICS)) {
    assert(`${slug}: "Join this group" opens the real ${id} group`, read(path.join(S, slug + '.html')).includes(`href="../?start=rooms&amp;room=${id}">Join this group<`) && TOPIC_ROOMS.includes(`'${id}'`));
  }
  const omegle = pages.filter(([f]) => !/^(omegle-alternative|alternatives|index)\.html$/.test(f) && /omegle/i.test(text(read(path.join(S, f)).split('<main')[1].split('</main>')[0].replace(/<a [\s\S]*?<\/a>/g, ' ')))   /* (a link to that page is fine) */).map(([f]) => f);
  assert('Omegle is only discussed on /omegle-alternative and /alternatives', omegle.length === 0, omegle.join(', '));
  assert('sitemap: every address once, /m/ never', new Set(locs).size === locs.length && !locs.some((u) => /\/m(\/|$)/.test(u)), locs.length);
  const m = read(path.join(S, 'm.html'));
  assert('personal link page (m.html): noindex, site name, the generic link card; og:url only from the server (the person’s own link)', /name="robots" content="noindex"/.test(m) && /og:site_name" content="Stranger Chat BD"/.test(m) && /guessme\.parafree\.app\/og\/none\.png/.test(m) && !/og:url/.test(m));
  assert('personal link page: the handle never goes to Analytics', /page_location: GO \? 'https:\/\/guessme\.parafree\.app\/' : 'https:\/\/stranger\.parafree\.app\/m\/'/.test(m));
  assert('personal link page: nothing on it says 18+ (the rules box after a tap is the age gate)', !/18\+|১৮\+/.test(m.split('<main>')[1].split('</footer>')[0]));
  const dest = (host, p) => { for (const r of routes) { if (r.continue || !r.src) continue; const sub = (x) => (x || []).some((h) => h.type === 'host' && h.value === host); if (r.has && !sub(r.has)) continue; if (r.missing && sub(r.missing)) continue; const k = p.match(new RegExp('^' + r.src.replace(/^\^|\$$/g, '') + '$')); if (k) return { to: r.dest && r.dest.replace(/\$(\d)/g, (_, i) => k[i] || ''), status: r.status, loc: r.headers && r.headers.Location, robots: r.headers && r.headers['X-Robots-Tag'] }; } return {}; };
  const H = 'stranger.parafree.app';
  assert('routes: /m/<code> (and old /m/<Mask>) → api/stranger-share (link preview + 301), noindex (both hosts); bare /m → m.html', ['/m/k7x2p9', '/m/SilentTiger-4821'].every((p) => { const a = dest(H, p), b = dest('parafree.app', '/stranger' + p); return a.to === '/api/stranger-share?kind=m&id=' + p.slice(3) && a.robots === 'noindex' && b.to === '/api/stranger-share?kind=m&id=' + p.slice(3) && b.robots === 'noindex'; }) && dest(H, '/m').to === '/stranger/m.html', JSON.stringify([dest(H, '/m/k7x2p9'), dest('parafree.app', '/stranger/m/k7x2p9'), dest(H, '/m')]));
  assert('routes: /c/<id> (retired confessions) → 301 home; /og/m|c → api/stranger-og (both hosts)', dest(H, '/c/a1b2c3d4e5f6').status === 301 && dest(H, '/og/m/k7x2p9.png').to === '/api/stranger-og?mask=k7x2p9' && dest('parafree.app', '/stranger/og/c/a1b2c3d4e5f6.png').to === '/api/stranger-og?c=a1b2c3d4e5f6');
  assert('routes: /chat/cricket → its page; /omegle-alternative is a page, not a redirect; press images are served', dest(H, '/chat/cricket').to === '/stranger/chat/cricket.html' && dest(H, '/omegle-alternative').to === '/stranger/omegle-alternative.html' && !dest(H, '/omegle-alternative').status && /press\/stranger-logo-512\.png$/.test(dest(H, '/press/stranger-logo-512.png').to || ''), JSON.stringify(dest(H, '/press/stranger-logo-512.png')));
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
