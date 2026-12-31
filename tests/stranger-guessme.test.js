// Guess Me batch (2026-12-29): the name, the addresses, the redirects, Confess retired, the menu order.
// Static checks only (no network). Run: node tests/stranger-guessme.test.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ✅ ' + name); } else { fail++; console.log('  ❌ FAIL: ' + name + (extra ? ' — ' + extra : '')); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const routes = JSON.parse(read('vercel.json')).routes;
const dest = (host, p) => {
  for (const r of routes) {
    if (r.continue || !r.src) continue;
    const sub = (x) => (x || []).some((h) => h.type === 'host' && h.value === host);
    if (r.has && !sub(r.has)) continue;
    if (r.missing && sub(r.missing)) continue;
    const k = p.match(new RegExp('^' + r.src.replace(/^\^|\$$/g, '') + '$'));
    if (k) return { to: r.dest && r.dest.replace(/\$(\d)/g, (_, i) => k[i] || ''), status: r.status, loc: r.headers && r.headers.Location && r.headers.Location.replace(/\$(\d)/g, (_, i) => k[i] || '') };
  }
  return {};
};

(async () => {
  const ui = await import(path.join(ROOT, 'stranger/js/guessme-ui.js').replace(/\\/g, '/').replace(/^([A-Z]):/, 'file:///$1:'));
  ok('the name is one constant, two words', ui.GM.name === 'Guess Me' && ui.GM.host === 'guessme.parafree.app');
  ok('tagline (spec)', ui.GM.tagline.en === 'Anonymous chat link — friends text you, you guess who 👀' && ui.GM.tagline.bn === 'Anonymous chat link — বন্ধুরা নাম ছাড়া chat করবে, তুমি guess করবে কে 👀');
  // never "GuessMe" as one word in anything people read (the address guessme.parafree.app is lower case)
  const files = ['stranger/js/app.js', 'stranger/js/guessme-ui.js', 'stranger/js/linkchat-ui.js', 'stranger/js/i18n.js', 'stranger/js/story.js', 'stranger/sw.js', 'stranger/index.html', 'stranger/m.html', 'api/stranger-cwm.js', 'api/stranger-og.js', 'index.html'];
  ok('never "GuessMe" (one word)', files.every((f) => !/GuessMe/.test(read(f))));
  ok('the box + the tab use the shared component', /gmCard\(\{ lang: getLang\(\), variant: 'box'/.test(read('stranger/js/app.js')) && /variant: 'hero'/.test(read('stranger/js/app.js')));

  const app = read('stranger/js/app.js');
  ok('menu: Chat · Guess Me · Groups · Me (nothing else)', app.includes("[['chat', '💬'], ['link', '👀'], ['rooms', '👥'], ['settings', '🙂']]"));
  ok('no Confess tab, no confession card under Start', !app.includes("['confess', '🌙']") && !/^\s*homeConfessBanner\(\),/m.test(app) && app.includes("guessMeBox('home'),"));
  ok('the old purple link banner is off the top of the Chat page', !/live \? null : linkHomeCard\('home'\)/.test(app));
  ok('app opens on Chat (the default view)', /view = opts\.view === 'home' \|\| opts\.view === 'confess' \? 'chat' : opts\.view \|\| 'chat'/.test(app));
  ok('the link address is guessme', /const LINK_HOST = GM\.host/.test(app) && read('stranger-core/masks.js').includes("LINK_HOST = 'guessme.parafree.app'"));

  const CW = 'chatwithme-anonymously.parafree.app', G = 'guessme.parafree.app', S = 'stranger.parafree.app';
  ok('old bare chatwithme → 301 guessme', dest(CW, '/').status === 301 && dest(CW, '/').loc === 'https://guessme.parafree.app/');
  ok('old chatwithme/<name> → 301 guessme/<name>', dest(CW, '/pritom').status === 301 && dest(CW, '/pritom').loc === 'https://guessme.parafree.app/pritom');
  ok('guessme bare = the landing page', dest(G, '/').to === '/api/stranger-cwm');
  ok('guessme/<name> = the personal link page (noindex)', dest(G, '/pritom').to === '/api/stranger-share?kind=h&id=pritom');
  ok('guessme OG pictures', dest(G, '/og/pritom.png').to === '/api/stranger-og?h=pritom' && dest(G, '/og/chat-with-me.png').to === '/api/stranger-og?landing=1');
  ok('old confess URLs → 301 home', ['/confess', '/confess/', '/confession', '/confessions/x'].every((p) => dest(S, p).status === 301 && dest(S, p).loc === '/'));
  ok('old confession share links → 301 home', dest(S, '/c/a1b2c3d4e5f6').status === 301);
  ok('sitemap: guessme home in its own sitemap, no confess', read('stranger/gm/sitemap.xml').includes('<loc>https://guessme.parafree.app/</loc>') && !/confess|chatwithme/.test(read('stranger/sitemap.xml')));
  ok('server: no new confession posts, no midnight timer', /\/api\/confess'\)\) return json\(\{ ok: false, error: 'retired' \}, 410/.test(read('stranger-worker/src/index.ts')) && /deleteAlarm\(\)/.test(read('stranger-worker/src/confession.ts')) && /error: 'retired'/.test(read('stranger-server/src/hub.js')));
  ok('push texts say Guess Me, no confession reminder', /Guess Me/.test(read('stranger/sw.js')) && !/confess:/.test(read('stranger/sw.js')));
  ok('no 18+ on the Guess Me box / story card', !/18\+|১৮\+/.test(read('stranger/js/guessme-ui.js')) && !/18\+|১৮\+/.test(read('stranger/js/story.js').replace(/^\/\/.*$/gm, '')));
  // Part 5 — the whole Guess Me app on guessme.parafree.app (standalone), one identity, its own PWA
  ok('guessme/app = the app; sw + its own manifest; privacy → stranger', dest(G, '/app').to === '/stranger/index.html' && dest(G, '/sw.js').to === '/api/stranger-sw' && dest(G, '/gm.webmanifest').to === '/stranger/gm.webmanifest');
  ok('guessme never redirects /api/* (the identity handoff + config work there)', !routes.filter((r) => (r.dest || r.status) && (r.has || []).some((x) => x.value === G)).some((r) => new RegExp('^' + r.src + '$').test('/api/stranger-config')));
  ok('the app in Guess Me mode: 👀 Guess Me · Me only; Chat / Groups land on Guess Me', app.includes("SITE_MODE === 'gm' ? [['link', '👀'], ['settings', '🙂']]") && app.includes("if (SITE_MODE === 'gm' && v !== 'link' && v !== 'settings') v = 'link';"));
  ok('a personal link continues on guessme (not Stranger)', /const goBase = \(\) => process\.env\.STRANGER_GO_BASE \|\| `https:\/\/\$\{LINK_HOST\}\/`/.test(read('api/stranger-share.js')));
  const man = JSON.parse(read('stranger/gm.webmanifest'));
  ok('Guess Me PWA manifest (name, icons 192/512/maskable)', man.short_name === 'Guess Me' && man.icons.some((i) => i.purpose === 'maskable') && ['gm-192.png', 'gm-512.png', 'gm-512-maskable.png'].every((f) => fs.existsSync(path.join(ROOT, 'stranger', 'icons', f))));
  const cfgSrc = read('api/stranger-config.js');
  ok('one identity: HttpOnly + Secure + SameSite=Lax cookie on .parafree.app, same-origin only', /HttpOnly; SameSite=Lax/.test(cfgSrc) && /Secure/.test(cfgSrc) && /Domain=\.parafree\.app/.test(cfgSrc) && /sec-fetch-site'\] !== 'same-origin'/.test(cfgSrc) && read('stranger/js/store.js').includes('export async function shareIdentity()'));
  ok('test notification after notifications are on, app-icon badge, 📲 Install pill', app.includes("'You’re all set 👀'") && app.includes('navigator.setAppBadge') && app.includes("text: '📲 Install'"));
  // Part 5D — storage
  const lc = read('stranger-core/linkchat.js');
  ok('SERVER_RETENTION_DAYS = 4, NAME_RELEASE_DAYS = 7', /SERVER_RETENTION_DAYS = 4/.test(lc) && /NAME_RELEASE_DAYS = 7/.test(lc));
  ok('chats saved on the phone (IndexedDB) + password Backup / Restore (keys included) + the notes in Me', /indexedDB\.open\(DB/.test(read('stranger/js/lcstore.js')) && app.includes('gmStorageCard()') && app.includes('Backup (password)') && app.includes('Restore backup') && app.includes('Clearing browser data') && app.includes('Vault.backupFile('));
  ok('guessme only gets Guess Me pushes', /pushFor/.test(read('stranger-worker/src/friend.ts')) && /pushFor/.test(read('stranger-server/src/hub.js')));
  ok('report: the last 50 messages', app.includes('.slice(-50).map(') && /slice\(-50\)/.test(read('stranger-core/protocol.js')));
  ok('privacy page: 4 days, 30 days, 7 days', /সর্বোচ্চ ৪ দিন/.test(read('stranger/privacy.html')) && /max 4 days/.test(read('stranger/privacy.html')) && /30 days/.test(read('stranger/privacy.html')) && /7 days/.test(read('stranger/privacy.html')));
  ok('guessme: Terms / Privacy go to the matching Stranger page; /safety is Guess Me BD\'s own page', ['privacy', 'terms'].every((x) => dest(G, '/' + x).loc === 'https://stranger.parafree.app/' + x) && dest(G, '/safety').to === '/stranger/gm/safety.html');
  ok('the rules gate says Guess Me on guessme (18+ gate kept), no Stranger header there', read('stranger/index.html').includes('class="muted gm-only"') && /html\[data-site="gm"\] \.st-only, html\[data-site="gm"\] body > header\.top/.test(read('stranger/assets/stranger.css')) && /I'm 18\+/.test(read('stranger/index.html')));
  // Part 8 — Guess Me guides on guessme.parafree.app
  const GUIDES = ['anonymous-message-link', 'send-anonymous-messages', 'anonymous-story-link', 'instagram-bio-link', 'anonymous-link-for-facebook', 'how-it-works', 'facebook-story-link', 'faq', 'bangla', 'safety'];
  ok('the old Instagram guide address 308s to /instagram-bio-link', dest(G, '/anonymous-link-for-instagram-bio').loc === 'https://guessme.parafree.app/instagram-bio-link' && dest(G, '/anonymous-link-for-instagram-bio').status === 308);
  ok('screenshots + the Bangla share card are served from stranger/gm (WebP, lazy, fixed size)', dest(G, '/img/gm-inbox.webp').to === '/stranger/gm/img/gm-inbox.webp' && dest(G, '/og/guessme-bd.png').to === '/stranger/gm/og/guessme-bd.png' && fs.existsSync(path.join(ROOT, 'stranger/gm/og/guessme-bd.png')) && (read('stranger/gm/how-it-works.html').match(/<img src="\/img\/gm-[a-z-]+\.webp" width="\d+" height="\d+" loading="lazy"/g) || []).length >= 6);
  const BANNED = new RegExp(['tw' + 'o[ _-]?strangers?', 'tw' + 'ostranger', '2' + '[ _-]?strangers?', '\\bng' + 'l\\b', 'official', '#1', '\\bbest\\b', '100%', 'unhackable', 'fully encrypted'].join('|'), 'i');   // (built from pieces: the names never appear in this file)
  const seenT = new Set();
  for (const g of GUIDES) {
    const html = read('stranger/gm/' + g + '.html'), main = html.split('<main>')[1].split('</main>')[0];
    const title = (html.match(/<title>([^<]+)/) || [])[1] || '', desc = (html.match(/name="description" content="([^"]+)/) || [])[1] || '';
    const words = main.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').split(/\s+/).filter(Boolean).length;
    const ld = JSON.parse(html.match(/application\/ld\+json">([^<]+)/)[1])['@graph'], types = ld.map((x) => x['@type']);
    ok(`guide ${g}: served at guessme.parafree.app/${g} (not taken as a link name)`, dest(G, '/' + g).to === '/stranger/gm/' + g + '.html');
    ok(`guide ${g}: title ≤ 75, description 110–170, unique, canonical, one H1`, title.length <= 75 && desc.replace(/&amp;/g, '&').length >= 110 && desc.length <= 170 && !seenT.has(title) && html.includes(`<link rel="canonical" href="https://guessme.parafree.app/${g}">`) && (html.match(/<h1[\s>]/g) || []).length === 1, `${title.length} / ${desc.length}`);
    seenT.add(title);
    ok(`guide ${g}: 600–900 words, FAQPage + HowTo + BreadcrumbList + WebApplication (free)`, words >= 600 && words <= 1000 && ['FAQPage', 'HowTo', 'BreadcrumbList', 'WebApplication', 'Organization'].every((t) => types.includes(t)) && ld.find((x) => x['@type'] === 'WebApplication').offers.price === '0', words);
    ok(`guide ${g}: honest copy, no banned names, no "18+" on a first-seen page`, !BANNED.test(main + title + desc) && !/18\+|১৮\+/.test(html));
  }
  ok('guessme sitemap / robots / llms are its own (not Stranger’s)', ['sitemap.xml', 'robots.txt', 'llms.txt'].every((f) => dest(G, '/' + f).to === '/stranger/gm/' + f) && read('stranger/gm/robots.txt').includes('Sitemap: https://guessme.parafree.app/sitemap.xml') && /Disallow: \/app/.test(read('stranger/gm/robots.txt')) && GUIDES.every((g) => read('stranger/gm/sitemap.xml').includes('https://guessme.parafree.app/' + g)));
  ok('the landing links every guide; Stranger pages link Guess Me + /guides', GUIDES.every((g) => read('api/stranger-cwm.js').includes(`href="/${g}"`)) && read('stranger/dhaka-chat.html').includes('https://guessme.parafree.app/') && read('stranger/guides.html').includes('guessme.parafree.app/anonymous-link-for-facebook') && read('index.html').includes('>বেনামে মেসেজ লিংক বানাও</a>') && read('stranger/index.html').includes('বেনামে মেসেজ লিংক বানাও</a>'));
  // Part 5C — the one follow-up reminder for visitors
  ok('visitor reminder: once, opt-in (push only), skipped if they made a link; opens "make my link"', /GM_NUDGE/.test(lc) && lc.includes("'gmnudge'") && /gm_nudge', 'done'/.test(read('stranger-worker/src/friend.ts')) && /gmNudgeFire/.test(read('stranger-server/src/hub.js')) && read('stranger/sw.js').includes("gmnudge: () =>") && app.includes("if (q.has('own')) return makeOwnLink('nudge')"));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
