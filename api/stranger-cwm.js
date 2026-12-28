// chatwithme-anonymously.parafree.app/ — the anonymous-link landing page (its own page, indexable; personal
// /<name> pages stay noindex). Mobile-first, Bangla with common English words. The brand is one constant (BRAND).
// "✨ নিজের লিংক বানাও" → the app makes the link at once (no sign-up), then the notification ask + Share to story / Copy for bio.
const BRAND = 'Stranger Chat BD';
const HOST = 'chatwithme-anonymously.parafree.app';
const SITE = 'https://stranger.parafree.app';
const URL_ = `https://${HOST}/`;
const MAKE = `${SITE}/app?own=landing`;
const TITLE = `Chat With Me Anonymously — বেনামে চ্যাট লিংক | ${BRAND}`;
const DESC = 'নিজের বেনামি চ্যাট লিংক বানাও, FB / Insta স্টোরি বা বায়োতে দাও। বন্ধুরা নাম না জানিয়ে লাইভ চ্যাট করবে বা মেসেজ রেখে যাবে — তুমি গেস করবে কে। ফ্রি, সাইন-আপ লাগবে না।';
const OG = `https://${HOST}/og/chat-with-me.png`;
const FAQ = [
  ['কেউ কি জানবে আমি কে?', 'না। তোমার লিংকে যে চ্যাট করে, তুমি তার নাম বা নম্বর দেখবে না — শুধু একটা বেনামি নাম। আর তুমি কারো লিংকে চ্যাট করলে সে-ও জানবে না তুমি কে, যদি না তুমি নিজে বলো।'],
  ['অফলাইনে থাকলে কী হবে?', 'চ্যাট সেভ থাকে, যতক্ষণ না তোমরা কেউ মুছে ফেলো। অফলাইনে থাকলে মেসেজ জমা থাকে, ফিরে এলে পাবে — নোটিফিকেশন চালু থাকলে সাথে সাথে জানবে। চাইলে কেউ মেসেজও রেখে যেতে পারে।'],
  ['ফ্রি?', 'হ্যাঁ, পুরোপুরি ফ্রি। সাইন-আপ, ইমেইল বা ফোন নম্বর লাগবে না।'],
];
const STEPS = [
  ['১', 'লিংক বানাও', 'এক ট্যাপে, সাইন-আপ ছাড়া', '/assets/cwm/step1.webp'],
  ['২', 'স্টোরি / বায়োতে দাও', 'FB, Insta, WhatsApp — যেখানে খুশি', '/assets/cwm/step2.webp'],
  ['৩', 'বেনামে চ্যাট আর মেসেজ', 'বন্ধুরা নাম না জানিয়ে লিখবে, তুমি গেস করবে 👀', '/assets/cwm/step3.webp'],
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function page() {
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: TITLE, description: DESC, url: URL_, inLanguage: 'bn-BD', isPartOf: { '@type': 'WebSite', name: BRAND, url: SITE + '/' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  return `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(TITLE)}</title>
<meta name="description" content="${esc(DESC)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${URL_}">
<meta name="theme-color" content="#3d28a0">
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(BRAND)}"><meta property="og:locale" content="bn_BD">
<meta property="og:title" content="${esc(TITLE)}"><meta property="og:description" content="${esc(DESC)}"><meta property="og:url" content="${URL_}">
<meta property="og:image" content="${OG}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="আমার সাথে বেনামে চ্যাট করো — ${esc(BRAND)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(TITLE)}"><meta name="twitter:description" content="${esc(DESC)}"><meta name="twitter:image" content="${OG}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>
:root{--ink:#1d1640;--mut:#5b567a;--bg:#faf8ff;--card:#fff;--line:#e8e3f7;--acc:#3d28a0}
*{box-sizing:border-box}html,body{margin:0}body{font-family:"Hind Siliguri","Noto Sans Bengali",system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:var(--bg);line-height:1.55;-webkit-text-size-adjust:100%}
a{color:var(--acc)}
.wrap{max-width:560px;margin:0 auto;padding:0 18px}
.hero{color:#fff;padding:28px 0 30px;background:radial-gradient(120% 80% at 100% 0%,#ff7aa2 0%,transparent 55%),linear-gradient(140deg,#5b3bd1 0%,#2d6a4f 100%)}
.brand{display:flex;align-items:center;gap:8px;font-weight:700;opacity:.95;margin-bottom:26px;text-decoration:none;color:#fff}
.brand svg{width:28px;height:28px}
h1{font-size:2.05rem;line-height:1.2;margin:0 0 14px;font-weight:800}
.lead{font-size:1.08rem;margin:0 0 24px;opacity:.96}
.make{display:flex;align-items:center;justify-content:center;width:100%;min-height:58px;border:0;border-radius:18px;background:#fff;color:var(--acc);font:inherit;font-size:1.22rem;font-weight:800;text-decoration:none;box-shadow:0 10px 28px rgba(0,0,0,.2)}
.make:active{transform:translateY(1px)}
.free{font-size:.92rem;margin:12px 0 0;text-align:center;opacity:.92}
h2{font-size:1.35rem;margin:30px 0 14px}
.steps{display:grid;gap:14px;margin:0;padding:0;list-style:none}
.step{display:flex;gap:14px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:12px}
.step img{width:92px;height:auto;aspect-ratio:375/520;object-fit:cover;object-position:top;border-radius:12px;border:1px solid var(--line);flex:none;background:#eee}
.step .n{display:inline-flex;width:28px;height:28px;border-radius:50%;background:var(--acc);color:#fff;align-items:center;justify-content:center;font-weight:800;margin-bottom:4px}
.step b{display:block;font-size:1.08rem}.step small{color:var(--mut);font-size:.92rem}
details{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:0 0 10px}
summary{cursor:pointer;font-weight:700;font-size:1.02rem}
details p{margin:8px 0 2px;color:var(--mut)}
.cta2{margin:26px 0 8px}.cta2 .make{background:var(--acc);color:#fff}
footer{padding:26px 0 36px;text-align:center;font-size:.95rem;color:var(--mut)}
footer a{font-weight:700}
@media (min-width:700px){h1{font-size:2.5rem}.hero{padding:44px 0}}
@media (prefers-color-scheme:dark){:root{--ink:#eeeaff;--mut:#b4aed3;--bg:#120f22;--card:#1c1833;--line:#2c2650;--acc:#a796ff}.cta2 .make{color:#120f22}}
</style>
</head>
<body>
<header class="hero"><div class="wrap">
  <a class="brand" href="${SITE}/" aria-label="${esc(BRAND)}"><svg viewBox="0 0 64 64" aria-hidden="true"><path fill="#4ADE9E" d="M8 10h30a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H22l-10 8v-8H8a6 6 0 0 1-6-6V16a6 6 0 0 1 6-6z"/><path fill="#FF6B6F" d="M30 24h26a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6h-2v8l-10-8H30a6 6 0 0 1-6-6V30a6 6 0 0 1 6-6z"/></svg><span>${esc(BRAND)}</span></a>
  <h1>আমার সাথে বেনামে চ্যাট করো</h1>
  <p class="lead">নিজের লিংক বানাও, FB / Insta স্টোরি বা বায়োতে দাও। বন্ধুরা নাম না জানিয়ে লাইভ চ্যাট করবে বা মেসেজ রেখে যাবে — তুমি গেস করবে কে 👀</p>
  <a class="make" id="make" href="${MAKE}">✨ নিজের লিংক বানাও</a>
  <p class="free">ফ্রি · সাইন-আপ লাগবে না</p>
</div></header>
<main class="wrap">
  <h2>৩টা ধাপ</h2>
  <ol class="steps">
${STEPS.map(([n, t, s, img]) => `    <li class="step"><img src="${img}" alt="${esc(t)}" width="92" height="128" loading="lazy" decoding="async"><div><span class="n">${n}</span><b>${esc(t)}</b><small>${esc(s)}</small></div></li>`).join('\n')}
  </ol>
  <h2>প্রশ্ন</h2>
${FAQ.map(([q, a]) => `  <details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
  <div class="cta2"><a class="make" href="${MAKE}">✨ নিজের লিংক বানাও</a></div>
</main>
<footer class="wrap"><a href="${SITE}/">অচেনা মানুষের সাথেও চ্যাট করো → stranger.parafree.app</a><br><small>${esc(BRAND)}</small></footer>
</body>
</html>`;
}

module.exports = function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(page());
};
module.exports._page = page;
module.exports.BRAND = BRAND;
