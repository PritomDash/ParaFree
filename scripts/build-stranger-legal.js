// Stranger — the legal pages, Bangla first with an English toggle (both languages are in the HTML, so both are crawlable):
//   stranger/privacy.html, stranger/terms.html, stranger/safety.html
// Plain, honest and short. Run: node scripts/build-stranger-legal.js
'use strict';
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..', 'stranger');
const SITE = 'https://stranger.parafree.app';
const FB = 'https://www.facebook.com/profile.php?id=61597740312551';
const MAIL = 'parafree.tool@gmail.com';
const UPDATED = { en: '25 December 2026', bn: '২৫ ডিসেম্বর ২০২৬' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const LOGO = '<svg width="26" height="26" viewBox="0 0 64 64" aria-hidden="true"><path d="M14 7h36a11 11 0 0 1 11 11v21a11 11 0 0 1-11 11H27l-12.5 9.5c-1 .8-2.5.1-2.5-1.2V50a11 11 0 0 1-9-10.8V18A11 11 0 0 1 14 7z" fill="#006A4E"/><circle cx="28.5" cy="28.5" r="11.5" fill="#F42A41"/></svg>';
const NAV = {
  bn: { stranger: 'Stranger', safety: 'নিরাপত্তা', terms: 'শর্তাবলি', privacy: 'গোপনীয়তা', follow: 'আমাদের ফলো করুন', updated: 'সর্বশেষ হালনাগাদ', toggle: 'English' },
  en: { stranger: 'Stranger', safety: 'Safety', terms: 'Terms', privacy: 'Privacy', follow: 'Follow us', updated: 'Last updated', toggle: 'বাংলা' },
};

const PAGES = {
  privacy: {
    title: { bn: 'গোপনীয়তা — Stranger by ParaFree', en: 'Privacy — Stranger by ParaFree' },
    description: 'What Stranger keeps: random chats not stored, friend chats only on your device, groups 24 h, reports 30 days. No account. We never sell your chats.',
    h1: { bn: 'গোপনীয়তা', en: 'Privacy' },
    bn: `
<p class="lead">Stranger যতটা সম্ভব কম তথ্য রাখে। কী রাখা হয়, কোথায় এবং কতদিন — সব এখানে।</p>
<p class="callout"><strong>আমরা কখনো আপনার চ্যাট বিক্রি করি না, আর কখনো AI ট্রেনিংয়ে ব্যবহার করি না।</strong></p>
<h2>অ্যাকাউন্ট নেই</h2>
<p>নাম, ইমেইল, ফোন নম্বর বা পাসওয়ার্ড — কিছুই লাগে না। প্রথমবার ব্যবহার করলে আপনার ব্রাউজার একটি র‍্যান্ডম <strong>ডিভাইস আইডি</strong> বানিয়ে নিজের কাছে রাখে। লিমিট, ব্লক আর ব্যান কাজ করে এটা দিয়েই। অন্যরা এটা কখনো দেখে না — তারা দেখে শুধু আপনার মাস্ক নাম আর অবতার।</p>
<h2>কোন চ্যাট কতদিন থাকে</h2>
<ul>
  <li><strong>র‍্যান্ডম ১-টু-১ চ্যাট:</strong> এন্ড-টু-এন্ড এনক্রিপ্টেড — আমাদের সার্ভার শুধু তালাবদ্ধ মেসেজ পৌঁছে দেয়, পড়তে পারে না। সংরক্ষণ হয় না; চ্যাট শেষ হলেই চাবিসহ মুছে যায়।</li>
  <li><strong>বন্ধুদের চ্যাট:</strong> এন্ড-টু-এন্ড এনক্রিপ্টেড, আর শুধু আপনার ডিভাইসে থাকে। সার্ভার শুধু পৌঁছে দেয়, রাখে না, পড়তেও পারে না।</li>
  <li><strong>গ্রুপ চ্যাট:</strong> এন্ড-টু-এন্ড এনক্রিপ্টেড নয়। ২৪ ঘণ্টা থাকে (নতুন সদস্যরা দেখতে পান), তারপর নিজে থেকেই মুছে যায়।</li>
  <li><strong>রিপোর্ট:</strong> ১-টু-১ চ্যাটে আপনি রাজি হলে তবেই শেষ ৩০টি মেসেজ রিপোর্টের সাথে যায়; গ্রুপে সেই গ্রুপের সাম্প্রতিক মেসেজ। রিভিউয়ের জন্য ৩০ দিন, তারপর মুছে যায়।</li>
  <li><strong>সেভ করা র‍্যান্ডম চ্যাট</strong> (আপনি চালু করলে): শুধু আপনার ডিভাইসে, ৭২ ঘণ্টা।</li>
</ul>
<h2>বন্ধুদের ভয়েস কল</h2>
<p>দুজনেই “কল চালু” করলে তবেই কল হয়। কল সরাসরি দুই ডিভাইসের মধ্যে যায় (এনক্রিপ্টেড)। আমাদের সার্ভার কোনো অডিও পায় না, রেকর্ডও করে না — শুধু কল সংযোগের ছোট বার্তাগুলো পৌঁছে দেয়।</p>
<h2>সার্ভারে যা রাখা হয়</h2>
<ul>
  <li>রিপোর্ট (কারণ আর সেই চ্যাটের মেসেজ) — ৩০ দিন।</li>
  <li>ব্যান — ডিভাইস আইডি আর নেটওয়ার্ক ঠিকানার এক-মুখী হ্যাশ (আসল ঠিকানা নয়), ব্যানের মেয়াদ পর্যন্ত।</li>
  <li>বন্ধু তালিকা, কল-অনুমতি আর সেটিংস — যতদিন আপনি ব্যবহার করেন।</li>
  <li>“আমার বেনামি লিংক” (শুধু চালু করলে): লিংক চালু না বন্ধ, আর এই মুহূর্তে কারা অপেক্ষায় আছেন। একই মানুষ যেন বারবার বিরক্ত করতে না পারেন, তাই আপনি “না” বললে তাঁর একটি কোড ২৪ ঘণ্টা রাখা হয়। আপনি না থাকলে শুধু জানানো হয় যে কেউ এসেছিলেন — কে, তা নয়।</li>
  <li>কতজন অনলাইন — শুধু সংখ্যা।</li>
</ul>
<h2>কুকি, অ্যানালিটিক্স ও বট-যাচাই</h2>
<p>ভিজিট আর কিছু ঘটনা (যেমন “চ্যাট শুরু”) গুনতে আমরা Google Analytics 4 ব্যবহার করি; এটি কুকি রাখে। এতে কখনো মেসেজ, মাস্ক নাম বা ডিভাইস আইডি যায় না। বট ঠেকাতে Cloudflare Turnstile একবার ব্রাউজার যাচাই করে। সেটিংস আর চ্যাট আপনার ব্রাউজারের লোকাল স্টোরেজে থাকে।</p>
<h2>কোথায় চলে</h2>
<p>ওয়েবসাইট Vercel-এ, চ্যাট Cloudflare-এ (ব্যস্ত থাকলে Oracle Cloud-এ আমাদের সার্ভারে)। সেবা দিতে এরা IP ঠিকানার মতো নেটওয়ার্ক তথ্য প্রসেস করে।</p>
<h2>আপনার নিয়ন্ত্রণ</h2>
<p>Me → “এই ডিভাইসের চ্যাট মুছুন” দিয়ে বন্ধু আর সেভ করা চ্যাট মুছতে পারেন। ব্রাউজারের সাইট ডেটা মুছলে নতুন ডিভাইস আইডি পাবেন। প্রশ্ন থাকলে ইমেইল করুন: <a href="mailto:${MAIL}?subject=Stranger%20privacy">${MAIL}</a></p>`,
    en: `
<p class="lead">Stranger keeps as little as possible. Here is exactly what is stored, where, and for how long.</p>
<p class="callout"><strong>We never sell your chats and never use them to train AI.</strong></p>
<h2>No account</h2>
<p>No name, email, phone number or password. On first use your browser makes a random <strong>device ID</strong> and keeps it locally; limits, blocks and bans work with it. Others never see it — they only see your Mask name and avatar.</p>
<h2>What is kept, and for how long</h2>
<ul>
  <li><strong>Random 1-to-1 chats:</strong> end-to-end encrypted — our server only passes on locked messages it can't read. Not stored; gone, with their keys, when the chat ends.</li>
  <li><strong>Friend chats:</strong> end-to-end encrypted and kept only on your device. Our server delivers them, keeps nothing and can't read them.</li>
  <li><strong>Group chats:</strong> not end-to-end encrypted. Kept 24 hours (so new members can read them), then deleted automatically.</li>
  <li><strong>Reported chats:</strong> for a 1-to-1 chat, the last 30 messages only if you agree to send them; for a group, its recent messages. Kept 30 days for review, then deleted.</li>
  <li><strong>Saved random chats</strong> (only if you turn it on): on your device only, 72 hours.</li>
</ul>
<h2>Friend voice calls</h2>
<p>Calls only work when both friends turned calls on. A call goes directly between the two devices (encrypted). Our server never receives or records audio — it only passes the short messages that set the call up.</p>
<h2>What our server keeps</h2>
<ul>
  <li>Reports (reason + that chat's messages) — 30 days.</li>
  <li>Bans — the device ID and a one-way hash of the network address (never the address itself), for the ban's length.</li>
  <li>Friend lists, call permissions and settings — while you use Stranger.</li>
  <li>“My anonymous link” (only if you turn it on): whether it is on, and who is waiting right now. When you say no to someone, a code for that device is kept for 24 hours so they can’t keep asking. If you were away, you are told that someone came by, never who.</li>
  <li>How many people are online — numbers only.</li>
</ul>
<h2>Cookies, analytics and the bot check</h2>
<p>We use Google Analytics 4 (which sets cookies) to count visits and a few events such as "chat started". These never include message text, Mask names or device IDs. Cloudflare Turnstile checks the browser once to keep bots out. Settings and chats on your device live in your browser's local storage.</p>
<h2>Where it runs</h2>
<p>The website runs on Vercel, chats on Cloudflare (and on our server in Oracle Cloud when Cloudflare is busy). These providers process network data such as IP addresses to deliver the service.</p>
<h2>Your choices</h2>
<p>Me → "Delete my chats on this device" removes friend and saved chats. Clearing the site's data in your browser gives you a new device ID. Questions: <a href="mailto:${MAIL}?subject=Stranger%20privacy">${MAIL}</a></p>`,
  },
  terms: {
    title: { bn: 'শর্তাবলি — Stranger by ParaFree', en: 'Terms — Stranger by ParaFree' },
    description: 'Stranger terms: 18+ only; no harassment, nudity, scams, hate or sharing others\' private info; we can block abusers; free and "as is".',
    h1: { bn: 'শর্তাবলি', en: 'Terms of use' },
    bn: `
<p class="lead">Stranger ব্যবহার করলে আপনি এই শর্তগুলো মেনে নিচ্ছেন। ছোট করে, সহজ করে:</p>
<h2>১. শুধু ১৮+</h2>
<p>আপনার বয়স অবশ্যই ১৮ বা তার বেশি। প্রথম চ্যাটের আগে “আমার বয়স ১৮+ এবং আমি শর্তাবলি মানছি” টিক দিয়ে আপনি সেটা নিশ্চিত করেন।</p>
<h2>২. যা করা যাবে না</h2>
<ul>
  <li>হয়রানি, হুমকি, বুলিং বা কারও ছদ্মবেশ ধরা;</li>
  <li>নগ্নতা বা যৌন কনটেন্ট — অপ্রাপ্তবয়স্ক জড়িত যেকোনো কিছু আমরা কর্তৃপক্ষকে জানাই;</li>
  <li>প্রতারণা, স্প্যাম, বিজ্ঞাপন বা টাকা চাওয়া;</li>
  <li>ঘৃণা ছড়ানো;</li>
  <li>অন্যের ব্যক্তিগত তথ্য (নাম্বার, ঠিকানা, ছবি) শেয়ার করা;</li>
  <li>বট বা স্ক্রিপ্ট দিয়ে চ্যাট করা, ফিল্টার বা ব্যান এড়ানোর চেষ্টা করা;</li>
  <li>অনুমতি ছাড়া কারও কল রেকর্ড করা।</li>
</ul>
<h2>৩. আমরা যা করতে পারি</h2>
<p>মেসেজ স্বয়ংক্রিয়ভাবে যাচাই হয়। নিয়ম ভাঙলে আমরা যেকোনো ডিভাইস ব্লক বা ব্যান করতে পারি — ২৪ ঘণ্টায় তিনজন আলাদা মানুষ রিপোর্ট করলে নিজে থেকেই সাময়িক বন্ধ হয়।</p>
<h2>৪. আপনার দায়িত্ব</h2>
<p>যা লিখবেন তার দায় আপনার। অপর পাশের মানুষটি অচেনা — কী শেয়ার করছেন, ভেবে করুন।</p>
<h2>৫. ফ্রি সেবা, “যেমন আছে”</h2>
<p>Stranger বিনামূল্যে, “যেমন আছে” ভিত্তিতে দেওয়া হয়। কখনো বন্ধ, ব্যস্ত বা পরিবর্তিত হতে পারে; আইন যতটুকু অনুমতি দেয়, এর জন্য ParaFree দায়ী নয়।</p>
<h2>৬. পরিবর্তন ও যোগাযোগ</h2>
<p>শর্ত বদলালে উপরের তারিখ বদলাবে। প্রশ্ন: <a href="mailto:${MAIL}?subject=Stranger">${MAIL}</a></p>`,
    en: `
<p class="lead">By using Stranger you agree to these terms. Short and plain:</p>
<h2>1. 18+ only</h2>
<p>You must be 18 or older. Before your first chat you confirm it by ticking "I'm 18+ and agree to the Terms".</p>
<h2>2. What you must not do</h2>
<ul>
  <li>harass, threaten, bully or impersonate anyone;</li>
  <li>post nudity or sexual content — anything involving minors is reported to the authorities;</li>
  <li>scam, spam, advertise or ask for money;</li>
  <li>spread hate;</li>
  <li>share other people's private information (numbers, addresses, photos);</li>
  <li>chat with bots or scripts, or try to get around the filters or bans;</li>
  <li>record anyone's call without their permission.</li>
</ul>
<h2>3. What we can do</h2>
<p>Messages are checked automatically. We can block or ban any device that breaks the rules — three reports from different people within 24 hours pause it automatically.</p>
<h2>4. Your responsibility</h2>
<p>You are responsible for what you send. The other person is a stranger — think about what you share.</p>
<h2>5. Free, "as is"</h2>
<p>Stranger is free and provided "as is". It may be unavailable, busy or changed at any time; to the extent the law allows, ParaFree is not liable for that.</p>
<h2>6. Changes and contact</h2>
<p>If these terms change, the date above changes. Questions: <a href="mailto:${MAIL}?subject=Stranger">${MAIL}</a></p>`,
  },
  safety: {
    title: { bn: 'নিরাপত্তা — Stranger by ParaFree', en: 'Safety — Stranger by ParaFree' },
    description: 'How to stay safe on Stranger: never share your number or social media, red flags to leave on, and how to report or block someone. What happens to a report.',
    h1: { bn: 'নিরাপদ থাকুন', en: 'Staying safe' },
    bn: `
<p class="lead">বেশিরভাগ মানুষ শুধু ভালো একটা আড্ডা চান। তবু নিজেকে সুরক্ষিত রাখুন:</p>
<h2>নিরাপত্তার টিপস</h2>
<ul>
  <li>নাম, নাম্বার বা ছবি না দিয়েও এখানে বন্ধু হওয়া যায়। 🎭</li>
  <li>সদ্য পরিচিত কাউকে কখনো নাম্বার, ঠিকানা বা সোশ্যাল মিডিয়া দেবেন না।</li>
  <li>টাকা, ছবি বা OTP চাইলে সে প্রতারক। চ্যাট ছেড়ে রিপোর্ট করুন।</li>
  <li>অস্বস্তি লাগলে “পরেরজন” চাপুন — কোনো কারণ বলার দরকার নেই।</li>
  <li>শুধু ১৮+। কাউকে কম বয়সী মনে হলে চ্যাট ছেড়ে রিপোর্ট করুন।</li>
  <li>অনলাইনের কারও সাথে একা দেখা করবেন না। বিপদে পড়লে ৯৯৯-এ ফোন করুন।</li>
</ul>
<h2>Stranger নিজে যা আটকায়</h2>
<ul>
  <li>র‍্যান্ডম আর পাবলিক গ্রুপ চ্যাটে ফোন নম্বর, লিংক, ইমেইল আর সোশ্যাল আইডি পাঠানো যায় না।</li>
  <li>গালি আর যৌন শব্দ — বাংলা, ইংরেজি আর বাংলিশে।</li>
  <li>একই মেসেজ বারবার আর খুব দ্রুত পাঠানো; বট।</li>
  <li>অচেনা কেউ কখনো কল করতে পারে না — কল শুধু বন্ধুদের মধ্যে, দুজনেই চালু করলে।</li>
</ul>
<h2>কীভাবে রিপোর্ট বা ব্লক করবেন</h2>
<ul>
  <li><strong>র‍্যান্ডম চ্যাটে:</strong> ⋮ → ⚑ রিপোর্ট, কারণ বেছে নিন। ⛔ ব্লক করলে সেই মানুষের সাথে আর ম্যাচ হবে না।</li>
  <li><strong>গ্রুপ চ্যাটে:</strong> মেসেজে ট্যাপ করে ⚑।</li>
  <li><strong>বন্ধুকে:</strong> বন্ধুর চ্যাটে ⋮ → রিপোর্ট বা ব্লক।</li>
  <li><strong>বট মনে হলে:</strong> রিপোর্টে “এটা একটা বট 🤖”।</li>
</ul>
<h2>রিপোর্টের পর কী হয়</h2>
<ul>
  <li>শুধু সেই চ্যাটের মেসেজ রিপোর্টের সাথে যায়, ৩০ দিন রাখা হয়।</li>
  <li>২৪ ঘণ্টায় তিনজন আলাদা মানুষ রিপোর্ট করলে সে নিজে থেকেই ২৪ ঘণ্টার জন্য বন্ধ হয়।</li>
  <li>যাকে রিপোর্ট করেছেন, সে জানতে পারে না কে করেছে।</li>
</ul>
<h2>যোগাযোগ</h2>
<p>জরুরি কিছু জানাতে ইমেইল করুন: <a href="mailto:${MAIL}?subject=Stranger%20safety">${MAIL}</a></p>`,
    en: `
<p class="lead">Most people just want a friendly chat. Still, protect yourself:</p>
<h2>Safety tips</h2>
<ul>
  <li>You can become friends here without ever sharing your name, number or photo. 🎭</li>
  <li>Never share your phone number, address or social media with someone you just met.</li>
  <li>Anyone asking for money, photos or OTP codes is a scammer. Leave and report.</li>
  <li>Someone making you uncomfortable? Tap Next — no explanation needed.</li>
  <li>18+ only. If someone seems younger, leave and report.</li>
  <li>Never meet anyone from the internet alone. In danger in Bangladesh? Call 999.</li>
</ul>
<h2>What Stranger blocks for you</h2>
<ul>
  <li>Phone numbers, links, emails and social IDs can't be sent in random or public group chats.</li>
  <li>Abusive and sexual words — in Bangla, English and Banglish.</li>
  <li>The same message again and again, flooding, and bots.</li>
  <li>Strangers can never call you — calls are only between friends who both turned them on.</li>
</ul>
<h2>How to report or block someone</h2>
<ul>
  <li><strong>Random chat:</strong> ⋮ → ⚑ Report and pick a reason. ⛔ Block means you won't be matched with them again.</li>
  <li><strong>Group chat:</strong> tap their message, then ⚑.</li>
  <li><strong>A friend:</strong> in the friend chat, ⋮ → Report or Block.</li>
  <li><strong>Looks like a bot?</strong> Report → "This is a bot 🤖".</li>
</ul>
<h2>What happens to a report</h2>
<ul>
  <li>Only that chat's messages go with the report, kept 30 days.</li>
  <li>Three reports from different people within 24 hours pause that person for 24 hours automatically.</li>
  <li>The person you reported is never told who reported them.</li>
</ul>
<h2>Contact</h2>
<p>Something urgent? Email <a href="mailto:${MAIL}?subject=Stranger%20safety">${MAIL}</a></p>`,
  },
};

function page(slug, p) {
  const others = ['safety', 'terms', 'privacy'].filter((x) => x !== slug);
  const section = (l) => `<section class="legal" lang="${l}" id="${l}"${l === 'en' ? ' hidden' : ''}>
<p class="crumbs"><a href="./">Stranger</a> › ${NAV[l][slug]}</p>
${l === 'bn' ? `<h1>${p.h1[l]}</h1>` : `<h2 class="h1">${p.h1[l]}</h2>`}
<p class="muted small">${NAV[l].updated}: ${UPDATED[l]}</p>
${p[l].trim()}
<p class="small muted">${others.map((o) => `<a href="${o}">${NAV[l][o]}</a>`).join(' · ')}</p>
</section>`;
  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title.bn)}</title>
<meta name="description" content="${esc(p.description)}">
<link rel="canonical" href="${SITE}/${slug}">
<meta property="og:title" content="${esc(p.title.en)}"><meta property="og:description" content="${esc(p.description)}"><meta property="og:url" content="${SITE}/${slug}"><meta property="og:image" content="${SITE}/og-stranger-bn.jpg">
<meta name="theme-color" content="#006A4E"><link rel="icon" href="icons/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/stranger.css">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Stranger', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: p.h1.en, item: `${SITE}/${slug}` }] })}</script>
<style>.legal h2.h1{font-size:2em;margin:.4em 0 .2em}.legal .callout{background:var(--surface2);border-radius:12px;padding:10px 14px}.lang-toggle{margin-left:auto;background:none;border:1px solid var(--border);color:var(--text);border-radius:999px;padding:5px 12px;font:inherit;font-size:14px;cursor:pointer}.top .wrap{display:flex;align-items:center}</style>
</head>
<body>
<header class="top"><div class="wrap"><a class="brand" href="./">${LOGO}Stranger <small>by ParaFree</small></a><button type="button" class="lang-toggle" id="langToggle" lang="en">English</button></div></header>
<main class="wrap prose">
${section('bn')}
${section('en')}
</main>
<footer class="foot"><div class="wrap"><div class="links"><a href="./" data-l="stranger">Stranger</a>${['safety', 'terms', 'privacy'].map((o) => `<a href="${o}" data-l="${o}">${NAV.bn[o]}</a>`).join('')}<a href="https://parafree.app/">ParaFree</a><a href="${FB}" rel="noopener" target="_blank" data-l="follow">${NAV.bn.follow}</a></div><p>© 2026 ParaFree</p></div></footer>
<script>
(function () {
  var NAV = ${JSON.stringify(NAV)};
  function set(l) {
    document.documentElement.lang = l;
    document.getElementById('bn').hidden = l !== 'bn'; document.getElementById('en').hidden = l !== 'en';
    var b = document.getElementById('langToggle'); b.textContent = NAV[l].toggle; b.lang = l === 'bn' ? 'en' : 'bn';
    document.querySelectorAll('[data-l]').forEach(function (a) { a.textContent = NAV[l][a.getAttribute('data-l')]; });
    try { localStorage.setItem('stranger_lang', l); } catch (e) {}
  }
  var l = 'bn'; try { l = localStorage.getItem('stranger_lang') === 'en' ? 'en' : 'bn'; } catch (e) {}
  if (l === 'en') set('en');
  document.getElementById('langToggle').addEventListener('click', function () { set(document.documentElement.lang === 'bn' ? 'en' : 'bn'); });
})();
</script>
</body>
</html>
`;
}
for (const [slug, p] of Object.entries(PAGES)) fs.writeFileSync(path.join(OUT, slug + '.html'), page(slug, p));
console.log('legal pages: privacy, terms, safety');
