// Stranger — SEO Part 8 (29 December 2026): city pages, বেনামে চ্যাট, two guides, the /guides index and the /chat-guide hub.
// Honest copy only: there is NO city filter (matching is Bangladesh-wide or worldwide) and the pages say so; no
// made-up numbers; no "best / #1 / official"; no other service named (that is /alternatives only).
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const OL = (...a) => '<ol>' + a.map((x) => `<li>${x}</li>`).join('') + '</ol>';
const EN = (html) => `<div lang="en">${html}</div>`;
const UPDATED = '2026-12-29';

const pages = [
  {
    slug: 'dhaka-chat', bnFirst: true, updated: UPDATED,
    title: 'Dhaka chat — ঢাকার মানুষের সাথে অনলাইন চ্যাট, ফ্রি',
    description: 'ঢাকা চ্যাট: ঢাকাসহ সারা বাংলাদেশের অচেনা মানুষের সাথে ফ্রি বেনামি চ্যাট, সাইন-আপ ছাড়া। Dhaka chat online — random 1-to-1 chat, group chats, Add friend. Text only.',
    h1: 'ঢাকা চ্যাট — ঢাকার মানুষের সাথে অনলাইনে কথা বলো',
    intro: P(
      'জ্যামে বসে, হলের সিটে, অফিসের লাঞ্চ ব্রেকে বা রাত জেগে — ঢাকার অনেকেই এমন কারও সাথে একটু কথা বলতে চান, যাকে চেনেন না, যে বিচারও করবে না। <strong>Stranger</strong>-এ “চ্যাট শুরু করুন” চাপলে কয়েক সেকেন্ডে বাংলাদেশের একজন অচেনা মানুষের সাথে <strong>বেনামি চ্যাট</strong> শুরু হয় — নাম, নম্বর, ফেসবুক কিছুই লাগে না।',
      'একটা সৎ কথা আগেই বলি: Stranger-এ <strong>শহর বেছে নেওয়ার অপশন নেই</strong>। “শুধু বাংলাদেশ” বাছলে সারা দেশের মানুষের সাথে মেলানো হয় — আর মানুষের বড় একটা অংশ যেহেতু ঢাকায়, ঢাকার কারও সাথে দেখা হওয়াটা খুবই স্বাভাবিক। তবে কে কোথায় থাকে, সেটা অ্যাপ জানে না, দেখায়ও না।'),
    sections: [
      ['কীভাবে শুরু করবে', OL(
        'stranger.parafree.app খোলো, <strong>চ্যাট শুরু করুন</strong> চাপো, ১৮+ নিশ্চিত করো।',
        '“শুধু বাংলাদেশ” রেখে দাও — সরাসরি এলে এটাই আগে থেকে বাছা থাকে।',
        'চাইলে ইন্টারেস্ট দাও: ক্রিকেট, সিনেমা, পড়াশোনা, গান — একই পছন্দের মানুষকে আগে মেলানো হয়।',
        'কথা জমলে দুজনেই <strong>Add friend</strong>; না জমলে <strong>পরেরজন</strong>।')],
      ['ঢাকার আড্ডার বিষয়গুলো', P(
        'অচেনা মানুষের সাথে কথা শুরু করার সবচেয়ে সহজ উপায় হলো এমন বিষয়, যেটা দুজনেরই চেনা। ঢাকায় সেটা কম নেই: আজকের জ্যাম কেমন ছিল, মেট্রোরেলে প্রথম চড়ার অভিজ্ঞতা, কোন এলাকার ফুচকা বা কাচ্চি ভালো, বইমেলা, ভার্সিটির ভর্তি পরীক্ষা, নতুন চাকরির চাপ, বৃষ্টিতে রাস্তায় পানি। এসব দিয়ে শুরু করলে “হাই, কেমন আছো” থেকে অনেক তাড়াতাড়ি আলাপ জমে।') + UL(
        '“আজকে কতক্ষণ জ্যামে ছিলে? আমার রেকর্ড আড়াই ঘণ্টা 😅”',
        '“ঢাকায় সবচেয়ে প্রিয় খাবারের জায়গা কোনটা — এলাকা বললেই হবে, ঠিকানা না।”',
        '“পড়াশোনা না চাকরি? কোনটার চাপ বেশি এখন?”')],
      ['গ্রুপ চ্যাটে ঢাকার আড্ডা', P(
        'একজনের সাথে না, অনেকের সাথে গল্প করতে চাইলে <a href="group-chat">গ্রুপ চ্যাট</a> খোলো। <strong>Bangladesh</strong> গ্রুপে দেশের খবর আর আড্ডা, <strong>Study</strong>-তে পড়াশোনা, <strong>Cricket</strong>-এ খেলার দিন জমজমাট, আর <strong>Late Night</strong>-এ রাত জাগা মানুষ। গ্রুপে গত ২৪ ঘণ্টার মেসেজ দেখা যায়, তাই ঢুকেই বোঝা যায় কী নিয়ে কথা হচ্ছে। বন্ধুদের নিয়ে নিজের প্রাইভেট গ্রুপও বানানো যায় (২০ জন পর্যন্ত)।')],
      ['ঢাকায় অনলাইনে নিরাপদ থাকার কথা', UL(
        '<strong>নিজের এলাকা, বাসা, অফিস বা ভার্সিটির নাম</strong> অচেনা কাউকে বলবে না — শহরটা বড়, কিন্তু খুঁজে বের করা কঠিন নয়।',
        'অচেনা কারও সাথে চ্যাটে ফোন নম্বর, লিংক আর সোশ্যাল আইডি পাঠানোই যায় না — Add friend করার পরেই যায়।',
        'অনলাইনে পরিচিত কারও সাথে দেখা করতে চাইলে একা যেয়ো না, ভিড়ের জায়গায় দেখা করো, পরিবার বা বন্ধুকে জানিয়ে রাখো।',
        'কেউ টাকা, বিকাশ নম্বর, ছবি বা OTP চাইলে সঙ্গে সঙ্গে চ্যাট ছেড়ে রিপোর্ট করো।')],
      ['In English: Dhaka chat, honestly', EN(P(
        'Stranger is a free, anonymous text chat for Bangladesh. There is no city filter: with “Only Bangladesh” you are matched with people from across the country, and since so many people live in Dhaka you will often meet someone from the city — but the app never knows or shows where anyone is.',
        'Random 1-to-1 chats are end-to-end encrypted, contact details can’t be sent to strangers, and abuse is filtered in Bangla, English and Banglish. For a group conversation, the Bangladesh, Study, Cricket and Late Night group chats are open to everyone with no sign-up.'))],
      ['কেন সাইন-আপ নেই', P('ঢাকার ব্যস্ত জীবনে কেউ ফর্ম পূরণ করতে চায় না। Stranger-এ কোনো অ্যাকাউন্ট নেই: তোমার ব্রাউজার একটা মাস্ক আইডি পায় (যেমন <em>SilentTiger#4821</em>), সেটাই তোমার পরিচয়। পুরো অ্যাপ বাংলায়, শুধু টেক্সট — তাই মোবাইল ডেটায়ও হালকা চলে।')],
    ],
    faq: [
      ['শুধু ঢাকার মানুষের সাথে চ্যাট করা যায়?', 'না, শহর বাছার অপশন নেই। “শুধু বাংলাদেশ” বাছলে সারা দেশের মানুষের সাথে মেলানো হয় — ঢাকার মানুষও তার মধ্যে আছে।'],
      ['ঢাকা চ্যাট কি ফ্রি?', 'হ্যাঁ, পুরোপুরি ফ্রি, সাইন-আপ বা ফোন নম্বর লাগে না।'],
      ['Is there a Dhaka chat room?', 'There is no Dhaka-only group. The Bangladesh group chat and topic groups like Study or Late Night are where people from Dhaka and everywhere else talk.'],
      ['Can people see my location?', 'No. Stranger doesn’t show anyone’s location, city or area.'],
    ],
    related: ['chittagong-chat', 'random-chat-bangladesh', 'group-chat-bd', 'benami-chat'],
  },
  {
    slug: 'chittagong-chat', bnFirst: true, updated: UPDATED,
    title: 'Chittagong chat — চট্টগ্রামের মানুষের সাথে অনলাইন চ্যাট',
    description: 'চট্টগ্রাম চ্যাট: চাটগাঁইয়া, বাংলা বা বাংলিশে অচেনা মানুষের সাথে ফ্রি বেনামি চ্যাট, সাইন-আপ ছাড়া। Chittagong chat online — 1-to-1 and group chats. Text only.',
    h1: 'চট্টগ্রাম চ্যাট — চাটগাঁইয়া, বাংলা বা বাংলিশে আড্ডা',
    intro: P(
      'চট্টগ্রামের মানুষ আড্ডা ভালোবাসে — পতেঙ্গার বাতাসে, জিইসি মোড়ের চায়ের দোকানে, বা সিআরবির শিরীষতলায়। অনলাইনেও সেই আড্ডা চাইলে <strong>Stranger</strong> আছে: এক ট্যাপে অচেনা কারও সাথে <strong>বেনামি চ্যাট</strong>, নাম বা নম্বর ছাড়াই।',
      'সৎভাবে বলি: Stranger-এ শহর ধরে খোঁজার ব্যবস্থা নেই। “শুধু বাংলাদেশ” বাছলে সারা দেশের মানুষের সাথে মেলানো হয়, চট্টগ্রামের মানুষও তার মধ্যে। তুমি কোথায় থাকো, অ্যাপ সেটা দেখায় না।'),
    sections: [
      ['চাটগাঁইয়া ভাষায় লেখা যায়?', P(
        'অবশ্যই। Stranger-এ তুমি যেভাবে কথা বলো, সেভাবেই লিখতে পারো — চাটগাঁইয়া, প্রমিত বাংলা, বাংলিশ (যেমন “kita khobor”), বা ইংরেজি। অনেক সময় দেখা যায়, অপর পাশের মানুষটাও চট্টগ্রামের, আর “তুঁই হডে থাহো?” পড়ে হেসে ফেলে। তবে অন্য জেলার কেউ হলে একটু প্রমিত বাংলায় বুঝিয়ে দিও — আলাপ সহজ হবে।',
        'গালি আর বাজে শব্দ বাংলা, ইংরেজি আর বাংলিশে আটকানো হয়। আঞ্চলিক ভাষার মজা থাকুক, কিন্তু কাউকে অপমান করা যাবে না।')],
      ['কীভাবে শুরু করবে (৩ ধাপে)', OL(
        '<strong>চ্যাট শুরু করুন</strong> চাপো, ১৮+ নিশ্চিত করো, “শুধু বাংলাদেশ” রাখো।',
        'ইন্টারেস্ট দাও — যেমন ক্রিকেট বা ফুটবল (চট্টগ্রামে খেলার দিন মানেই উত্তেজনা), গান, পড়াশোনা।',
        'ভালো লাগলে দুজনেই Add friend, নইলে পরেরজন।')],
      ['আলাপ জমানোর আইডিয়া', UL(
        '“মেজবানের মাংস না কালাভুনা — কোনটা?” (তর্ক শুরু হবেই 😄)',
        '“সমুদ্র না পাহাড় — ছুটিতে কোনটা?”',
        '“শেষ কবে বৃষ্টিতে ভিজেছো?”',
        '“পড়াশোনা করছো, নাকি কাজ? কোন বিষয়?”',
        '“তোমার এলাকার সবচেয়ে প্রিয় খাবারটা কী?” — এলাকা জিজ্ঞেস করলেও নিজের ঠিকানা বলবে না।')],
      ['গ্রুপে আড্ডা আর গেম', P(
        'একসাথে অনেকজনের সাথে কথা বলতে চাইলে <a href="group-chat">গ্রুপ চ্যাট</a> আছে: Bangladesh, Cricket, Music, Movies, Study, Late Night আর আরও কয়েকটা। বন্ধুদের নিয়ে প্রাইভেট গ্রুপ বানিয়ে ভেতরে গেমও খেলা যায় — কী আঁকলাম, চোর পুলিশ, কে স্পাই?, লুডু আর কল ব্রিজ। গেমে শুধু পয়েন্ট, টাকা বা বাজির কিছু নেই।')],
      ['নিরাপদ থাকো', UL(
        'অচেনা মানুষকে বাসার এলাকা, কলেজ বা অফিসের নাম বলবে না।',
        'অচেনা কারও সাথে চ্যাটে ফোন নম্বর আর লিংক যায় না — নিজের নিরাপত্তার জন্যই।',
        'কেউ বিরক্ত করলে এক ট্যাপে ব্লক বা রিপোর্ট; তিনজন আলাদা মানুষ ২৪ ঘণ্টায় রিপোর্ট করলে সেই অ্যাকাউন্ট ২৪ ঘণ্টার জন্য বন্ধ হয়।',
        'অনলাইনে পরিচিত কারও সাথে দেখা করলে ভিড়ের জায়গায়, কাউকে জানিয়ে।')],
      ['In English: Chittagong chat', EN(P(
        'Stranger is a free, anonymous text chat for Bangladesh — type in Chittagonian, standard Bangla, Banglish or English. There is no city filter: “Only Bangladesh” matches you with people across the country, including Chattogram, and nobody’s location is shown.',
        'No sign-up, no phone number. Random 1-to-1 chats are end-to-end encrypted; group chats are open to everyone, and private groups for friends can play games like Ludo or Call Bridge for points only.'))],
      ['চট্টগ্রামের বাইরে থাকলেও', P('প্রবাসে থাকা চাটগাঁইয়া ভাই-বোনদের অনেকেই দেশের মানুষের সাথে কথা বলতে চান। বিদেশ থেকেও “শুধু বাংলাদেশ” বাছা যায় — তখন বাংলাদেশের মানুষের সাথেই মেলানো হয়। বিস্তারিত: <a href="chat-with-bangladeshi-abroad">প্রবাসীদের জন্য</a>।')],
      ['কম ডেটায়, যেকোনো ফোনে', P('পাহাড়ি এলাকা বা দ্বীপে নেট দুর্বল হলেও Stranger চলে, কারণ এটা শুধু টেক্সট — ছবি বা ভিডিও লোড হয় না। কোনো অ্যাপ নামাতে হয় না: Chrome বা যেকোনো ব্রাউজারে খোলো, চাইলে হোম স্ক্রিনে যোগ করে নাও। পুরোনো অ্যান্ড্রয়েড ফোনেও চলে। নেট কেটে গেলে “Stranger is reconnecting…” দেখায় আর ৩০ সেকেন্ড পর্যন্ত চ্যাটটা ধরে রাখে, যাতে একটু নেট গেলেই মানুষটা হারিয়ে না যায়। আর আলাপ ভালো লাগলে Add friend করে রাখলে পরে আবার কথা বলা যায়।')],
    ],
    faq: [
      ['শুধু চট্টগ্রামের মানুষের সাথে চ্যাট করা যায়?', 'না, শহর বাছার অপশন নেই। “শুধু বাংলাদেশ” বাছলে চট্টগ্রামসহ সারা দেশের মানুষের সাথে মেলানো হয়।'],
      ['চাটগাঁইয়া ভাষায় লিখলে সমস্যা হবে?', 'না। যেকোনো ভাষায় লেখা যায় — শুধু গালি আর বাজে কথা আটকে যায়।'],
      ['Is Chittagong chat free?', 'Yes. Stranger is free with no sign-up and no premium plan.'],
      ['Can I chat from abroad with people in Bangladesh?', 'Yes — choose “Only Bangladesh” from any country.'],
    ],
    related: ['dhaka-chat', 'bangla-chat-room', 'chat-with-bangladeshi-abroad', 'benami-chat'],
  },
  {
    slug: 'benami-chat', bnFirst: true, updated: UPDATED,
    title: 'বেনামে চ্যাট — benami chat, নাম ছাড়া কথা বলো | Stranger',
    description: 'বেনামে চ্যাট: নাম, নম্বর, ছবি ছাড়াই আগন্তুক বা অচেনা মানুষের সাথে কথা বলো। Benami / anonymous chat — what stays private and what doesn’t, honestly. Free.',
    h1: 'বেনামে চ্যাট — নাম ছাড়া মন খুলে কথা বলো',
    intro: P(
      'কিছু কথা চেনা মানুষকে বলা যায় না — পরীক্ষার ভয়, বাসার ঝামেলা, কারও প্রতি ভালো লাগা, বা নিছক একা লাগা। এমন সময় একজন <strong>আগন্তুক</strong> (aguntok) — যে তোমাকে চেনে না, তুমিও তাকে না — তার সাথে কথা বলাটা হালকা লাগে। <strong>বেনামে চ্যাট</strong> (Banglish-এ অনেকে লেখেন <em>benami chat</em> বা <em>benami kotha</em>) মানে ঠিক এটাই।',
      'Stranger-এ নাম, নম্বর, ইমেইল, ছবি — কিছুই লাগে না। তুমি পাও একটা মাস্ক আইডি আর অবতার। কিন্তু “বেনামি” কথাটার মানে কী, কোথায় এর সীমা — সেটা সৎভাবে জানা জরুরি। নিচে সেটাই বলা আছে।'),
    sections: [
      ['Stranger-এ কী কী বেনামি থাকে', UL(
        '<strong>তোমার পরিচয়:</strong> কোনো অ্যাকাউন্ট নেই। অন্যরা দেখে শুধু মাস্ক আইডি (যেমন <em>QuietRiver#1207</em>) আর অবতার।',
        '<strong>১-টু-১ চ্যাটের লেখা:</strong> র‍্যান্ডম আর বন্ধুদের চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড — ফোনেই তালাবদ্ধ, আমরাও পড়তে পারি না।',
        '<strong>ইতিহাস:</strong> র‍্যান্ডম চ্যাট সার্ভারে জমা হয় না; বন্ধুদের চ্যাট শুধু তোমার ফোনে থাকে।',
        '<strong>যোগাযোগের তথ্য:</strong> অচেনা কারও চ্যাটে ফোন নম্বর, লিংক, ইমেইল বা সোশ্যাল আইডি পাঠানোই যায় না — ভুল করে নিজের নম্বর দিয়ে ফেলারও ভয় নেই।')],
      ['আর কী বেনামি নয় — সৎ উত্তর', P(
        'কোনো অনলাইন সেবাই “পুরোপুরি বেনামি” নয়, আমরাও সেই দাবি করি না। অপব্যবহার ঠেকাতে সার্ভার তোমার ডিভাইস আইডি আর নেটওয়ার্ক ঠিকানার একটা একমুখী হ্যাশ (আসল ঠিকানা নয়) ব্যবহার করে — যেমন কাউকে ব্যান করার জন্য। কেউ রিপোর্ট করলে এবং নিজে চাইলে সাম্প্রতিক কয়েকটা মেসেজ রিপোর্টের সাথে পাঠায়, যা ৩০ দিন রাখা হয়। আর গ্রুপ চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড নয়; গ্রুপের মেসেজ ২৪ ঘণ্টা গ্রুপে থাকে।',
        'সবচেয়ে বড় কথা: তুমি নিজে যা লেখো, সেটাই তোমাকে চিনিয়ে দিতে পারে। স্কুলের নাম, এলাকা, পরিবারের কথা — এসব না লিখলেই তুমি সত্যিই বেনামি।')],
      ['বেনামে কথা বলার ৩টা উপায়', OL(
        '<strong>র‍্যান্ডম ১-টু-১ চ্যাট:</strong> “চ্যাট শুরু করুন” চাপো — একজন অচেনা মানুষ, শুধু তোমরা দুজন।',
        '<strong>গ্রুপ চ্যাট:</strong> বিষয় ধরে অনেকের সাথে আড্ডা, তবু নাম ছাড়া।',
        '<strong>Guess Me লিংক:</strong> নিজের একটা বেনামি চ্যাট লিংক বানিয়ে বায়ো বা স্টোরিতে দাও — বন্ধুরা নাম না জানিয়ে তোমাকে লিখবে, তুমি গেস করবে কে। দেখো <a href="https://guessme.parafree.app/anonymous-message-link">বেনামি মেসেজ লিংক</a>।')],
      ['মন খুলে কথা বলার জায়গা — কিন্তু একা নয়', P(
        'অনেকে একা লাগলে, রাতে ঘুম না এলে কথা বলতে আসেন। সেটা একদম ঠিক আছে। কিন্তু কেউ যদি খুব বেশি কষ্টে থাকে, নিজের ক্ষতির কথা ভাবে — তখন অচেনা মানুষের চেয়ে প্রশিক্ষিত কারও সাথে কথা বলা দরকার। “কান পেতে রই” বিনামূল্যে মানসিক সহায়তা দেয়, আর জরুরি হলে ৯৯৯-এ ফোন করো। Stranger-এ এমন শব্দ লিখলে অ্যাপ নিজেই এই তথ্য দেখায়।')],
      ['In English: benami (anonymous) chat, honestly', EN(P(
        '“Benami” means nameless. On Stranger you chat with no account, name, number or photo — only a Mask ID and an avatar. Random and friend 1-to-1 chats are end-to-end encrypted, random chats aren’t stored on the server, and contact details can’t be sent to strangers.',
        'What isn’t anonymous: to stop abuse the server uses your device ID and a one-way hash of your network address (never the address itself); a report can include recent messages if the reporter chooses (kept 30 days); group chats are not end-to-end encrypted. No online service is completely anonymous — and what you type yourself can identify you.'))],
      ['কিছু মানুষ যেভাবে খোঁজেন', P('ochena chat, ochena manusher sathe kotha, aguntok er sathe chat, stranger chat bd (অনেকে তাড়াহুড়োয় লেখেন strnage chat), benami chat, nam chara chat, anonymous chat bd — বানান যাই হোক, সবার মানে একই: নাম না জানিয়ে কারও সাথে কথা বলা। Stranger বাংলা, বাংলিশ আর ইংরেজি তিনটাই বোঝে।')],
    ],
    faq: [
      ['বেনামে চ্যাট কি সত্যিই বেনামি?', 'তোমার নাম, নম্বর বা ছবি কেউ দেখে না, ১-টু-১ চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড। তবে অপব্যবহার ঠেকাতে ডিভাইস আইডি আর নেটওয়ার্ক ঠিকানার হ্যাশ ব্যবহার হয় — কোনো সেবাই পুরোপুরি বেনামি নয়।'],
      ['আগন্তুকের সাথে কথা বলা কি নিরাপদ?', 'যোগাযোগের তথ্য পাঠানো যায় না, গালি আটকানো, আর এক ট্যাপে ব্লক/রিপোর্ট আছে। নিজের পরিচয়ের তথ্য না দিলেই সবচেয়ে নিরাপদ।'],
      ['What does benami chat mean?', 'Benami means nameless — chatting without giving your name, number or photo.'],
      ['Is benami chat free?', 'Yes. Stranger is free with no sign-up.'],
    ],
    related: ['anonymous-chat-bangladesh', 'ochena-chat', 'stay-anonymous-online-tips', 'chat-without-login'],
  },
  {
    slug: 'bangla-group-chat-rooms-guide', bnFirst: true, updated: UPDATED,
    title: 'Bangla group chat rooms — কীভাবে কাজ করে (গাইড)',
    description: 'বাংলা গ্রুপ চ্যাট রুম কীভাবে কাজ করে: পাবলিক গ্রুপ, প্রাইভেট গ্রুপ, স্লো মোড, মিউট, গেম আর নিয়ম। A plain guide to Bangla group chat rooms on Stranger.',
    h1: 'বাংলা গ্রুপ চ্যাট রুম — কীভাবে কাজ করে, একটা সহজ গাইড',
    intro: P(
      'একজনের সাথে নয়, অনেকের সাথে আড্ডা — সেটাই গ্রুপ চ্যাট। Stranger-এ সাইন-আপ ছাড়াই <strong>বাংলা গ্রুপ চ্যাট রুমে</strong> ঢোকা যায়। এই গাইডে ধাপে ধাপে: কোন গ্রুপ আছে, ভেতরে কী দেখবে, প্রাইভেট গ্রুপ কীভাবে বানাবে, আর কী নিয়ম মেনে চলতে হয়।'),
    sections: [
      ['পাবলিক গ্রুপগুলো', P('এখন এই গ্রুপগুলো সবার জন্য খোলা: <strong>Everyone, Bangladesh, Study, Cricket, Tech, Music, Movies, Gaming, Late Night</strong> আর <strong>Random</strong>। নিচের মেনু থেকে Groups খুলে যেকোনোটায় ট্যাপ করলেই ঢুকে যাবে। ঢুকেই গত ২৪ ঘণ্টার মেসেজ দেখা যায় — তাই কী নিয়ে কথা চলছে, বুঝে নিয়ে তারপর লেখা যায়। ২৪ ঘণ্টার পুরোনো মেসেজ আপনাআপনি মুছে যায়।')],
      ['ভেতরে কী কী আছে', UL(
        '<strong>রিপ্লাই আর মেনশন:</strong> কারও মেসেজে রিপ্লাই দাও বা নাম মেনশন করো — নোটিফিকেশন চালু থাকলে সে খবর পায়।',
        '<strong>ইমোজি রিঅ্যাকশন আর স্টিকার</strong> — ছবি, ভয়েস বা ভিডিও নেই, শুধু টেক্সট।',
        '<strong>স্লো মোড:</strong> ভিড় বেশি হলে প্রতিজনের মেসেজের মাঝে একটু বিরতি লাগে, যাতে চ্যাট পড়া যায়।',
        '<strong>মিউট:</strong> গ্রুপের নোটিফিকেশন বন্ধ রাখা যায়।',
        '<strong>রিপোর্ট:</strong> কোনো মেসেজ বা পুরো গ্রুপ রিপোর্ট করা যায়।')],
      ['প্রাইভেট গ্রুপ বানানো', OL(
        'Groups → নতুন গ্রুপ বানাও; নাম দাও (বাংলা নামও চলে)।',
        'অ্যাপ থেকেই বন্ধুদের ইনভাইট করো — ওরা “Join” বা “No thanks” চাপবে। লিংক দিয়েও ডাকা যায়।',
        'সর্বোচ্চ ২০ জন। মালিক অ্যাডমিন বানাতে, কাউকে সরাতে বা গ্রুপ মুছতে পারে।',
        '৩০ দিন কেউ কিছু না লিখলে গ্রুপ মুছে যায় (২৫ দিনে সতর্কবার্তা আসে), বা শেষ সদস্য বেরিয়ে গেলে।')],
      ['গ্রুপে গেম', P('গ্রুপে 🎮 চাপলে একসাথে খেলা যায়: <strong>কী আঁকলাম</strong> (একজন আঁকে, বাকিরা গেস করে), <strong>চোর পুলিশ</strong>, <strong>কে স্পাই?</strong>, <strong>লুডু</strong> আর <strong>কল ব্রিজ</strong>। জিতলে পয়েন্ট পাওয়া যায়, সাপ্তাহিক লিডারবোর্ডও আছে, আর রাত ১০–১১টা (বাংলাদেশ সময়) Game Night-এ পয়েন্ট দ্বিগুণ। শুধু পয়েন্ট — টাকা, বাজি বা কেনাবেচার কিছু নেই।')],
      ['গ্রুপের নিয়ম — সংক্ষেপে', UL(
        'গালি, হুমকি আর যৌন কথা বাংলা, ইংরেজি আর বাংলিশে আটকানো হয়।',
        'পাবলিক গ্রুপে লিংক, ফোন নম্বর আর সোশ্যাল আইডি যায় না।',
        'একই কথা বারবার পাঠালে (স্প্যাম) কিছুক্ষণের জন্য লেখা আটকে যায়।',
        'গ্রুপ চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড নয় — সার্ভারে ফিল্টার হয়। ব্যক্তিগত কথা ১-টু-১ চ্যাটে বলো।')],
      ['In English: how Bangla group chat rooms work', EN(P(
        'Stranger’s public group chats — Everyone, Bangladesh, Study, Cricket, Tech, Music, Movies, Gaming, Late Night and Random — need no sign-up. Newcomers see the last 24 hours; older messages are deleted. Replies, mentions, emoji reactions and stickers work; slow mode keeps busy groups readable, and you can mute or report.',
        'Private groups hold up to 20 people invited from the app, can play games (Ludo, Call Bridge and more) for points only, and are deleted after 30 quiet days. Group chats are filtered on the server and are not end-to-end encrypted.'))],
      ['নতুন গ্রুপে ঢুকে প্রথম মেসেজ', P('গ্রুপে ঢুকে সঙ্গে সঙ্গে “হাই সবাই” লিখলে অনেক সময় কেউ উত্তর দেয় না। আগে কয়েকটা মেসেজ পড়ে নাও, তারপর চলমান কথায় যোগ দাও — কারও মেসেজে রিপ্লাই দিয়ে একটা প্রশ্ন করলে উত্তর আসার সম্ভাবনা বেশি। Cricket গ্রুপে খেলার দিন স্কোর নিয়ে মন্তব্য, Study গ্রুপে কোনো বিষয়ে সাহায্য চাওয়া, Movies-এ সাম্প্রতিক কোনো সিনেমার কথা — বিষয়ের সাথে মিলিয়ে লিখলে আড্ডা জমে। কেউ বিরক্ত করলে তর্ক না করে মিউট, ব্লক বা রিপোর্ট করো।')],
    ],
    faq: [
      ['বাংলা গ্রুপ চ্যাটে ঢুকতে কি সাইন-আপ লাগে?', 'না। Groups খুলে যেকোনো পাবলিক গ্রুপে ট্যাপ করলেই হবে।'],
      ['প্রাইভেট গ্রুপে কতজন থাকতে পারে?', 'সর্বোচ্চ ২০ জন, অ্যাপ বা লিংক থেকে ইনভাইট করে।'],
      ['Are group chats saved?', 'Messages stay 24 hours inside the group, then they are deleted.'],
      ['Can I play games with strangers in a group?', 'Yes, in groups and topic groups — for points only, no money.'],
    ],
    related: ['group-chat-bd', 'bangla-chat-room', 'group-chat-with-strangers', 'dhaka-chat'],
  },
  {
    slug: 'stay-anonymous-online-tips', bnFirst: true, updated: UPDATED,
    title: 'Stay anonymous online — অনলাইনে বেনামি থাকার টিপস',
    description: 'অনলাইনে অচেনা মানুষের সাথে কথা বলার সময় কীভাবে বেনামি আর নিরাপদ থাকবে: ১০টা কাজের টিপস। Stay anonymous online — practical tips for Bangladesh.',
    h1: 'অনলাইনে বেনামি থাকার ১০টা কাজের টিপস',
    intro: P(
      'বেনামি চ্যাট অ্যাপ তোমার নাম চায় না — কিন্তু তুমি নিজেই অনেক সময় না বুঝে পরিচয় দিয়ে ফেলো। একটা স্কুলের নাম, একটা ছবি, একটা ইউজারনেম — এতেই অনেকে খুঁজে বের করে ফেলে। এই গাইডে দশটা সহজ অভ্যাস, যেগুলো যেকোনো অ্যাপে কাজে লাগে, শুধু Stranger-এ নয়।'),
    sections: [
      ['১–৩: যা বলবে না', OL(
        '<strong>পুরো নাম, এলাকা, স্কুল/ভার্সিটি বা অফিসের নাম</strong> — এই তিনটা একসাথে পেলে যে কাউকে খুঁজে পাওয়া যায়।',
        '<strong>ফোন নম্বর, বিকাশ/নগদ নম্বর আর OTP</strong> — OTP কেউ চাইলে সেটা প্রায় নিশ্চিতভাবে প্রতারণা।',
        '<strong>রোজকার রুটিন</strong> — “প্রতিদিন ৫টায় অমুক জায়গায় কোচিং” জাতীয় কথা।')],
      ['৪–৬: আলাদা পরিচয় রাখো', OL(
        'চ্যাট অ্যাপে নিজের আসল ইউজারনেম ব্যবহার কোরো না — অন্য সাইটে খুঁজলেই প্রোফাইল বেরিয়ে আসে। Stranger নিজেই একটা মাস্ক আইডি দেয়।',
        'নিজের ছবি পাঠিও না। ছবিতে মুখ ছাড়াও ইউনিফর্ম, দোকানের সাইনবোর্ড বা জানালার বাইরের দৃশ্য থেকে জায়গা চেনা যায়। (Stranger-এ অচেনাদের চ্যাটে ছবি পাঠানোই যায় না।)',
        'ফেসবুক বা ইনস্টাগ্রাম আইডি দিতে চাইলে আগে কয়েক দিন কথা বলে নাও — Stranger-এ সেটা Add friend করার পরেই সম্ভব।')],
      ['৭–৮: প্রতারণার চিহ্ন চেনো', UL(
        'খুব তাড়াতাড়ি ভালোবাসা বা বিশেষ সম্পর্কের কথা, তারপর হঠাৎ বিপদের গল্প আর টাকা চাওয়া।',
        '“প্রাইভেট ছবি দাও, নইলে…” — এটা ব্ল্যাকমেইল; কখনো রাজি হবে না, সঙ্গে সঙ্গে রিপোর্ট করো।',
        'বাইরের কোনো লিংক বা অ্যাপে যেতে বলা — Stranger-এ লিংক পাঠানো ব্লক থাকে এই কারণেই।',
        'চাকরি, লটারি বা বিদেশ যাওয়ার সুযোগের প্রস্তাব।')],
      ['৯–১০: দরকারে কী করবে', OL(
        '<strong>ব্লক আর রিপোর্ট</strong> করতে দ্বিধা কোরো না — কাউকে কারণ বলতে হয় না।',
        'অনলাইনে পরিচিত কারও সাথে দেখা করতে চাইলে ভিড়ের জায়গায়, দিনের বেলা, পরিবার বা বন্ধুকে জানিয়ে। কেউ ব্ল্যাকমেইল করলে প্রমাণ রেখে পুলিশের সাহায্য নাও (জরুরি হলে ৯৯৯)।')],
      ['Stranger নিজে কী করে', P('১-টু-১ চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড; অচেনা কারও সাথে ফোন নম্বর, লিংক, ইমেইল আর সোশ্যাল আইডি পাঠানো যায় না; গালি বাংলা, ইংরেজি ও বাংলিশে আটকানো; আর ২৪ ঘণ্টায় তিনজন আলাদা মানুষ রিপোর্ট করলে অ্যাকাউন্ট ২৪ ঘণ্টা বন্ধ। তবু কোনো অ্যাপ সব ঝুঁকি দূর করতে পারে না — ওপরের অভ্যাসগুলোই আসল সুরক্ষা। বিস্তারিত <a href="safety">নিরাপত্তা</a> আর <a href="how-to-talk-to-strangers-online-safely">অচেনা মানুষের সাথে নিরাপদে কথা বলার গাইড</a>-এ।')],
      ['In English: how to stay anonymous online', EN(P(
        'Anonymous apps don’t ask your name, but you can still give yourself away. Don’t share your full name, area and school or workplace together; never share phone numbers, mobile-wallet numbers or OTPs; don’t describe your daily routine; use a separate username; don’t send photos (backgrounds reveal places); and move to social accounts only after you trust someone.',
        'Learn the scam signs — fast romance then money, “send private photos or else”, outside links, job or lottery offers — and block and report without guilt. If you meet someone from online, do it in a busy public place and tell someone first.'))],
      ['বাবা-মা বা ছোট ভাইবোনের জন্য', P('পরিবারের কেউ অনলাইনে নতুন হলে এই টিপসগুলো তাদের সাথেও শেয়ার করো। বিশেষ করে মনে করিয়ে দাও: OTP কাউকে বলা যাবে না, অচেনা কারও পাঠানো লিংকে ক্লিক করা যাবে না, আর কেউ ভয় দেখালে লজ্জা না পেয়ে বাসায় জানাতে হবে। Stranger শুধু প্রাপ্তবয়স্কদের জন্য — কম বয়সী কেউ যেন ব্যবহার না করে, সেটাও খেয়াল রেখো। ব্ল্যাকমেইল বা হয়রানির শিকার হলে স্ক্রিনশট রেখে দেওয়া আর দ্রুত সাহায্য চাওয়াই সবচেয়ে কাজের।')],
    ],
    faq: [
      ['অনলাইনে কীভাবে বেনামি থাকব?', 'নিজের নাম, এলাকা, প্রতিষ্ঠান, নম্বর আর ছবি দিও না; আলাদা ইউজারনেম রাখো; বাইরের লিংকে যেয়ো না।'],
      ['কেউ ব্ল্যাকমেইল করলে কী করব?', 'কথা বা টাকা দিও না, প্রমাণ (স্ক্রিনশট) রাখো, রিপোর্ট আর ব্লক করো, পুলিশের সাহায্য নাও — জরুরি হলে ৯৯৯।'],
      ['Is any chat app completely anonymous?', 'No. Apps can reduce what they keep, but what you type yourself can still identify you.'],
      ['Does Stranger ask for my phone number?', 'No — and phone numbers can’t be sent in chats with strangers.'],
    ],
    related: ['how-to-talk-to-strangers-online-safely', 'benami-chat', 'anonymous-chat-bangladesh', 'chat-without-login'],
  },
];

// the /guides index and the /chat-guide hub link every page (filled in by the builder, which knows all titles)
const hubs = [
  {
    slug: 'guides', bnFirst: true, updated: UPDATED, noLlms: false, hub: 'guides',
    title: 'Stranger guides — অচেনা চ্যাট, বেনামি লিংক, গ্রুপ চ্যাট গাইড',
    description: 'Stranger-এর গাইড: অচেনা মানুষের সাথে নিরাপদে চ্যাট, ফেসবুক/ইনস্টাগ্রামে বেনামি মেসেজ লিংক, বাংলা গ্রুপ চ্যাট আর অনলাইনে বেনামি থাকার টিপস।',
    h1: 'গাইড — অচেনা চ্যাট, বেনামি লিংক আর গ্রুপ চ্যাট',
    intro: P('ছোট, কাজের গাইড — কীভাবে নিরাপদে অচেনা মানুষের সাথে কথা বলবে, কীভাবে নিজের বেনামি মেসেজ লিংক ব্যবহার করবে, আর গ্রুপ চ্যাট কীভাবে চলে। Short, practical guides in Bangla with an English summary on each page.'),
    sections: [],
    faq: [['গাইডগুলো কি ফ্রি?', 'হ্যাঁ, সব পড়া ফ্রি, আর Stranger ও Guess Me দুটোই ফ্রি।'], ['Are the guides in English too?', 'Each guide is written in Bangla first and has an English section.'], ['Who writes the guides?', 'ParaFree, the team that makes Stranger and Guess Me. Facts are checked against the app.']],
    related: ['chat-guide', 'how-to-talk-to-strangers-online-safely', 'stay-anonymous-online-tips', 'bangla-group-chat-rooms-guide'],
  },
  {
    slug: 'chat-guide', bnFirst: true, updated: UPDATED, hub: 'all',
    title: 'Chat guide — Stranger-এর সব পাতা এক জায়গায় (বাংলা চ্যাট গাইড)',
    description: 'এক পাতায় Stranger-এর সব গাইড আর পাতা: র‍্যান্ডম চ্যাট, বেনামে চ্যাট, গ্রুপ চ্যাট, শহর, বন্ধু বানানো আর Guess Me। Every Stranger page in one place.',
    h1: 'চ্যাট গাইড — সব পাতা এক জায়গায়',
    intro: P('কী খুঁজছ, সেই অনুযায়ী পাতা বেছে নাও। Everything about Stranger — random chat, anonymous chat, group chats, making friends and the Guess Me anonymous link — grouped by what you want to do.'),
    sections: [],
    faq: [['কোথা থেকে শুরু করব?', 'সরাসরি “চ্যাট শুরু করুন” চাপো — বাকি পাতাগুলো পরে পড়লেও চলবে।'], ['Where is the English home page?', 'The home page has both Bangla and English; most guides have an English section too.'], ['Is Stranger free?', 'Yes — free, no sign-up, no premium plan.']],
    related: ['guides', 'stranger-chat-bd', 'random-chat-bangladesh', 'benami-chat'],
  },
];

// guides that live on guessme.parafree.app (linked from /guides and /chat-guide)
const GM = [
  ['https://guessme.parafree.app/anonymous-message-link', 'বেনামি মেসেজ লিংক — কীভাবে কাজ করে'],
  ['https://guessme.parafree.app/anonymous-link-for-facebook', 'ফেসবুকে বেনামি চ্যাট লিংক'],
  ['https://guessme.parafree.app/anonymous-link-for-instagram-bio', 'ইনস্টাগ্রাম বায়োতে বেনামি লিংক'],
  ['https://guessme.parafree.app/anonymous-story-link', 'স্টোরিতে বেনামি লিংক'],
  ['https://guessme.parafree.app/send-anonymous-messages', 'বেনামে মেসেজ পাঠাও'],
];
// the /chat-guide groups (slugs; titles come from the pages)
const GROUPS = [
  ['অচেনা মানুষের সাথে চ্যাট · Stranger chat', ['stranger-chat-bd', 'stranger-bd', 'stranger-chat', 'chat-with-strangers-bangladesh', 'talk-to-strangers', 'talk-to-stranger-bangladesh', 'ochena-chat', 'chat-with-strangers', 'text-chat-with-strangers']],
  ['র‍্যান্ডম চ্যাট · Random chat', ['random-chat-bangladesh', 'random-chat-bd', 'random-chat-app-bangladesh', 'random-chat']],
  ['বেনামে, সাইন-আপ ছাড়া · Anonymous, no sign-up', ['benami-chat', 'anonymous-chat-bangladesh', 'anonymous-chat', 'chat-without-login', 'chat-without-registration', 'stranger-chat-without-login', 'anonymous-chat-no-signup']],
  ['গ্রুপ চ্যাট আর চ্যাট রুম · Group chats', ['group-chat-bd', 'bangla-chat-room', 'bd-chat-room', 'free-chat-rooms', 'group-chat-with-strangers', 'chat-rooms-without-registration', 'bangla-group-chat-rooms-guide']],
  ['শহর আর দেশ · Places', ['dhaka-chat', 'chittagong-chat', 'bangladeshi-chat-site', 'chat-with-bangladeshi-abroad', 'chat-with-strangers-india', 'chat-with-strangers-pakistan']],
  ['বন্ধু বানানো · Friends', ['make-friends-online', 'online-friends-bangladesh', 'keep-stranger-friend']],
  ['নিরাপত্তা আর গাইড · Safety & guides', ['how-to-talk-to-strangers-online-safely', 'stay-anonymous-online-tips', 'guides']],
  ['তুলনা · Comparisons', ['alternatives', 'two-strangers-alternative']],
  ['বিষয়ভিত্তিক গ্রুপ · Topic groups', ['chat/cricket', 'chat/movies', 'chat/music', 'chat/study', 'chat/gaming', 'chat/late-night']],
];
module.exports = { pages, hubs, GM, GROUPS };
