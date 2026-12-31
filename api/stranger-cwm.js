// guessme.parafree.app/ — the 👀 Guess Me landing page (its own page, indexable; personal /<name> pages stay noindex).
// Mobile-first, Bangla with common English words, no web fonts, no images over the wire except the OG card:
// every picture here (phones, story, inbox, chat) is HTML/CSS so the page stays small and fast.
// The whole Guess Me app also runs on this site (/app) — "✨ নিজের link বানাও" never leaves guessme.parafree.app.
// Someone who already has a link here goes straight to their dashboard (/app → the Guess Me tab).
//
// Motion patterns (aurora background, star particles, blur-in text reveal, shimmer button, border beam, marquee,
// 3D-tilted phone, scroll-in walkthrough) follow the ideas of Magic UI (MIT License, © Magic UI) and Aceternity UI's
// free components, rewritten from scratch in plain CSS + a little vanilla JS. All of it stops under prefers-reduced-motion.
const BRAND = 'Stranger Chat BD';
const HOST = 'guessme.parafree.app';
const SITE = 'https://stranger.parafree.app';
const URL_ = `https://${HOST}/`;
const MAKE = '/app?own=landing';
const GM_NAME = 'Guess Me';   // the feature's name, one place (two words)
const GM_BD = 'Guess Me BD';   // the site's brand in Bangladesh (Bangla: গেস মি)
const TITLE = `${GM_BD} — বেনামে মেসেজ ও চ্যাট লিংক | Anonymous Message Bangladesh`;
const DESC = 'বাংলাদেশে ফ্রি বেনামে মেসেজ ও চ্যাট লিংক, লগইন ছাড়া — স্টোরি বা বায়োতে দাও, বন্ধুরা নাম না জানিয়ে লিখবে। Free anonymous message link in Bangladesh, no login.';
const OG = `https://${HOST}/og/guessme-bd.png`;   // the Bangla share card (stranger/gm/og, 1200×630)
const FAQ = [
  ['কেউ কি জানবে আমি কে?', 'না। তোমার link-এ যে chat করে, তুমি তার নাম বা নম্বর দেখবে না — শুধু একটা anonymous নাম (যেমন "বেনামি প্যাঁচা")। ওরা শুধু তোমার link-এর নামটা দেখে।'],
  ['অফলাইনে থাকলে কী হবে?', 'Live chat-এর message তোমার জন্য অপেক্ষা করে (server-এ সর্বোচ্চ ৪ দিন, তোমার phone পেয়ে গেলেই মুছে যায়)। 💌 রেখে যাওয়া message তোমার inbox-এ ৩০ দিন পর্যন্ত থাকে। Notification on থাকলে সাথে সাথে জানতে পারবে।'],
  ['Message কি কেউ পড়তে পারে?', 'Chat আর 💌 message দুটোই end-to-end encrypted — তোমার ফোনেই lock হয়, খুলতে পারে শুধু তোমাদের app; আমাদের server শুধু lock করা message রাখে আর পৌঁছে দেয়, পড়তে পারে না। খারাপ শব্দ আর নম্বর/লিংক ফোনেই চেক হয়। কেউ Report করলে শুধু তখন তার ফোন সেই message আমাদের পাঠায়। 💌 message server-এ lock করা অবস্থায় ৩০ দিন থাকে।'],
  ['Free?', 'হ্যাঁ, পুরোপুরি free। Sign-up, email বা phone নম্বর লাগবে না।'],
  ['খারাপ message এলে?', 'Phone নম্বর, link আর গালিগালাজ পাঠানোর আগেই ফোনে আটকে যায়, আর তোমার app খারাপ শব্দ লুকিয়ে রাখে। এক tap-এ block বা report করতে পারো — block করলে ও আর তোমার link-এ লিখতে পারবে না।'],
  ['Link-এর নাম বদলানো যায়?', 'হ্যাঁ — ✏️ নাম বদলাও থেকে, সপ্তাহে একবার। ৭ দিন app না খুললে নামটা ছেড়ে দেওয়া হয়, তখন অন্য কেউ নিতে পারে।'],
  ['App নামাতে হবে?', 'না, browser-এই চলে। চাইলে 📲 Install করে home screen-এ রাখো — তখন app-এর মতো খোলে আর WhatsApp-এর মতো সাথে সাথে message-এর notification আসে।'],
];
const STEPS = [
  ['১', 'Link বানাও', 'এক tap-এ, sign-up ছাড়া'],
  ['২', 'Story / bio-তে দাও', 'FB, Insta, WhatsApp — যেখানে খুশি'],
  ['৩', 'Anonymous chat আর message', 'বন্ধুরা নাম না জানিয়ে লিখবে, তুমি guess করবে 👀'],
];
// "উদাহরণ" — example messages (made up, labelled as examples on the page)
const EXAMPLES = ['তোমার হাসিটা অনেক সুন্দর, কখনো বলা হয়নি 🙈', 'ক্লাসে তোমার পেছনে বসি। Guess করো তো কে? 😄', 'সেদিন note দেওয়ার জন্য thanks 💚', 'তোমার playlist-টা দাও please 🎧', 'তুমি সবাইকে হাসাও — thank you ✨', 'একটা সত্যি কথা বলি? তোমাকে দেখে সাহস পাই', 'ঈদে নতুন জামাটায় দারুণ লাগছিল 🌙', 'চা খেতে যাবা একদিন? ☕'];
const WHERE = [['📘', 'FB bio'], ['📸', 'Insta bio'], ['⭕', 'Story'], ['💬', 'WhatsApp status'], ['🎵', 'TikTok bio'], ['👥', 'Group chat']];
const FEATURES = [
  ['💬', 'Live anonymous chat', 'তুমি online থাকলে request আসে — Accept করলেই chat।'],
  ['💌', 'Offline-এও message', 'তুমি না থাকলে message অপেক্ষা করে, notification আসে।'],
  ['📸', 'Story card', 'এক tap-এ 9:16 ছবি — সোজা FB / Insta story-তে।'],
  ['🔒', 'End-to-end encrypted', 'Chat আর 💌 message দুটোই end-to-end encrypted। Chat phone-এ save থাকে · server-এ encrypted কপি সর্বোচ্চ ৪ দিন। খারাপ শব্দ ফোনেই চেক হয়।'],
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LOGO = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg${s}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fd39a"/><stop offset="1" stop-color="#2d6a4f"/></linearGradient></defs><path d="M15 9h33a11 11 0 0 1 11 11v17a11 11 0 0 1-11 11H31l-12 10v-10h-4A11 11 0 0 1 4 37V20A11 11 0 0 1 15 9z" fill="url(#lg${s})"/><ellipse cx="22.5" cy="28" rx="7" ry="8" fill="#fff"/><ellipse cx="40.5" cy="28" rx="7" ry="8" fill="#fff"/><circle class="eye" cx="25.5" cy="29.5" r="3.6" fill="#13261e"/><circle class="eye" cx="43.5" cy="29.5" r="3.6" fill="#13261e"/><circle cx="53" cy="12" r="10" fill="#f4845f" stroke="#fff" stroke-width="2.5"/><path d="M49.6 9.6a3.6 3.6 0 1 1 5.2 3.2c-1.1.6-1.6 1.2-1.6 2.3" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="53.2" cy="18.4" r="1.5" fill="#fff"/></svg>`;

// four phone screens (the walkthrough): bio · story · inbox · live chat (an example name)
const PHONES = [
  ['Bio-তে link', 'নিজের link-টা FB বা Insta bio-তে দাও', `<div class="scr bio"><div class="pf"><i class="av">🌸</i><p><b>48</b>posts</p><p><b>1.2k</b>followers</p><p><b>612</b>following</p></div><b>Nusrat ✨</b><small>coffee ☕ · books · DU</small><span class="ln">👀 ${HOST}/nusrat</span><div class="grid"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>`],
  ['Story-তে দাও', 'এক tap-এ story card — বন্ধুরা tap করে লিখবে', `<div class="scr story"><div class="bar"><i></i></div><div class="sc">${LOGO(54)}<b>আমার সাথে বেনামে চ্যাট করো 👀</b><small>গেস করো তো আমি চিনি কিনা?</small><span class="ln">${HOST}/nusrat</span></div></div>`],
  ['Inbox', 'Online থাকলে request, offline থাকলে message 💌', `<div class="scr inbox"><b class="h">💌 Messages</b><div class="req"><i class="av">🎭</i><div><small>কেউ তোমার সাথে বেনামে চ্যাট করতে চায় 👀</small><span><em>Accept</em><em class="g">Decline</em></span></div></div><p class="m p">তোমার হাসিটা অনেক সুন্দর 🙈</p><p class="m b">ক্লাসে তোমার পেছনে বসি 😄</p><p class="m t">নোটের জন্য থ্যাংকস 💚</p></div>`],
  ['Live chat', 'ও তোমার নাম জানে না — guess করো কে 👀', `<div class="scr chat"><b class="h">👀 বেনামি প্যাঁচা <small>● অনলাইন</small></b><p class="c l">হাই! তোমার স্টোরি থেকে এলাম</p><p class="c r">হাহা, কে তুমি? 😄</p><p class="c l">গেস করো… একই ক্লাসে আছি</p><p class="c r">রাফি?? 👀</p><p class="typing"><i></i><i></i><i></i></p></div>`],
];

function page() {
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: TITLE, description: DESC, url: URL_, inLanguage: 'bn-BD', isPartOf: { '@type': 'WebSite', '@id': URL_ + '#website', name: GM_BD, alternateName: 'গেস মি', url: URL_ } },
    { '@context': 'https://schema.org', '@type': 'WebApplication', '@id': URL_ + '#app', name: GM_BD, alternateName: ['গেস মি', GM_NAME], url: URL_, image: URL_ + 'icons/gm-512.png', applicationCategory: 'SocialNetworkingApplication', operatingSystem: 'Any (web browser)', offers: { '@type': 'Offer', price: '0', priceCurrency: 'BDT' }, isAccessibleForFree: true, inLanguage: 'bn', areaServed: { '@type': 'Country', name: 'Bangladesh' }, publisher: { '@id': URL_ + '#org' } },
    { '@context': 'https://schema.org', '@type': 'Organization', '@id': URL_ + '#org', name: GM_BD, alternateName: ['গেস মি', GM_NAME], url: URL_, logo: URL_ + 'icons/gm-512.png', areaServed: { '@type': 'Country', name: 'Bangladesh' }, knowsLanguage: ['bn', 'en'], parentOrganization: { '@type': 'Organization', name: 'ParaFree', url: 'https://parafree.app/' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const ex = EXAMPLES.map((m) => `<li>${esc(m)}</li>`).join('');
  return `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(TITLE)}</title>
<meta name="description" content="${esc(DESC)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${URL_}">
<link rel="alternate" hreflang="bn-BD" href="${URL_}"><link rel="alternate" hreflang="en-BD" href="${URL_}"><link rel="alternate" hreflang="x-default" href="${URL_}">
<meta name="theme-color" content="#0c1222">
<link rel="manifest" href="/gm.webmanifest">
<script>addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__gmInstall=e})</script>
<link rel="apple-touch-icon" href="/icons/gm-192.png">
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(GM_BD)}"><meta property="og:locale" content="bn_BD">
<meta property="og:title" content="${esc(TITLE)}"><meta property="og:description" content="${esc(DESC)}"><meta property="og:url" content="${URL_}">
<meta property="og:image" content="${OG}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${GM_BD} — বেনামে মেসেজ ও চ্যাট লিংক, guessme.parafree.app">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(TITLE)}"><meta name="twitter:description" content="${esc(DESC)}"><meta name="twitter:image" content="${OG}">
<link rel="icon" href="/icons/gm.svg" type="image/svg+xml">
<script>/* the installed app (standalone) never shows this marketing page: straight to the app (Make my link, or the inbox) */try{var mm=function(q){return window.matchMedia&&matchMedia(q).matches};if(mm('(display-mode: standalone)')||mm('(display-mode: fullscreen)')||mm('(display-mode: minimal-ui)')||navigator.standalone===true){location.replace('/app?source=pwa')}else{var s=JSON.parse(localStorage.getItem('stranger_settings')||'{}');if(s&&s.anonLink&&!/[?&]home=1/.test(location.search))location.replace('/app')}}catch(e){}</script>
<script>/* a tap here counts for the app page this tab opens next (no human-check box for people who just tapped) */['pointerdown','keydown','touchstart'].forEach(function(e){addEventListener(e,function(){try{sessionStorage.setItem('pf_it','1')}catch(_){}},{capture:true,passive:true,once:true})})</script><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>
:root{--bg:#0c1222;--ink:#f3f0ff;--mut:#bdb9d8;--line:rgba(255,255,255,.1);--glass:rgba(255,255,255,.06);--warm:linear-gradient(100deg,#ffb36b 0%,#f4845f 55%,#ef6f6c 100%);--grn:#5fd39a}
*{box-sizing:border-box}html{scroll-behavior:smooth}html,body{margin:0}
body{font-family:"Hind Siliguri","Noto Sans Bengali",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:16px;color:var(--ink);background:var(--bg);line-height:1.6;-webkit-text-size-adjust:100%;overflow-x:hidden;min-height:100dvh}
a{color:inherit}
.wrap{max-width:1080px;margin:0 auto;padding:0 max(18px,env(safe-area-inset-right)) 0 max(18px,env(safe-area-inset-left))}
.top{position:sticky;top:0;z-index:20;padding-top:env(safe-area-inset-top);background:rgba(12,18,34,.78);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
.top .wrap{display:flex;align-items:center;justify-content:space-between;min-height:58px;gap:10px}
.brand{display:flex;align-items:center;gap:9px;min-height:48px;font-weight:800;font-size:1.1rem;text-decoration:none}
.pill{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 16px;border-radius:999px;border:1px solid rgba(255,207,110,.35);background:var(--glass);color:var(--ink);font:inherit;font-weight:700;font-size:.95rem;cursor:pointer;text-decoration:none}
.hero{position:relative;isolation:isolate;overflow:hidden;padding:40px 0 56px}
.aurora{position:absolute;inset:0;z-index:-2;filter:blur(50px);opacity:.75;background:radial-gradient(40% 35% at 20% 30%,#1c6b4d 0%,transparent 70%),radial-gradient(35% 30% at 80% 20%,#3b3fa8 0%,transparent 70%),radial-gradient(30% 30% at 60% 75%,#a8466a 0%,transparent 70%);background-size:140% 140%;animation:aur 18s ease-in-out infinite alternate}
@keyframes aur{0%{background-position:0% 0%}50%{background-position:60% 40%}100%{background-position:100% 100%}}
.stars{position:absolute;inset:0;z-index:-1;background-image:radial-gradient(1.5px 1.5px at 12% 18%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 32% 62%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 72% 28%,#ffe9b0 50%,transparent 51%),radial-gradient(1px 1px at 88% 72%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 52% 12%,#cfe 50%,transparent 51%),radial-gradient(1.5px 1.5px at 8% 82%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 64% 88%,#fff 50%,transparent 51%);opacity:.6;animation:tw 5s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.25}}
.hgrid{display:grid;gap:34px;align-items:center}
.kick{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:var(--glass);border:1px solid var(--line);font-size:.9rem;color:var(--mut);margin:0 0 14px}
.kick i{width:8px;height:8px;border-radius:50%;background:var(--grn);animation:ping 2s infinite}
@keyframes ping{0%{box-shadow:0 0 0 0 rgba(95,211,154,.6)}70%,100%{box-shadow:0 0 0 10px rgba(95,211,154,0)}}
h1{font-size:clamp(2rem,7.4vw,3.4rem);line-height:1.2;margin:0 0 14px;font-weight:800;color:#fff;text-shadow:0 0 40px rgba(255,179,107,.35);animation:rev .9s cubic-bezier(.2,.7,.2,1) both}   /* (solid colour: gradient text would clip the 👀 emoji) */
@keyframes rev{from{opacity:0;filter:blur(10px);transform:translateY(14px)}to{opacity:1;filter:none;transform:none}}
.lead{font-size:1.1rem;margin:0 0 24px;color:#dcd8f2;animation:rev .9s .15s cubic-bezier(.2,.7,.2,1) both}
.make{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;max-width:420px;min-height:58px;border:0;border-radius:18px;background:var(--warm);color:#2a1206;font:inherit;font-size:1.2rem;font-weight:800;text-decoration:none;box-shadow:0 10px 30px rgba(244,132,95,.38),0 1px 0 rgba(255,255,255,.45) inset;animation:rev .9s .3s cubic-bezier(.2,.7,.2,1) both}
.make::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.6) 48%,transparent 66%);transform:translateX(-120%);animation:shine 3.8s ease-in-out infinite 1.4s}
@keyframes shine{40%,100%{transform:translateX(120%)}}
.make:active{transform:translateY(1px)}
.free{font-size:.92rem;margin:12px 0 0;color:var(--mut)}
.urlp{display:inline-flex;margin:18px 0 0;padding:9px 14px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,207,110,.3);font-weight:700;font-size:.98rem;position:relative;overflow:hidden;max-width:100%;word-break:break-all}
.urlp b{color:#ffb36b}
.urlp::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.25) 50%,transparent 65%);transform:translateX(-120%);animation:shine 5s ease-in-out infinite 2s}
.stage{perspective:1200px;display:flex;justify-content:center}
.phone{width:260px;aspect-ratio:9/18.5;border-radius:38px;padding:10px;background:#0b0b10;box-shadow:0 0 0 2px #2a2a36,0 30px 60px rgba(0,0,0,.5),0 0 80px rgba(95,211,154,.15);position:relative;flex:none}
.phone::before{content:"";position:absolute;top:16px;left:50%;width:78px;height:20px;margin-left:-39px;border-radius:12px;background:#0b0b10;z-index:2}
.stage .phone{transform:rotateY(-16deg) rotateX(6deg) rotateZ(1deg);animation:float 7s ease-in-out infinite}
@keyframes float{50%{transform:rotateY(-10deg) rotateX(4deg) translateY(-10px)}}
.scr{height:100%;border-radius:30px;overflow:hidden;background:#f6f5fa;color:#1d1a2e;padding:40px 12px 12px;font-size:12px;display:flex;flex-direction:column;gap:7px;position:relative}
.scr small{font-size:10.5px;color:#555;display:block}
.av{display:inline-grid;place-items:center;width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,#ffd1a8,#f4845f);font-style:normal;font-size:20px;flex:none}
.bio .pf{display:flex;align-items:center;gap:8px}.bio .pf p{margin:0;text-align:center;font-size:10px;line-height:1.2}.bio .pf b{display:block;font-size:12px}
.ln{display:inline-block;align-self:flex-start;padding:4px 8px;border-radius:8px;border:2px solid #ef6f6c;color:#1a4fd6;font-weight:700;font-size:10px;animation:hl 2.4s ease-in-out infinite;word-break:break-all}
@keyframes hl{50%{box-shadow:0 0 0 4px rgba(239,111,108,.25)}}
.bio .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;margin-top:6px;flex:1}.bio .grid i{background:linear-gradient(135deg,#dbe9e2,#efe3f7);border-radius:3px}
.story{background:linear-gradient(160deg,#16243f,#2b1d4a 60%,#4a2340);color:#fff;padding-top:26px}
.story .bar{height:3px;border-radius:3px;background:rgba(255,255,255,.3);overflow:hidden}.story .bar i{display:block;height:100%;width:40%;background:#fff;animation:bar 4s linear infinite}
@keyframes bar{from{width:0}to{width:100%}}
.story .sc{margin:auto 0;display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:18px 10px;border-radius:18px;background:rgba(255,255,255,.08);border:1px solid rgba(255,207,110,.3)}
.story .sc b{font-size:15px;line-height:1.3}.story .sc small{color:#d8d4ee}.story .ln{align-self:center;background:#fff;border-color:#fff;color:#1d1a2e}
.h{font-size:14px}.h small{display:inline;color:#1f7a52;font-weight:600}
.req{display:flex;gap:8px;align-items:center;padding:8px;border-radius:12px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.06)}.req span{display:flex;gap:5px;margin-top:5px}.req em{font-style:normal;font-weight:700;font-size:10.5px;padding:3px 9px;border-radius:999px;background:#1f7a52;color:#fff}.req em.g{background:#eee;color:#333}
.m{margin:0;padding:10px;border-radius:12px;color:#fff;font-weight:600}.m.p{background:linear-gradient(120deg,#e0507a,#d43f6f)}.m.b{background:linear-gradient(120deg,#5563e0,#7c4ddb)}.m.t{background:linear-gradient(120deg,#16805f,#126e6b)}
.chat{background:#eef1f6}.c{margin:0;max-width:80%;padding:7px 10px;border-radius:14px;font-size:11.5px}.c.l{background:#fff;align-self:flex-start;border-bottom-left-radius:4px}.c.r{background:#2d6a4f;color:#fff;align-self:flex-end;border-bottom-right-radius:4px}
.typing{display:flex;gap:3px;margin:0;padding:8px 10px;background:#fff;border-radius:14px;align-self:flex-start}.typing i{width:5px;height:5px;border-radius:50%;background:#999;animation:dot 1.2s infinite}.typing i:nth-child(2){animation-delay:.2s}.typing i:nth-child(3){animation-delay:.4s}
@keyframes dot{30%{transform:translateY(-3px);opacity:1}0%,60%,100%{opacity:.4}}
.chat .c{opacity:0;animation:pop .5s forwards}.chat .c:nth-of-type(1){animation-delay:.4s}.chat .c:nth-of-type(2){animation-delay:1.4s}.chat .c:nth-of-type(3){animation-delay:2.4s}.chat .c:nth-of-type(4){animation-delay:3.4s}
@keyframes pop{from{opacity:0;transform:translateY(8px) scale(.96)}to{opacity:1;transform:none}}
section{padding:44px 0}
h2{font-size:clamp(1.45rem,4.6vw,2.1rem);line-height:1.3;margin:0 0 8px}
.sub{color:var(--mut);margin:0 0 22px}
.steps{display:grid;gap:12px;margin:0;padding:0;list-style:none}
.step{display:flex;gap:14px;align-items:center;padding:16px;border-radius:18px;background:var(--glass);border:1px solid var(--line)}
.step .n{display:inline-grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--warm);color:#2a1206;font-weight:800;font-size:1.1rem;flex:none}
.step b{display:block;font-size:1.08rem}.step small{color:var(--mut);font-size:.95rem}
.where{display:flex;gap:10px;overflow-x:auto;padding:4px 2px 10px;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:none}.where::-webkit-scrollbar{display:none}
.where span{scroll-snap-align:start;flex:none;display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 16px;border-radius:14px;background:var(--glass);border:1px solid var(--line);font-weight:700;white-space:nowrap}
.walk{display:grid;gap:34px}
.ws{display:grid;gap:16px;justify-items:center;text-align:center;opacity:0;transform:translateY(26px);transition:opacity .7s,transform .7s}
.ws.in{opacity:1;transform:none}
.ws{min-width:0}.ws .phone{width:min(236px,100%)}
.ws .tag{display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(244,132,95,.16);color:#ffc49a;font-weight:700;font-size:.9rem}
.ws h3{margin:6px 0 0;font-size:1.15rem;line-height:1.4}
.bento{display:grid;gap:12px}
.feat{position:relative;overflow:hidden;padding:20px;border-radius:20px;background:var(--glass);border:1px solid var(--line)}
.feat::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:conic-gradient(from var(--a,0deg),transparent 70%,#ffb36b 85%,transparent);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:beam 6s linear infinite;pointer-events:none}
@property --a{syntax:"<angle>";inherits:false;initial-value:0deg}
@keyframes beam{to{--a:360deg}}
.feat i{font-style:normal;font-size:1.8rem}.feat b{display:block;font-size:1.1rem;margin:6px 0 2px}.feat p{margin:0;color:var(--mut)}
.mq{overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent);mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent)}
.mq ul{display:flex;gap:12px;width:max-content;margin:0 0 12px;padding:0;list-style:none;animation:mq 40s linear infinite}
.mq ul.r{animation-direction:reverse;animation-duration:48s}
.mq li{padding:12px 16px;border-radius:16px;background:linear-gradient(120deg,rgba(255,122,156,.2),rgba(108,123,255,.2));border:1px solid var(--line);white-space:nowrap;font-weight:600}
@keyframes mq{to{transform:translateX(-50%)}}
.ex{display:inline-block;font-size:.85rem;padding:2px 10px;border-radius:999px;border:1px solid var(--line);color:var(--mut);margin-bottom:10px}
.safe{display:grid;gap:10px;margin:0;padding:0;list-style:none}
.safe li{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-radius:16px;background:var(--glass);border:1px solid var(--line)}
.safe li i{font-style:normal;font-size:1.3rem}
details{border-radius:16px;background:var(--glass);border:1px solid var(--line);margin:0 0 10px}
summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:52px;padding:12px 16px;font-weight:700;font-size:1.03rem}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";font-size:1.4rem;color:#ffb36b;transition:transform .25s}
details[open] summary::after{transform:rotate(45deg)}
details p{margin:0;padding:0 16px 14px;color:var(--mut)}
.final{position:relative;overflow:hidden;text-align:center;padding:34px 20px;border-radius:26px;border:1px solid rgba(255,207,110,.3);background:radial-gradient(60% 80% at 50% 0%,rgba(244,132,95,.28),transparent 70%),rgba(255,255,255,.04)}
.final .make{margin:18px auto 0}
.final .eye{animation:look 4s ease-in-out infinite}
@keyframes look{0%,40%,100%{transform:none}50%,90%{transform:translateX(2px)}}
footer{padding:30px 0 calc(36px + env(safe-area-inset-bottom));text-align:center;font-size:.95rem;color:var(--mut)}
footer a{font-weight:700;color:var(--ink)}
.sheet-bg{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}
.sheet{width:100%;max-width:480px;padding:20px 20px calc(20px + env(safe-area-inset-bottom));border-radius:22px 22px 0 0;background:#151c30;border:1px solid var(--line);animation:up .3s ease-out}
@keyframes up{from{transform:translateY(100%)}}
.sheet ol{padding-left:22px;margin:10px 0 16px}.sheet li{margin:6px 0}
.sheet button{width:100%;min-height:48px;border-radius:14px;border:0;background:var(--warm);font:inherit;font-weight:800;color:#2a1206}
@media (min-width:760px){
  .hero{padding:72px 0 84px}.hgrid{grid-template-columns:1.15fr .85fr}
  .steps{grid-template-columns:repeat(3,1fr)}.step{flex-direction:column;text-align:center}
  .walk{grid-template-columns:repeat(2,1fr)}.bento{grid-template-columns:repeat(2,1fr)}.safe{grid-template-columns:repeat(2,1fr)}
  .faqs{max-width:760px}
}
@media (min-width:1024px){.walk{grid-template-columns:repeat(4,minmax(0,1fr));gap:24px}.bento{grid-template-columns:repeat(4,1fr)}}
@media (max-width:359px){.phone{width:220px}.ws .phone{width:210px}.pill{padding:0 12px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.ws{opacity:1;transform:none}.chat .c{opacity:1}}


/* 3D phones: tilted at different angles and depths, rotate into place on scroll, tilt with the mouse (desktop) */
.stage{perspective:1100px;position:relative;min-height:540px;align-items:center}
.stage .phone{transform-style:preserve-3d;will-change:transform}
.stage .phone.front{z-index:2;transform:rotateY(calc(-14deg + var(--tx,0deg))) rotateX(calc(7deg + var(--ty,0deg))) rotateZ(2deg);animation:float 7s ease-in-out infinite}
.stage .phone.back{position:absolute;z-index:1;left:50%;top:40px;margin-left:-190px;width:220px;opacity:.75;filter:blur(.4px) saturate(.9);transform:translateZ(-160px) rotateY(24deg) rotateX(6deg) rotateZ(-7deg);box-shadow:0 0 0 2px #2a2a36,0 40px 70px rgba(0,0,0,.55)}
@keyframes float{50%{transform:rotateY(calc(-9deg + var(--tx,0deg))) rotateX(calc(4deg + var(--ty,0deg))) rotateZ(1deg) translateY(-12px)}}
.walk{perspective:1000px}
.ws .phone{transform-style:preserve-3d;transition:transform .9s cubic-bezier(.2,.8,.2,1),box-shadow .9s;box-shadow:0 0 0 2px #2a2a36,0 34px 60px -10px rgba(0,0,0,.6),0 0 70px -20px rgba(255,179,107,.35)}
.ws:nth-child(1) .phone{--r:rotateY(14deg) rotateX(6deg) rotateZ(-3deg)}.ws:nth-child(2) .phone{--r:rotateY(-12deg) rotateX(8deg) rotateZ(3deg)}
.ws:nth-child(3) .phone{--r:rotateY(10deg) rotateX(5deg) rotateZ(-2deg)}.ws:nth-child(4) .phone{--r:rotateY(-15deg) rotateX(7deg) rotateZ(2.5deg)}
.ws .phone{transform:var(--r) translateZ(0) rotateY(var(--tx,0deg)) rotateX(var(--ty,0deg))}
.ws:not(.in) .phone{transform:rotateY(-38deg) rotateX(18deg) translateY(40px) scale(.9)}
@media (max-width:759px){.stage{min-height:500px}.stage .phone.back{margin-left:-160px;width:190px;top:50px}
  .ws:nth-child(odd) .phone{--r:rotateY(9deg) rotateX(5deg) rotateZ(-2deg)}.ws:nth-child(even) .phone{--r:rotateY(-9deg) rotateX(5deg) rotateZ(2deg)}}
@media (max-width:359px){.stage .phone.back{display:none}}
/* "ডেমো" on every demo screen */
.scr::after{content:"ডেমো";position:absolute;top:34px;right:10px;z-index:3;padding:2px 8px;border-radius:999px;background:rgba(20,20,30,.72);color:#fff;font-size:10px;font-weight:700;letter-spacing:.02em}
.story::after,.chat::after{background:rgba(255,255,255,.22)}
/* the hero chat keeps going: header · feed (bottom-aligned) · input; a notification card slides in */
.live{padding-bottom:10px}.live .h{flex:none}
.feed{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:flex-end;gap:7px;overflow:hidden}
.feed .c{opacity:1;animation:pop .45s both}.feed .typing{animation:pop .3s both}
.inp{flex:none;padding:9px 12px;border-radius:999px;background:#fff;color:#999;font-size:11px;box-shadow:0 1px 4px rgba(0,0,0,.06)}
.nt{position:absolute;left:10px;right:10px;top:44px;z-index:4;display:grid;gap:1px;padding:9px 11px;border-radius:14px;background:rgba(255,255,255,.96);box-shadow:0 10px 24px -8px rgba(0,0,0,.35);font-size:11px;transform:translateY(-130%);opacity:0;transition:transform .5s cubic-bezier(.2,.9,.3,1.2),opacity .4s}
.live .feed p.c{animation-delay:0s!important}.nt.on{transform:none;opacity:1}.nt small{color:#666}
@media (prefers-reduced-motion:reduce){.ws .phone,.ws:not(.in) .phone{transform:var(--r)}.nt{transition:none}}
.guides{margin-bottom:12px;font-size:14px;line-height:2.6}.guides a{font-weight:400;color:inherit}</style>
</head>
<body>
<header class="top"><div class="wrap">
  <a class="brand" href="/" aria-label="${GM_NAME}">${LOGO(32)}<span>${GM_NAME}</span></a>
  <button class="pill" id="install" type="button">📲 Install</button>
</div></header>
<main>
<div class="hero"><div class="aurora" aria-hidden="true"></div><div class="stars" aria-hidden="true"></div>
<div class="wrap hgrid">
  <div>
    <p class="kick"><i></i>গেস মি · Anonymous message Bangladesh</p>
    <h1>Guess Me BD 👀 — বেনামে মেসেজ ও চ্যাট লিংক</h1>
    <p class="lead">তোমার link বানাও, bio বা story-তে দাও 👀 বন্ধুরা anonymous message পাঠাবে বা live chat করবে — তুমি guess করবে কে। Free, sign-up ছাড়া।</p>
    <a class="make" id="make" href="${MAKE}">✨ নিজের link বানাও</a>
    <p class="free">Free · Sign-up লাগবে না · Email / নম্বর লাগবে না</p>
    <span class="urlp">${HOST}/<b>তোমার-নাম</b></span>
  </div>
  <div class="stage" aria-hidden="true"><div class="phone back">${PHONES[2][2]}</div><div class="phone front"><div class="scr chat live"><b class="h">👀 বেনামি প্যাঁচা <small>● online</small></b><div class="nt" id="nt">💌 <b>নতুন anonymous message</b><small>Guess Me · এইমাত্র</small></div><div class="feed" id="feed"></div><div class="inp">Message লেখো…</div></div></div></div>
</div></div>

<section><div class="wrap">
  <h2>৩টা ধাপ</h2><p class="sub">৩০ সেকেন্ডেই শুরু।</p>
  <ol class="steps">
${STEPS.map(([n, t, s]) => `    <li class="step"><span class="n">${n}</span><div><b>${esc(t)}</b><small>${esc(s)}</small></div></li>`).join('\n')}
  </ol>
</div></section>

<section><div class="wrap">
  <h2>Link-টা কোথায় দেবে?</h2><p class="sub">যেখানে তোমার বন্ধুরা আছে।</p>
  <div class="where">${WHERE.map(([i, t]) => `<span>${i} ${esc(t)}</span>`).join('')}</div>
</div></section>

<section id="how"><div class="wrap">
  <h2>কীভাবে কাজ করে</h2><p class="sub">Bio থেকে live chat পর্যন্ত।</p>
  <div class="walk">
${PHONES.map(([t, s, scr], i) => `    <div class="ws"><div class="phone" aria-hidden="true">${scr}</div><div><span class="tag">${i + 1} · ${esc(t)}</span><h3>${esc(s)}</h3></div></div>`).join('\n')}
  </div>
</div></section>

<section><div class="wrap">
  <h2>যা যা পাবে</h2><p class="sub">সব free।</p>
  <div class="bento">${FEATURES.map(([i, b, p]) => `<div class="feat"><i>${i}</i><b>${esc(b)}</b><p>${esc(p)}</p></div>`).join('')}</div>
</div></section>

<section aria-label="উদাহরণ মেসেজ"><div class="wrap"><span class="ex">উদাহরণ</span><h2>বন্ধুরা যা লিখতে পারে</h2></div>
  <div class="mq" aria-hidden="true"><ul>${ex}${ex}</ul><ul class="r">${ex}${ex}</ul></div>
</section>

<section><div class="wrap">
  <h2>নিরাপদ রাখতে</h2><p class="sub">মজা হোক, কষ্ট না।</p>
  <ul class="safe">
    <li><i>🛡️</i><span>Phone নম্বর, link আর গালিগালাজ আটকে দেওয়া হয়।</span></li>
    <li><i>⛔</i><span>এক tap-এ block — ও আর তোমার link-এ লিখতে পারবে না।</span></li>
    <li><i>⚑</i><span>Report করলে আমরা দেখি; তুমি চাইলে তবেই শেষ message-গুলো সাথে যায়।</span></li>
    <li><i>💚</i><span>মন খারাপ? কান পেতে রই (বিনামূল্যে মানসিক সহায়তা) · জরুরি হলে ৯৯৯।</span></li>
  </ul>
</div></section>

<section><div class="wrap faqs">
  <h2>প্রশ্ন</h2>
${FAQ.map(([q, a]) => `  <details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
</div></section>

<section><div class="wrap">
  <div class="final">${LOGO(64)}<h2>তোমার link-টা বানাও</h2><p class="sub" style="margin:0">বন্ধুরা কী বলে, দেখো 👀</p><a class="make" href="${MAKE}">✨ নিজের link বানাও</a></div>
</div></section>
</main>
<footer class="wrap"><nav class="guides" aria-label="গাইড"><a href="/bangla">বাংলায় বেনামে মেসেজ</a> · <a href="/how-it-works">কীভাবে কাজ করে</a> · <a href="/facebook-story-link">ফেসবুক স্টোরি লিংক</a> · <a href="/instagram-bio-link">ইনস্টাগ্রাম বায়ো লিংক</a> · <a href="/anonymous-message-link">বেনামি মেসেজ লিংক</a> · <a href="/send-anonymous-messages">বেনামে মেসেজ পাঠাও</a> · <a href="/anonymous-story-link">স্টোরি লিংক</a> · <a href="/anonymous-link-for-facebook">ফেসবুকে লিংক</a> · <a href="/faq">প্রশ্ন ও উত্তর</a> · <a href="/safety">নিরাপত্তা</a></nav><a href="${SITE}/">অচেনা মানুষের সাথেও চ্যাট করো → stranger.parafree.app</a><br><small>${GM_BD} (গেস মি) · ${esc(BRAND)} · <a href="/safety" style="font-weight:400;color:inherit">নিরাপত্তা</a> · <a href="${SITE}/privacy" style="font-weight:400;color:inherit">Privacy</a></small></footer>
<script>
(function(){
  // hero chat: typing dots → a bubble → a reply, forever (a demo, labelled); a notification card slides in now and then
  var feed=document.getElementById('feed'),nt=document.getElementById('nt');
  var LINES=[['l','হাই! তোমার story থেকে এলাম 👀'],['r','হাহা, কে তুমি? 😄'],['l','Guess করো… একই class-এ আছি'],['r','রাফি?? 👀'],['l','উঁহু 😌 আরেকবার'],['r','তাহলে নিশ্চয়ই তানহা!'],['l','কাছাকাছি… একটা hint দিই?'],['r','দাও দাও 🙈'],['l','সেদিন তোমাকে note দিয়েছিলাম 📒'],['r','ওহ! এবার বুঝেছি 😂']];
  var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches,k=0;
  function bubble(w,t){var p=document.createElement('p');p.className='c '+w;p.textContent=t;feed.appendChild(p);while(feed.children.length>7)feed.removeChild(feed.firstChild);}
  if(feed){
    if(still){LINES.slice(0,6).forEach(function(x){bubble(x[0],x[1])});}
    else{LINES.slice(0,3).forEach(function(x){bubble(x[0],x[1])});k=3;setTimeout(function next(){var x=LINES[k++%LINES.length],ty=document.createElement('p');ty.className='typing'+(x[0]==='r'?' me':'');ty.innerHTML='<i></i><i></i><i></i>';if(x[0]==='r')ty.style.alignSelf='flex-end';feed.appendChild(ty);
      setTimeout(function(){ty.remove();bubble(x[0],x[1]);if(k%5===0&&nt){nt.classList.add('on');setTimeout(function(){nt.classList.remove('on')},2600);}setTimeout(next,900);},1100);},1200);}
  }
  // desktop: phones tilt a little toward the mouse
  if(!still&&window.matchMedia&&matchMedia('(pointer: fine)').matches){
    document.querySelectorAll('.stage,.ws').forEach(function(box){var ph=box.querySelectorAll('.phone');
      box.addEventListener('pointermove',function(e){var r=box.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;ph.forEach(function(p){p.style.setProperty('--tx',(x*14).toFixed(1)+'deg');p.style.setProperty('--ty',(-y*10).toFixed(1)+'deg')})});
      box.addEventListener('pointerleave',function(){ph.forEach(function(p){p.style.setProperty('--tx','0deg');p.style.setProperty('--ty','0deg')})});});
  }
  var ws=document.querySelectorAll('.ws');
  if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.15});ws.forEach(function(w){io.observe(w)})}else ws.forEach(function(w){w.classList.add('in')});
  // 📲 Install: Android = the browser's own prompt; iPhone = 3 steps; inside the FB / Insta browser = open in Chrome / Safari first
  var dp=window.__gmInstall||null,b=document.getElementById('install');
  addEventListener('beforeinstallprompt',function(e){e.preventDefault();dp=e});
  // the browser's install event can come a few seconds after load: a tap before it waits for it (up to 3.5 s, still inside the tap)
  function waitDp(ms){return dp?Promise.resolve(dp):new Promise(function(r){var t=setTimeout(function(){r(dp)},ms);addEventListener('beforeinstallprompt',function(e){clearTimeout(t);dp=e;r(e)},{once:true})})}
  if(matchMedia('(display-mode: standalone)').matches)b.hidden=true;
  function sheet(t,items){var bg=document.createElement('div');bg.className='sheet-bg';bg.innerHTML='<div class="sheet" role="dialog" aria-modal="true"><b></b><ol></ol><button type="button">ঠিক আছে</button></div>';bg.querySelector('b').textContent=t;var ol=bg.querySelector('ol');items.forEach(function(x){var li=document.createElement('li');li.textContent=x;ol.appendChild(li)});bg.onclick=function(e){if(e.target===bg||e.target.tagName==='BUTTON')bg.remove()};document.body.appendChild(bg);bg.querySelector('button').focus()}
  b.onclick=function(){
    if(navigator.vibrate)navigator.vibrate(10);
    var ua=navigator.userAgent;
    if(/FBAN|FBAV|Instagram|Line\\/|; wv\\)/.test(ua))return sheet('আগে Chrome / Safari-তে খোলো',['ওপরের ⋮ বা ⋯ মেনুতে ট্যাপ করো','"Open in browser" বেছে নাও','তারপর আবার 📲 Install চাপো']);
    if(/iPhone|iPad|iPod/.test(ua))return sheet('iPhone-এ হোম স্ক্রিনে রাখো',['নিচের Share বাটনে (⬆️) ট্যাপ করো','"Add to Home Screen" বেছে নাও','ওপরে "Add" চাপো — ব্যস 👀']);
    b.disabled=true;waitDp(3500).then(function(e){b.disabled=false;
      if(e){dp=null;window.__gmInstall=null;e.prompt();return}
      (navigator.getInstalledRelatedApps?navigator.getInstalledRelatedApps().catch(function(){return[]}):Promise.resolve([])).then(function(a){
        if(a&&a.length)return sheet('অ্যাপ আগেই ইনস্টল করা আছে ✅',['হোম স্ক্রিন বা অ্যাপ লিস্ট থেকে অ্যাপটা খোলো']);
        sheet('হোম স্ক্রিনে রাখো',['ব্রাউজারের ⋮ মেনু খোলো','"Install app" / "Add to Home screen" বেছে নাও']);});});
  };
  if('serviceWorker' in navigator)addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})});
})();
</script>
</body>
</html>`;
}

module.exports = function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(page());
};
module.exports._page = page;
module.exports._phones = PHONES;   // (the ad images reuse these screens)
module.exports.BRAND = BRAND;
