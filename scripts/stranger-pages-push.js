// Stranger — SEO push (December 2026): Bangla-first keyword pages with an English section, plus Bangla openings for
// two existing pages. Honest copy only: facts must match the app; no "best / #1 / official"; no other service named
// (that is the /alternatives page only); no made-up numbers.
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const EN = (html) => `<div lang="en">${html}</div>`;

const pages = [
  {
    slug: 'chat-with-strangers-bangladesh', bnFirst: true,
    title: 'Chat with strangers in Bangladesh — free, no login',
    description: 'অচেনা মানুষের সাথে ফ্রি চ্যাট, লগইন ছাড়া। Chat with strangers in Bangladesh online, free: 1-to-1 random chat (end-to-end encrypted), group chats, Add friend. 18+.',
    h1: 'বাংলাদেশে অচেনা মানুষের সাথে চ্যাট — ফ্রি, লগইন ছাড়া',
    intro: P(
      'অচেনা কারও সাথে একটু কথা বলতে চান, কিন্তু ফোন নম্বর বা ফেসবুক দিতে চান না? <strong>Stranger</strong>-এ “চ্যাট শুরু করুন” চাপলেই কয়েক সেকেন্ডে বাংলাদেশের একজন অচেনা মানুষের সাথে কথা শুরু হয়। অ্যাকাউন্ট, ইমেইল, পাসওয়ার্ড — কিছুই লাগে না।',
      'এটা <strong>chat with strangers bangladesh online free</strong> খোঁজা মানুষদের জন্য বানানো: পুরো অ্যাপ বাংলায়, টাইপ করা যায় বাংলা, ইংরেজি বা বাংলিশে। সরাসরি এলে “শুধু বাংলাদেশ” আগে থেকেই বেছে রাখা থাকে।'),
    sections: [
      ['কীভাবে কাজ করে (৩ ধাপে)', '<ol><li><strong>চ্যাট শুরু করুন</strong> চাপুন, ১৮+ নিশ্চিত করুন।</li><li>যে মানুষটা আসবে তার সাথে কথা বলুন — ভালো না লাগলে <strong>পরেরজন</strong>।</li><li>আলাপ জমে গেলে দুজনেই <strong>Add friend</strong> চাপুন — পরে আবার কথা বলা যাবে, তবু নাম-নম্বর লাগবে না।</li></ol>'],
      ['কেন বাংলাদেশের মানুষ Stranger বেছে নেন', UL(
        '<strong>১-টু-১ চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড:</strong> মেসেজ আপনার ফোনেই তালাবদ্ধ হয়, শুধু অপর পাশের মানুষটা খুলতে পারেন — Stranger-ও পড়তে পারে না।',
        '<strong>কম ডেটা:</strong> শুধু টেক্সট, তাই ৩জি-তেও দ্রুত খোলে।',
        '<strong>কন্টাক্ট নিরাপদ:</strong> অচেনা কারো সাথে চ্যাটে ফোন নম্বর, লিংক বা সোশ্যাল আইডি পাঠানো যায় না — আগে Add friend করতে হয়।',
        '<strong>গ্রুপ চ্যাট:</strong> বাংলাদেশ, পড়াশোনা, খেলা, গান — বিষয় ধরে আড্ডা।',
        '<strong>বন্ধুদের ভয়েস কল:</strong> দুজনেই চালু করলে তবেই, অচেনা কেউ কখনো কল করতে পারে না।')],
      ['নিরাপত্তা আগে', P('শুধু ১৮+। গালি আর যৌন শব্দ বাংলা, ইংরেজি ও বাংলিশে আটকানো হয়, প্রতিটি চ্যাটে ব্লক আর রিপোর্ট আছে। কেউ টাকা, ছবি বা OTP চাইলে চ্যাট ছেড়ে রিপোর্ট করুন — আর অনলাইনের কারও সাথে একা দেখা করবেন না।')],
      ['In English: chat with strangers in Bangladesh, free', EN(P(
        'Stranger is a free, anonymous text chat for Bangladesh at stranger.parafree.app. Tap Start chatting and you are matched with a random person in a few seconds — <strong>stranger chat bd</strong> with no login, no phone number and no app store.',
        'Random 1-to-1 chats are end-to-end encrypted in your browser, so not even Stranger can read them; group chats are not end-to-end encrypted and are filtered on the server. If a chat goes well, both of you tap Add friend and you can talk again later — still without an account.',
        'It is free with no premium plan. The interface is Bangla and English, there is an “Only Bangladesh” option (the default when you come straight to the site) and a Worldwide option, and it works on any Android phone, iPhone or computer.') + UL(
        'Anonymous: a Mask ID such as SilentTiger#4821 instead of your name.',
        'Encrypted 1-to-1 chats; contact details can’t be sent to strangers.',
        'Topic group chats and private groups for friends.',
        'Friend voice calls only when both turn calls on.'))],
      ['ভালো আলাপের জন্য কয়েকটা টিপস', UL('ইন্টারেস্ট বেছে নিন (ক্রিকেট, গান, সিনেমা, পড়াশোনা) — একই পছন্দের মানুষের সাথে আগে মেলানো হয়।', '“হাই” না লিখে একটা প্রশ্ন দিয়ে শুরু করুন — যেমন আজকের খেলা বা প্রিয় গান।', 'আলাপ না জমলে বিব্রত হবেন না, “পরেরজন” চাপুন — কারণ বলতে হয় না।', 'ভালো লাগলে দেরি না করে Add friend — নেট চলে গেলেও মানুষটা হারাবে না।')],
      ['A few tips for a good chat', EN(P('Pick a couple of interests so you are matched with people who like the same things, open with a question instead of “hi”, and tap Next without guilt if it doesn’t click. When it does, add each other as friends early — then a network drop can’t make you lose the person.'))],
    ],
    faq: [
      ['বাংলাদেশে অচেনা মানুষের সাথে ফ্রি চ্যাট করব কীভাবে?', 'stranger.parafree.app খুলে “চ্যাট শুরু করুন” চাপুন, ১৮+ নিশ্চিত করুন। “শুধু বাংলাদেশ” আগে থেকেই বাছা থাকে। কোনো লগইন লাগে না।'],
      ['লগইন বা ফোন নম্বর লাগে?', 'না। নাম, নম্বর, ইমেইল কিছুই লাগে না — আপনার পরিচয় একটা মাস্ক আইডি আর অবতার।'],
      ['Is Stranger free?', 'Yes — free, with no premium plan and no card.'],
      ['Are my chats private?', 'Random 1-to-1 chats and friend chats are end-to-end encrypted, so not even Stranger can read them. Group chats are not end-to-end encrypted.'],
    ],
    related: ['keep-stranger-friend', 'stranger-chat-without-login', 'random-chat-app-bangladesh', 'bangla-chat-room'],
  },
  {
    slug: 'stranger-chat-without-login', bnFirst: true,
    title: 'অচেনা চ্যাট লগইন ছাড়া — Add friend without sign-up',
    description: 'অচেনা চ্যাট লগইন ছাড়া: সাইন-আপ নেই, নম্বর নেই। Stranger chat without login — chat, then Add friend without an account. Free, Bangla, 18+.',
    h1: 'অচেনা চ্যাট লগইন ছাড়া — সাইন-আপ ছাড়াই Add friend',
    intro: P(
      'বেশিরভাগ চ্যাট অ্যাপ প্রথমেই নম্বর, ইমেইল বা ফেসবুক লগইন চায়। <strong>Stranger</strong>-এ এসব কিছুই নেই — খুলুন, ১৮+ নিশ্চিত করুন, চ্যাট শুরু। আর মানুষটাকে ভালো লাগলে <strong>সাইন-আপ ছাড়াই Add friend</strong> করা যায়।',
      'প্রথমবার খুললে আপনার ব্রাউজার একটা র‍্যান্ডম ডিভাইস আইডি বানায়, আর আপনি পান একটা মাস্ক আইডি (যেমন <em>SilentTiger#4821</em>)। অন্যরা শুধু এই মাস্ক নাম আর অবতার দেখে।'),
    sections: [
      ['লগইন ছাড়া কী কী করা যায়', UL(
        'র‍্যান্ডম ১-টু-১ চ্যাট (এন্ড-টু-এন্ড এনক্রিপ্টেড)।',
        'বিষয়ভিত্তিক গ্রুপ চ্যাট আর বন্ধুদের নিয়ে প্রাইভেট গ্রুপ।',
        'দুজনেই চাইলে Add friend — পরে আবার কথা, তবু কোনো অ্যাকাউন্ট নয়।',
        'বন্ধুদের সাথে ভয়েস কল, দুজনেই চালু করলে।',
        'হোম স্ক্রিনে অ্যাপের মতো যোগ করা — প্লে স্টোর ছাড়াই।')],
      ['একটা সৎ কথা: বন্ধুরা এই ফোনের সাথে থাকে', P('অ্যাকাউন্ট নেই বলে আপনার বন্ধু তালিকা আর বন্ধুদের চ্যাট এই ফোন বা ব্রাউজারের সাথে যুক্ত। ব্রাউজারের সাইট ডেটা মুছলে বা নতুন ফোন নিলে নতুন মাস্ক আইডি হবে, আগের বন্ধুরা থাকবে না। তাই Stranger যে ব্রাউজারে ব্যবহার করেন, সেটার ডেটা না মোছাই ভালো — অথবা হোম স্ক্রিনে অ্যাপ হিসেবে যোগ করে নিন।')],
      ['কোনটা আটকানো, কোনটা খোলা', P('অচেনা কারো সাথে চ্যাটে ফোন নম্বর, লিংক, ইমেইল আর সোশ্যাল আইডি পাঠানো যায় না — নিজের নিরাপত্তার জন্যই। বন্ধু হয়ে গেলে বন্ধুর চ্যাটে এসব বাধা নেই। গালি আর যৌন শব্দ সব চ্যাটে আটকানো।')],
      ['In English: stranger chat without login', EN(P(
        'Stranger is a <strong>stranger chat without login</strong>: no sign-up, no phone number, no email, no social account. Your browser makes a random device ID on the first visit and you get a Mask ID instead of a name.',
        'The part people like most: after a good chat, both of you tap Add friend and you can keep talking later — without creating an account. Honestly, that also means your friends live on this phone or browser: clearing the site’s data or moving to a new phone starts you fresh with a new Mask ID.',
        'Random 1-to-1 chats and friend chats are end-to-end encrypted (not even Stranger can read them); group chats are not. Contact details can’t be sent to strangers — become friends first, then share freely.'))],
      ['কেন লগইন ছাড়া', P('লগইন মানেই কোথাও আপনার নম্বর, ইমেইল বা ফেসবুক জমা থাকা। অচেনা মানুষের সাথে আড্ডায় এসবের দরকার নেই। Stranger কম তথ্য রাখে: র‍্যান্ডম চ্যাট সার্ভারে জমা হয় না, বন্ধুদের চ্যাট শুধু আপনার ফোনে থাকে, আর আমরা কখনো চ্যাট বিক্রি করি না বা AI ট্রেনিংয়ে ব্যবহার করি না।')],
      ['Why no login at all', EN(P('A login always means your number, email or social account stored somewhere. A casual chat with strangers doesn’t need that. Stranger keeps as little as possible: random chats aren’t stored on the server, friend chats stay on your phone, and chats are never sold or used to train AI.'))],
    ],
    faq: [
      ['লগইন ছাড়া কি বন্ধু বানানো যায়?', 'হ্যাঁ। চ্যাটে দুজনেই Add friend চাপলে আপনারা বন্ধু — কোনো অ্যাকাউন্ট বা নম্বর লাগে না।'],
      ['ফোন বদলালে বন্ধুরা থাকবে?', 'না। অ্যাকাউন্ট নেই বলে বন্ধু তালিকা এই ফোন/ব্রাউজারের সাথে থাকে। সাইট ডেটা মুছলে বা নতুন ফোনে নতুন করে শুরু হবে।'],
      ['Do I need an account to add a friend?', 'No. Both people tap Add friend in the chat — that is all.'],
      ['Can strangers see my number?', 'No. Stranger never asks for it, and phone numbers can’t be sent in chats with strangers.'],
    ],
    related: ['keep-stranger-friend', 'chat-with-strangers-bangladesh', 'chat-without-login', 'random-chat-app-bangladesh'],
  },
  {
    slug: 'keep-stranger-friend', bnFirst: true,
    title: 'চ্যাট কেটে গেলে মানুষটাকে হারাবেন না — Add friend',
    description: 'চ্যাট কেটে গেলে মানুষটাকে হারাবেন না: Stranger-এ দুজনেই Add friend চাপলে আবার কথা বলা যায় — অ্যাকাউন্ট ছাড়াই। Keep a stranger as a friend, free.',
    h1: 'চ্যাট কেটে গেলে মানুষটাকে হারাবেন না',
    intro: P(
      'অচেনা চ্যাটের সবচেয়ে কষ্টের মুহূর্ত: দারুণ আলাপ চলছিল, হঠাৎ নেট চলে গেল বা ভুল করে “পরেরজন” চাপলেন — মানুষটা হারিয়ে গেল, আর কখনো খুঁজে পাওয়া যায় না।',
      '<strong>Stranger</strong>-এ এর তিনটা সমাধান আছে: ছোটখাটো নেট সমস্যায় চ্যাট নিজে থেকেই ফিরে আসে, চ্যাট শেষ হলে “আবার কথা বলুন” আছে, আর সবচেয়ে ভালো — আলাপ জমলে দুজনেই <strong>Add friend</strong> চাপুন।'),
    sections: [
      ['১. নেট চলে গেলে চ্যাট শেষ নয়', P('ফোন লক হলে, অ্যাপ বদলালে বা নেট কিছুক্ষণ না থাকলে চ্যাট সাথে সাথে শেষ হয় না। অপর পাশে দেখায় “Stranger আবার সংযোগ করছেন…”, আর ৩০ সেকেন্ডের মধ্যে ফিরলে একই চ্যাট চলতে থাকে। সেই সময়ে পাঠানো মেসেজও ফিরে এলে পৌঁছে যায়।')],
      ['২. শেষ হয়ে গেলে “আবার কথা বলুন”', P('কেউ চ্যাট ছেড়ে দিলেও শেষ স্ক্রিনে “আবার কথা বলুন” বোতাম থাকে। দুজনেই ৬০ সেকেন্ডের মধ্যে চাপলে একই মানুষের সাথে আবার চ্যাট শুরু হয় — নতুন এনক্রিপশন চাবি দিয়ে।')],
      ['৩. সবচেয়ে নিশ্চিত: Add friend', P('আলাপ ভালো লাগলে চ্যাটের মাথায় ব্যক্তি-আইকনটা চাপুন। অপর জন একই কাজ করলে আপনারা বন্ধু — তখন মাস্ক আইডি দেখা যায়, বন্ধুর তালিকায় মানুষটা থেকে যায়, পরে যখন খুশি মেসেজ করা যায়। কোনো অ্যাকাউন্ট, নম্বর বা ফেসবুক লাগে না। বন্ধুদের চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড আর শুধু আপনাদের ফোনে থাকে।') + UL('দুজনেই রাজি হলে তবেই বন্ধু — একতরফা নয়।', 'বন্ধু হলে কন্টাক্ট শেয়ারে বাধা নেই।', 'দুজনেই চালু করলে ভয়েস কলও করা যায়।', 'নোটিফিকেশন চালু রাখলে বন্ধুর মেসেজ এলে জানতে পারবেন।')],
      ['মনে রাখবেন', P('অ্যাকাউন্ট নেই বলে বন্ধুরা এই ফোন বা ব্রাউজারের সাথে যুক্ত — সাইট ডেটা মুছবেন না, আর চাইলে হোম স্ক্রিনে অ্যাপ হিসেবে যোগ করে নিন।')],
      ['In English: don’t lose the person when the chat drops', EN(P(
        'The worst moment in a stranger chat is losing someone you clicked with because the network dropped or you tapped Next by mistake. Stranger handles it three ways: a dropped connection comes back to the same chat within 30 seconds (the other side sees “reconnecting”), an ended chat offers “Talk again” for 60 seconds, and — the sure way — both of you tap <strong>Add friend</strong>.',
        'Add friend needs no account: once both agree, the person stays in your Friends list and you can message them any time. Friend chats are end-to-end encrypted and stored only on your devices. Because there is no account, friends are tied to this phone or browser — don’t clear the site’s data.'))],
      ['বন্ধু হওয়ার পর', UL('বন্ধুর তালিকায় অনলাইন থাকলে সবুজ বিন্দু দেখাবে।', 'নোটিফিকেশন চালু করলে বন্ধুর মেসেজ এলে জানাবে — মেসেজের লেখা নয়, শুধু কে লিখেছেন।', 'চাইলে বন্ধুকে মিউট, রিপোর্ট বা ব্লক করতে পারেন।')],
      ['After you become friends', EN(P('Your friend shows a green dot when online, notifications tell you who wrote (never the text — friend chats are end-to-end encrypted), and you can mute, report or block a friend at any time.'))],
    ],
    faq: [
      ['নেট চলে গেলে কি মানুষটা হারিয়ে যাবে?', 'না, যদি ৩০ সেকেন্ডের মধ্যে ফিরে আসেন — একই চ্যাট চলতে থাকে। নিশ্চিত থাকতে আগেই দুজনে Add friend করে নিন।'],
      ['Add friend করতে কি অ্যাকাউন্ট লাগে?', 'না। দুজনেই চ্যাটে Add friend চাপলেই হলো।'],
      ['Can I find someone again after the chat ended?', 'Only through “Talk again” (both within 60 seconds) or if you became friends. Stranger doesn’t keep random chats, so there is no search for past strangers.'],
      ['Will my friends move to a new phone?', 'No — without an account, friends stay with this phone or browser.'],
    ],
    related: ['stranger-chat-without-login', 'chat-with-strangers-bangladesh', 'make-friends-online', 'random-chat-app-bangladesh'],
  },
  {
    slug: 'random-chat-app-bangladesh', bnFirst: true,
    title: 'Random chat app Bangladesh — install without Play Store',
    description: 'র‍্যান্ডম চ্যাট অ্যাপ — প্লে স্টোর ছাড়াই ইনস্টল করুন: Android বা iPhone-এ Stranger হোম স্ক্রিনে যোগ করুন। Random chat app for Bangladesh, free, no login.',
    h1: 'র‍্যান্ডম চ্যাট অ্যাপ — প্লে স্টোর ছাড়াই ইনস্টল',
    intro: P(
      '<strong>Stranger</strong> একটা ওয়েব অ্যাপ: ব্রাউজারে খোলে, আবার চাইলে ফোনের হোম স্ক্রিনে আসল অ্যাপের মতো বসিয়ে নেওয়া যায় — প্লে স্টোর বা অ্যাপ স্টোর থেকে কিছু ডাউনলোড করতে হয় না। আকারে ছোট, তাই জায়গা আর ডেটা দুটোই কম লাগে।',
      'হোম স্ক্রিনে যোগ করলে Stranger নিজের জানালায় খোলে, আর নোটিফিকেশন চালু করলে বন্ধুর মেসেজ বা কল এলে জানতে পারবেন।'),
    sections: [
      ['Android-এ ইনস্টল', '<ol><li>Chrome-এ <strong>stranger.parafree.app</strong> খুলুন।</li><li>অ্যাপের ভেতরে “অ্যাপ ইনস্টল করুন” চাপুন — অথবা Chrome-এর ⋮ মেনু → <strong>Install app</strong> / <strong>Add to Home screen</strong>।</li><li>হোম স্ক্রিনের Stranger আইকন থেকে খুলুন।</li></ol>'],
      ['iPhone-এ ইনস্টল', '<ol><li>Safari-তে <strong>stranger.parafree.app</strong> খুলুন।</li><li>নিচের <strong>Share</strong> বোতাম → <strong>Add to Home Screen</strong>।</li><li>হোম স্ক্রিন থেকে খুলুন। iPhone-এ নোটিফিকেশন শুধু এভাবে হোম স্ক্রিন থেকে খুললেই কাজ করে।</li></ol>'],
      ['অ্যাপে যা পাবেন', UL(
        'র‍্যান্ডম ১-টু-১ চ্যাট — এন্ড-টু-এন্ড এনক্রিপ্টেড।',
        'বিষয়ভিত্তিক গ্রুপ চ্যাট আর প্রাইভেট গ্রুপ।',
        'সাইন-আপ ছাড়া Add friend, বন্ধুদের ভয়েস কল (দুজনেই চালু করলে)।',
        'বন্ধুর মেসেজ, অনুরোধ আর কলের নোটিফিকেশন।',
        'বাংলা ও ইংরেজি ইন্টারফেস, ডার্ক মোড।')],
      ['আসল অ্যাপ চেনার উপায়', P('Stranger-এর ঠিকানা শুধু <strong>stranger.parafree.app</strong>। অন্য কোনো সাইট বা APK ফাইল আমাদের নয় — অচেনা জায়গা থেকে APK নামাবেন না।')],
      ['In English: a random chat app for Bangladesh, no Play Store needed', EN(P(
        'Stranger is a progressive web app (PWA): it runs in the browser and can also be installed on your home screen like a normal app — no Play Store or App Store download. It is small, opens fast on mobile data and updates itself.',
        'On Android: open stranger.parafree.app in Chrome and tap “Install app” in Stranger, or Chrome menu → Install app. On iPhone: open it in Safari, tap Share → Add to Home Screen; on iPhone, notifications only work when Stranger is opened from the Home Screen.',
        'Inside: encrypted 1-to-1 random chat, topic group chats, Add friend without sign-up, friend voice calls when both turn them on, and notifications for friend messages and calls. The only address is stranger.parafree.app — don’t install APK files from other sites.'))],
      ['ওয়েব অ্যাপ কেন', P('প্লে স্টোরের অ্যাপের মতো বড় ডাউনলোড বা আপডেটের ঝামেলা নেই: খুললেই সর্বশেষ সংস্করণ, ফোনের জায়গা লাগে খুব কম, কম দামি ফোনেও চলে। কম্পিউটারেও একই অ্যাপ — Chrome বা Edge-এ ঠিকানাবারের ইনস্টল আইকন থেকে যোগ করা যায়।')],
      ['Why a web app', EN(P('No big download and no update hassle: every time you open it you get the latest version, it needs very little storage and runs on low-cost phones. The same app works on a computer — install it from the address bar in Chrome or Edge.'))],
    ],
    faq: [
      ['প্লে স্টোরে Stranger আছে?', 'না, দরকারও নেই। ব্রাউজার থেকেই হোম স্ক্রিনে অ্যাপ হিসেবে যোগ করা যায়।'],
      ['iPhone-এ নোটিফিকেশন পাব?', 'হ্যাঁ, যদি Share → Add to Home Screen করে হোম স্ক্রিন থেকে খোলেন (iOS 16.4 বা নতুন)।'],
      ['Is there an APK I should download?', 'No. Stranger is only at stranger.parafree.app — install it from there as a web app.'],
      ['Does the app cost anything?', 'No. It is free, with no premium plan.'],
      ['অ্যাপ মুছে ফেললে কী হবে?', 'হোম স্ক্রিনের আইকন মুছলেও ব্রাউজারের ডেটা থাকলে বন্ধুরা থাকে। ব্রাউজারের সাইট ডেটা মুছলে নতুন মাস্ক আইডি দিয়ে নতুন করে শুরু হয়, আগের বন্ধু তালিকা থাকে না।'],
      ['Does it work on a slow connection?', 'Yes. Stranger is text-first and small, so it opens and works on 3G and busy 4G. Voice calls with friends need a steadier connection; if a call can’t connect, try Wi-Fi.'],
    ],
    related: ['chat-with-strangers-bangladesh', 'keep-stranger-friend', 'stranger-chat-without-login', 'group-chat-with-strangers'],
  },
];

// Bangla openings for two existing pages (they become Bangla first; their English text follows)
const upgrades = {
  'group-chat-with-strangers': {
    title: 'অচেনা মানুষের সাথে গ্রুপ চ্যাট — Group chat with strangers',
    h1: 'অচেনা মানুষের সাথে গ্রুপ চ্যাট',
    heading: 'বাংলায়: অচেনা মানুষের সাথে গ্রুপ চ্যাট',
    html: P('একজনের সাথে নয়, অনেকের সাথে আড্ডা দিতে চাইলে Stranger-এর গ্রুপ চ্যাট: বাংলাদেশ, পড়াশোনা, প্রযুক্তি, গান, সিনেমা, গেমিং — বিষয় বেছে ঢুকে পড়ুন, লগইন ছাড়াই। বন্ধুদের নিয়ে নিজের প্রাইভেট গ্রুপও বানানো যায় (২০ জন পর্যন্ত)।',
      'গ্রুপের মেসেজ ২৪ ঘণ্টা থাকে, তারপর নিজে থেকেই মুছে যায়। মনে রাখবেন: গ্রুপ চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড নয় — সার্ভারে ফিল্টার হয়, পাবলিক গ্রুপে ফোন নম্বর বা লিংক পাঠানো যায় না।'),
  },
  'bangla-chat-room': {
    heading: 'বাংলায়: বাংলা চ্যাট রুম — আড্ডা',
    html: P('বাংলায় আড্ডা দেওয়ার জায়গা খুঁজছেন? Stranger-এর বাংলা চ্যাট রুমে বাংলা, ইংরেজি বা বাংলিশে লিখুন — বিষয় ধরে গ্রুপ, সাইন-আপ নেই, শুধু ১৮+। পছন্দের কাউকে পেলে দুজনেই Add friend করে আলাদা চ্যাটে যান — সেই চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড।'),
  },
};

module.exports = { pages, upgrades };
