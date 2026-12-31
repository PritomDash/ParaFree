// Saved anonymous-link chats + the chatwithme-anonymously landing page: the anonymous names are the same in the app and
// on the server (pushes), message checks, the landing page (one BRAND constant, indexable, FAQ, panda OG, the own-link
// button), the bare domain is no longer a redirect, the sitemap has it, personal /<name> pages stay noindex. No network.
const path = require('path'), fs = require('fs');
const { pathToFileURL } = require('url');
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ✅ ' + name); } else { fail++; console.log('  ❌ FAIL: ' + name + (extra ? ' — ' + JSON.stringify(extra) : '')); } };
const ROOT = path.join(__dirname, '..');
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
(async () => {
  const core = await imp('stranger-core/linkchat.js');
  const ui = await imp('stranger/js/linkchat-ui.js');
  console.log('Link chats (shared rules)');
  ok('the anonymous names match (app ↔ server)', JSON.stringify(core.LC_ALIAS) === JSON.stringify(ui.LC_ALIAS));
  ok('an alias is the same everywhere for one chat', core.lcAlias('abc123', 'bn') === ui.lcAliasName(core.lcAliasIndex('abc123'), 'bn'));
  ok('the owner is shown by Mask, the visitor by an anonymous name', ui.lcPeerName({ nick: 'SilentTiger#4821' }, 'bn') === 'SilentTiger' && /^বেনামি /.test(ui.lcPeerName({ alias: 3 }, 'bn')) && /^Anonymous /.test(ui.lcPeerName({ alias: 3 }, 'en')));
  ok('only encrypted messages are kept (plain text refused)', core.cleanLcMsg({ id: 'm1', text: 'hi' }) === null && !!core.cleanLcMsg({ id: 'msg1', e: 'abc', n: 5, s: 'saltsaltsaltsalt' }));
  ok('kept 90 days after the last message', core.LC.keepMs === 90 * 86400000);
  ok('the inbox words (spec)', ui.LCS.bn.inbox === '💌 বেনামি ইনবক্স' && ui.LCS.bn.tChat === 'চ্যাট' && ui.LCS.bn.tMsg === 'মেসেজ' && ui.LCS.bn.tReq === 'রিকোয়েস্ট' && ui.LCS.bn.tab === 'Guess Me' && ui.LCS.en.tab === 'Guess Me');
  ok('the visitor bar + home card (spec)', ui.LCS.bn.pin === '✨ তুমিও নিজের Guess Me লিংক বানাও — বন্ধুরা বেনামে চ্যাট করবে' && ui.LCS.bn.homeTitle === '👀 Guess Me — বেনামে চ্যাট লিংক'
    && ui.LCS.bn.homeSub === 'তোমার ফ্রেন্ডলিস্টের যে কেউ নাম না জানিয়ে চ্যাট করবে, তুমি গেস করবে কে 👀' && ui.LCS.bn.homeMake === 'লিংক বানাও' && ui.LCS.bn.homeStory === 'Share to story');
  const words = JSON.stringify(ui.LCS);
  ok('honest words: no "fully encrypted" / "100%" / "unhackable" / "official" / "18+"', !/fully encrypted|100%|unhackable|official|18\+|১৮\+/i.test(words));

  console.log('guessme.parafree.app (landing)');
  const cwm = require(path.join(ROOT, 'api', 'stranger-cwm.js'));
  const html = cwm._page();
  const brandCount = (fs.readFileSync(path.join(ROOT, 'api', 'stranger-cwm.js'), 'utf8').match(/Stranger Chat BD/g) || []).length;
  ok('the brand is one constant in the source', brandCount === 1 && cwm.BRAND === 'Stranger Chat BD');
  ok('title (spec): Guess Me BD + Bangla + Bangladesh; hreflang bn-BD / en-BD / x-default', html.includes('<title>Guess Me BD — বেনামে মেসেজ ও চ্যাট লিংক | Anonymous Message Bangladesh</title>') && ['bn-BD', 'en-BD', 'x-default'].every((l) => html.includes(`hreflang="${l}" href="https://guessme.parafree.app/"`)) && /"@type":"Organization"[^}]*"name":"Guess Me BD"/.test(html));
  ok('indexable + canonical + description', /<meta name="robots" content="index, follow/.test(html) && html.includes('<link rel="canonical" href="https://guessme.parafree.app/">') && /<meta name="description" content="[^"]{60,}">/.test(html));
  ok('OG: the Bangla Guess Me BD card', html.includes('<meta property="og:image" content="https://guessme.parafree.app/og/guessme-bd.png">') && html.includes('summary_large_image'));
  ok('big title + line + the one big button', html.includes('<h1>Guess Me BD 👀 — বেনামে মেসেজ ও চ্যাট লিংক</h1>') && html.includes('তোমার link বানাও, bio বা story-তে দাও 👀') && html.includes('href="/app?own=landing">✨ নিজের link বানাও'));
  ok('3 steps + a 4-phone walkthrough drawn in HTML (no step pictures to download)', ['Link বানাও', 'Story / bio-তে দাও', 'Anonymous chat আর message'].every((s) => html.includes(s)) && (html.match(/<div class="ws">/g) || []).length === 4 && !/<img /.test(html));
  ok('premium sections: where-to-put strip, features, "উদাহরণ" marquee, safety, final CTA, 📲 Install', ['class="where"', 'class="bento"', '<span class="ex">উদাহরণ</span>', 'class="safe"', 'class="final"', 'id="install"'].every((x) => html.includes(x)));
  ok('standalone: Make link stays on guessme (/app), the dashboard replaces the hero once a link exists, its own PWA', html.includes('href="/app?own=landing"') && !html.includes('stranger.parafree.app/app') && /anonLink[^<]+location\.replace\('\/app'\)/.test(html) && html.includes('<link rel="manifest" href="/gm.webmanifest">'));
  ok('small: under 60 KB, no web fonts, motion off for reduced-motion', Buffer.byteLength(html) < 60000 && !/fonts\.googleapis|@font-face/.test(html) && html.includes('prefers-reduced-motion'));
  ok('FAQ (3) + FAQPage data', ['কেউ কি জানবে আমি কে?', 'অফলাইনে থাকলে কী হবে?', 'Message কি কেউ পড়তে পারে?'].every((q) => html.includes(q)) && html.includes('"@type":"FAQPage"'));
  ok('honest encryption line (Jan 2027): chat + 💌 messages end-to-end encrypted, filtered on the phone, Report = the device sends it', !/চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড, সেভ/.test(html) && !html.includes('message encrypted নয়') && html.includes('Chat আর 💌 message দুটোই end-to-end encrypted') && html.includes('খারাপ শব্দ আর নম্বর/লিংক ফোনেই চেক হয়') && html.includes('কেউ Report করলে শুধু তখন তার ফোন সেই message আমাদের পাঠায়'));
  ok('3D phones + a live hero chat + ডেমো on every demo screen', html.includes('class="phone back"') && html.includes('id="feed"') && html.includes('id="nt"') && /\.scr::after\{content:"ডেমো"/.test(html) && html.includes('pointer: fine'));
  ok('footer link to stranger.parafree.app', html.includes('অচেনা মানুষের সাথেও চ্যাট করো → stranger.parafree.app'));
  const textOnly = html.replace(/<style>[\s\S]*?<\/style>/, '');
  ok('no "18+", no other company names, no "100%"', !/18\+|১৮\+|\bNGL\b|100%|official/i.test(textOnly));   // (the banned brand names are checked by tests/stranger-seo.test.js over every Stranger file, this one included)
  const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const onHost = (r) => (r.has || []).some((x) => x.type === 'host' && x.value === 'guessme.parafree.app');
  const root = v.routes.find((r) => onHost(r) && r.src === '/');
  ok('the bare domain is the landing page (no redirect)', root && root.dest === '/api/stranger-cwm' && !root.status);
  const ogi = v.routes.findIndex((r) => onHost(r) && r.src === '/og/chat-with-me\\.png'), ogh = v.routes.findIndex((r) => onHost(r) && /^\/og\/\(\[a-z0-9\._\]/.test(r.src));
  ok('its OG picture comes before the personal ones', ogi >= 0 && ogi < ogh && v.routes[ogi].dest === '/api/stranger-og?landing=1');
  const per = v.routes.find((r) => onHost(r) && r.dest && r.dest.startsWith('/api/stranger-share?kind=h'));
  ok('personal /<name> pages stay noindex', per && per.headers && per.headers['X-Robots-Tag'] === 'noindex');
  ok('in the sitemap', fs.readFileSync(path.join(ROOT, 'stranger', 'gm', 'sitemap.xml'), 'utf8').includes('<loc>https://guessme.parafree.app/</loc>'));
  ok('stranger.parafree.app: the Chat hero comes first, the Guess Me box sits under Start, the stranger-chat title stays', (() => { const s = fs.readFileSync(path.join(ROOT, 'stranger', 'index.html'), 'utf8'); return !s.includes('id="lpLink"') && s.indexOf('id="startBtn"') > 0 && s.indexOf('lp-gm') > s.indexOf('id="startBtn"') && s.includes('Stranger Chat BD — Talk to Strangers, Free Random Chat</h1>'); })());
  ok('parafree.app: the Stranger card line', fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').includes('👀 বেনামে মেসেজ লিংক বানাও</a> <span lang="bn">— Guess Me BD: বন্ধুরা নাম ছাড়া মেসেজ বা চ্যাট করবে, তুমি গেস করবে কে</span>'));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
