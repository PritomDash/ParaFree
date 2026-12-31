// 👀 Guess Me guides on guessme.parafree.app (SEO Part 8): five pages, each for one search intent, Bangla first with an
// English section. Honest copy only: every fact matches the app (limits, storage, filters); no other service named, no
// made-up numbers, no "best / #1 / official". Built by scripts/build-guessme-pages.js.
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const OL = (...a) => '<ol>' + a.map((x) => `<li>${x}</li>`).join('') + '</ol>';
const EN = (html) => `<div lang="en">${html}</div>`;

const GUIDES = [
  {
    slug: 'anonymous-message-link',
    nav: 'বেনামি মেসেজ লিংক',
    title: 'Anonymous message link — বেনামি মেসেজ লিংক, free | Guess Me BD',
    description: 'নিজের বেনামি মেসেজ লিংক বানাও, এক ট্যাপে, সাইন-আপ ছাড়া। Friends chat with you or leave a message without their name — you guess who. Free anonymous chat link.',
    h1: 'বেনামি মেসেজ লিংক — বন্ধুরা নাম ছাড়া লিখবে, তুমি গেস করবে',
    intro: P(
      '<strong>Guess Me</strong> হলো তোমার নিজের একটা <strong>anonymous message link</strong> — যেমন <em>guessme.parafree.app/tumi</em>। লিংকটা বায়ো বা স্টোরিতে দিলে যে কেউ ট্যাপ করে তোমার সাথে বেনামে চ্যাট করতে পারে, আর তুমি অনলাইনে না থাকলে একটা বেনামি মেসেজ রেখে যেতে পারে।',
      'তুমি তার নাম, নম্বর বা প্রোফাইল দেখবে না — শুধু একটা মজার ছদ্মনাম, যেমন “বেনামি প্যাঁচা”। কে লিখছে, সেটা গেস করাটাই আসল মজা 👀।'),
    sections: [
      ['লিংকটা কীভাবে বানাবে (৩ ধাপে)', OL(
        '<a href="/app?own=guide">✨ নিজের লিংক বানাও</a> চাপো — অ্যাকাউন্ট, ইমেইল বা ফোন নম্বর লাগে না।',
        'একটা নাম বেছে নাও (৩–২০ অক্ষর: ইংরেজি ছোট হাতের অক্ষর, সংখ্যা, ডট বা আন্ডারস্কোর)। পরে ✏️ নাম বদলাও থেকে সপ্তাহে একবার বদলানো যায়।',
        '“Copy for bio” বা “Share to story” চাপো — বাকিটা বন্ধুরা করবে।')],
      ['যে লিংকে ট্যাপ করে, সে কী দেখে', P(
        'একটা ছোট পাতা: বড় করে লেখা “<em>তোমার-নাম</em>-এর সাথে বেনামে চ্যাট করো”, আর দুটো বোতাম — <strong>লাইভ চ্যাট শুরু করো</strong> আর <strong>মেসেজ রেখে যাও</strong>। তুমি অনলাইনে থাকলে তোমার কাছে রিকোয়েস্ট আসে; Accept করলেই চ্যাট শুরু। তুমি না থাকলে বা দুই মিনিটে উত্তর না দিলে ও একটা বেনামি মেসেজ রেখে যেতে পারে 💌।',
        'যে মেসেজ পাঠায়, সে নিজের নাম দেয় না, সাইন-আপও করে না। তোমার কাছে সে শুধু একটা ছদ্মনাম আর অবতার।')],
      ['তোমার ইনবক্সে কী থাকে', UL(
        '<strong>Chats</strong> — বেনামি লাইভ চ্যাটগুলো, যেখানে পরে আবার উত্তর দেওয়া যায়।',
        '<strong>Messages</strong> — অফলাইনে রেখে যাওয়া 💌 মেসেজ; চাইলে উত্তর দিয়ে চ্যাট শুরু করতে পারো।',
        '<strong>Requests</strong> — এই মুহূর্তে কেউ চ্যাট করতে চাইলে Accept বা Decline।',
        'প্রতিটা ট্যাবে না-পড়া সংখ্যা, আর নোটিফিকেশন চালু থাকলে ফোনে খবর — মেসেজের লেখা কখনো নোটিফিকেশনে দেখায় না।')],
      ['মেসেজ কোথায় থাকে — সৎ উত্তর', P(
        'চ্যাটগুলো সেভ থাকে <strong>তোমার ফোনেই</strong>। সার্ভার শুধু পৌঁছে দেওয়ার কাজ করে: তোমার ফোন মেসেজটা পেয়ে গেলে সার্ভারের কপি মুছে যায়, আর না পেলেও সর্বোচ্চ ৪ দিন পর মুছে যায়। চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড — চাবি থাকে তোমাদের ফোনে, আমাদের সার্ভার পড়তে পারে না। রেখে যাওয়া 💌 মেসেজও এন্ড-টু-এন্ড এনক্রিপ্টেড: যে লেখে তার ফোনেই মেসেজটা লিংকের মালিকের চাবি দিয়ে লক হয়, সার্ভারে শুধু লক করা মেসেজ থাকে (৩০ দিন)। খারাপ শব্দ আর নম্বর/লিংক ফোনেই চেক হয়। রিপোর্ট করলে শুধু সেই মেসেজের লেখাটা তোমার ফোন আমাদের পাঠায়।',
        'ব্রাউজারের ডেটা মুছলে ফোনে রাখা চ্যাটও মুছে যায় — তাই Me থেকে মাঝে মাঝে <strong>⬇ Export chats</strong> করে রাখা ভালো। ৭ দিন অ্যাপ না খুললে লিংকের নাম ছেড়ে দেওয়া হয়, যাতে পুরোনো লিংক অন্য কারও হাতে না যায়।')],
      ['বাজে মেসেজ আটকানোর ব্যবস্থা', UL(
        'ফোন নম্বর, লিংক, ইমেইল আর সোশ্যাল আইডি পাঠানো যায় না।',
        'গালি আর যৌন শব্দ বাংলা, ইংরেজি ও বাংলিশে আটকানো হয়।',
        'একজন একটা লিংকে দিনে ৩টার বেশি মেসেজ রাখতে পারে না, আর এক ঘণ্টায় সব মিলিয়ে ১০টা।',
        'প্রতিটা চ্যাট আর মেসেজে এক ট্যাপে ব্লক বা রিপোর্ট।')],
      ['In English: what an anonymous message link is', EN(P(
        'Guess Me gives you a personal <strong>anonymous chat link</strong> on guessme.parafree.app. Put it in your Facebook or Instagram bio or story; anyone who taps it can start a live anonymous chat with you, or leave an anonymous message when you are offline. You never see their name or number — only a fun alias — so you get to guess who it is.',
        'It is free and needs no sign-up on either side. Chats are saved on your phone; the server only relays them and deletes its copy once your phone has it (at most 4 days). Phone numbers, links and abuse are blocked, and every chat has Block and Report.'))],
      ['এমন লিংক দিয়ে কী করা যায় — কয়েকটা আইডিয়া', UL(
        'স্টোরিতে “আমার সম্পর্কে একটা সত্যি কথা বলো” লিখে লিংক দাও।',
        'বায়োতে রেখে দাও — পুরোনো বন্ধুরাও হঠাৎ লিখবে।',
        'জন্মদিনে “বেনামে একটা উইশ পাঠাও” — মজার উত্তর আসে।',
        'ক্লাস বা অফিসের গ্রুপে “আমাকে নিয়ে প্রথম ধারণা কী ছিল?”')],
    ],
    faq: [
      ['বেনামি মেসেজ লিংক কি ফ্রি?', 'হ্যাঁ, পুরোপুরি ফ্রি। কোনো প্রিমিয়াম প্ল্যান নেই, সাইন-আপ লাগে না।'],
      ['যে মেসেজ পাঠায়, তার নাম কি আমি দেখতে পাব?', 'না। তুমি শুধু একটা ছদ্মনাম দেখবে। কে লিখছে সেটা গেস করাটাই Guess Me-র মজা।'],
      ['How do I get an anonymous message link?', 'Tap “Make my link” on guessme.parafree.app, choose a name and copy it to your bio or story. No account needed.'],
      ['Can I change my link name?', 'Yes, once a week from ✏️ Change name. Old links stop working after a change.'],
    ],
    related: ['send-anonymous-messages', 'anonymous-story-link', 'instagram-bio-link', 'anonymous-link-for-facebook'],
  },
  {
    slug: 'send-anonymous-messages',
    nav: 'বেনামে মেসেজ পাঠাও',
    title: 'Send anonymous messages — বেনামে মেসেজ পাঠাও, নাম ছাড়া | Guess Me BD',
    description: 'কারও Guess Me লিংক পেয়েছ? নাম না জানিয়ে বেনামে মেসেজ পাঠাও বা লাইভ চ্যাট করো। How to send anonymous messages, what they see and the few rules. Free.',
    h1: 'বেনামে মেসেজ পাঠাও — নাম না জানিয়ে মনের কথা',
    intro: P(
      'বন্ধুর স্টোরি বা বায়োতে একটা <strong>guessme.parafree.app/…</strong> লিংক দেখেছ? ট্যাপ করলেই তুমি ওর সাথে <strong>বেনামে কথা বলতে</strong> পারো — তোমার নাম, নম্বর বা প্রোফাইল ও দেখবে না। এই পাতায় সহজ ভাষায়: কীভাবে পাঠাবে, ও কী দেখে, আর কোন কয়েকটা নিয়ম আছে।'),
    sections: [
      ['কীভাবে পাঠাবে', OL(
        'লিংকে ট্যাপ করো — অ্যাপ নামাতে হয় না, সাইন-আপও না।',
        '<strong>লাইভ চ্যাট শুরু করো</strong> চাপলে ওর কাছে রিকোয়েস্ট যায়; ও Accept করলেই চ্যাট।',
        'ও অনলাইনে না থাকলে বা দুই মিনিটে উত্তর না এলে <strong>মেসেজ রেখে যাও</strong> — একটা ছোট বেনামি মেসেজ 💌।',
        'পাঠানো হলে “মেসেজ পাঠানো হয়েছে ✅” দেখাবে।')],
      ['ও আসলে কী দেখে', P(
        'তোমার জায়গায় ও দেখে একটা ছদ্মনাম (যেমন “বেনামি প্যাঁচা”) আর একটা অবতার। তোমার ফোন নম্বর, ফেসবুক, ইনস্টাগ্রাম বা আসল নাম কোথাও যায় না। তবে মনে রেখো — লেখার ধরন, ইনসাইড জোক বা এমন কোনো তথ্য যেটা শুধু তুমিই জানো, সেটা লিখলে ও ঠিকই গেস করে ফেলতে পারে 😄। নিজে না চাইলে এমন সূত্র দিও না।')],
      ['কয়েকটা নিয়ম (সবার ভালোর জন্য)', UL(
        'একটা লিংকে দিনে সর্বোচ্চ ৩টা মেসেজ, আর এক ঘণ্টায় সব লিংক মিলিয়ে ১০টা।',
        'একবারে একটাই চ্যাট রিকোয়েস্ট অপেক্ষায় থাকতে পারে।',
        'ফোন নম্বর, লিংক, ইমেইল বা সোশ্যাল আইডি পাঠানো যায় না।',
        'গালি, হুমকি বা যৌন কথা আটকে যায় — আর ও এক ট্যাপে ব্লক বা রিপোর্ট করতে পারে।',
        'নতুন ফোন থেকে প্রথম মেসেজের আগে কয়েক সেকেন্ড অপেক্ষা করতে হয় — স্প্যাম ঠেকাতে।')],
      ['কী লিখবে? কয়েকটা ভালো শুরু', UL(
        '“তোমার একটা অভ্যাস আমার খুব ভালো লাগে — গেস করো কোনটা?”',
        '“স্কুলের একটা দিনের কথা মনে পড়ল, তুমিও ছিলে।”',
        '“তোমাকে প্রথম দেখে যা ভেবেছিলাম, এখন একদম উল্টো লাগে।”',
        '“একটা প্রশ্ন: তোমার প্রিয় গান কোনটা?”') + P('বেনামি থাকা মানে যা খুশি বলা নয় — এমন কিছু লিখো যেটা নাম দিয়েও বলতে পারতে, শুধু একটু সাহস কম ছিল।')],
      ['উত্তর এলে', P(
        'তুমি লাইভ চ্যাট করলে সেটা তোমার Chats-এ সেভ থাকে — ও পরে উত্তর দিলে তুমি দেখতে পাবে, নোটিফিকেশন চালু থাকলে খবরও পাবে। রেখে যাওয়া মেসেজের উত্তর দিলে তোমার কাছে চ্যাটের রিকোয়েস্ট আসে। তখনও তুমি বেনামি থাকো।')],
      ['In English: how to send an anonymous message', EN(P(
        'Got someone’s Guess Me link? Tap it — no app and no sign-up — and choose <strong>Start live chat</strong> (they accept the request) or <strong>Leave a message</strong> when they are offline. They see only an alias and an avatar, never your name, number or profile.',
        'A few limits keep it friendly: 3 messages per link per day, 10 per hour overall, one waiting chat request at a time; phone numbers, links and abuse are blocked, and they can block or report in one tap. Write something you would be fine saying with your name on it — just with a little less courage needed.'))],
      ['এবার নিজেরটা বানাও 👀', P('পাঠানোর পরেই তুমি এক ট্যাপে নিজের লিংক বানাতে পারো — দেখো, তোমাকে নিয়ে বন্ধুরা কী ভাবে। <a href="/app?own=guide">✨ নিজের লিংক বানাও</a>')],
      ['মন খারাপ থাকলে', P('কারও মেসেজ পড়ে বা লিখতে গিয়ে খুব মন খারাপ লাগলে একা থেকো না — “কান পেতে রই” বিনামূল্যে মানসিক সহায়তা দেয়, আর জরুরি হলে ৯৯৯-এ ফোন করো।')],
    ],
    faq: [
      ['বেনামে মেসেজ পাঠালে কি ও আমার নাম জানবে?', 'না। ও শুধু একটা ছদ্মনাম দেখে। তবে লেখায় এমন সূত্র দিলে ও গেস করে ফেলতে পারে।'],
      ['মেসেজ পাঠাতে কি অ্যাকাউন্ট লাগে?', 'না। লিংকে ট্যাপ করলেই পাঠানো যায় — কোনো সাইন-আপ, ইমেইল বা নম্বর লাগে না।'],
      ['How many anonymous messages can I send?', 'Up to 3 per link per day and 10 per hour in total.'],
      ['Can I send photos?', 'No. Guess Me is text only.'],
    ],
    related: ['anonymous-message-link', 'anonymous-story-link', 'anonymous-link-for-facebook', 'instagram-bio-link'],
  },
  {
    slug: 'anonymous-story-link',
    nav: 'স্টোরি লিংক',
    title: 'Anonymous story link — স্টোরিতে বেনামি চ্যাট লিংক | Guess Me BD',
    description: 'FB বা Insta স্টোরিতে বেনামি চ্যাট লিংক দাও: এক ট্যাপে 9:16 স্টোরি কার্ড, লিংক স্টিকার, ক্যাপশন আইডিয়া। Put an anonymous story link on your story, free.',
    h1: 'স্টোরিতে বেনামি চ্যাট লিংক — এক ট্যাপে স্টোরি কার্ড',
    intro: P(
      'বায়োর লিংক মানুষ ভুলে যায়, কিন্তু <strong>স্টোরি</strong> সবাই দেখে। তাই বেশিরভাগ বেনামি মেসেজ আসে স্টোরি থেকে। Guess Me-তে <strong>Share to story</strong> চাপলে একটা রেডি 9:16 স্টোরি কার্ড তৈরি হয় — তোমার লিংক, “আমার সাথে বেনামে চ্যাট করো” লেখা, আর বন্ধুদের ট্যাপ করার জায়গা।'),
    sections: [
      ['স্টোরি কার্ড কীভাবে বানাবে', OL(
        '<a href="/app?own=guide">নিজের লিংক বানাও</a> (আগে থেকেই থাকলে Guess Me ট্যাবে যাও)।',
        '<strong>📸 Share to story</strong> চাপো — ফোন জানতে চাইবে কোন অ্যাপে পাঠাবে; ফেসবুক বা ইনস্টাগ্রাম বেছে নাও।',
        'ফোন সরাসরি পাঠাতে না দিলে কার্ডটা সেভ হয় — তখন স্টোরি খুলে গ্যালারি থেকে ছবিটা নাও।',
        'এবার <strong>লিংক স্টিকার</strong> যোগ করো (নিচে দেখো) — যাতে বন্ধুরা ট্যাপ করেই লিখতে পারে।')],
      ['লিংক স্টিকার যোগ করা', P(
        'ফেসবুক আর ইনস্টাগ্রাম দুটো অ্যাপেই স্টোরি এডিট করার সময় স্টিকার আইকনে একটা <strong>Link</strong> স্টিকার থাকে (অ্যাপের ভার্সন অনুযায়ী জায়গা একটু আলাদা হতে পারে)। সেখানে তোমার Guess Me লিংকটা পেস্ট করো — লিংক কপি করতে Guess Me-তে <strong>Copy</strong> চাপো। স্টিকারটা কার্ডের লাল লিংক-পিলের ওপর বসালে দেখতে সুন্দর লাগে।',
        'লিংক স্টিকার না পেলে চিন্তা নেই — কার্ডেই তোমার লিংক লেখা থাকে, আর বায়োতেও লিংকটা রেখে দাও যাতে “লিংক বায়োতে” লিখে দিতে পারো।')],
      ['ক্যাপশন আইডিয়া (কপি করে নাও)', UL(
        '“আমাকে নিয়ে এমন কিছু বলো যেটা কখনো বলোনি 👀”',
        '“বেনামে একটা প্রশ্ন করো, সত্যি উত্তর দেব”',
        '“আমার সম্পর্কে তোমার প্রথম ধারণা কী ছিল?”',
        '“গেস করতে পারলে নিজেই বলব তুমি কে 😄”',
        '“একটা গান সাজেস্ট করো — নাম ছাড়াই”')],
      ['কখন দেবে', P('রাতে, পড়াশোনা বা কাজ শেষে মানুষ বেশি স্টোরি দেখে। স্টোরি ২৪ ঘণ্টা থাকে, তাই সপ্তাহে একবার নতুন প্রশ্ন দিয়ে আবার দেওয়া যায় — লিংক একই থাকে, পুরোনো চ্যাটও থাকে।')],
      ['মেসেজ এলে খবর পাবে কীভাবে', P(
        'লিংক বানানোর পরেই নোটিফিকেশন চালু করতে বলা হয় — চালু করে রাখো, নইলে কেউ লিখলে টের পাবে না। আইফোনে আগে Share ⬆️ → “Add to Home Screen” দিয়ে Guess Me হোম স্ক্রিনে রাখতে হয়, তারপর সেখান থেকে নোটিফিকেশন চালু হয়। ফেসবুক বা ইনস্টাগ্রামের ভেতরের ব্রাউজারে ইনস্টল বা নোটিফিকেশন কাজ করে না — “Chrome/Safari-তে খোলো” দেখালে সেটাই করো।')],
      ['In English: an anonymous link for your story', EN(P(
        'Stories bring most anonymous messages, so Guess Me makes a ready 9:16 <strong>story card</strong> with your link: tap Share to story, pick Facebook or Instagram (or save the image and add it from your gallery), then add a Link sticker with your copied Guess Me URL so friends can tap straight through.',
        'Turn on notifications right after making your link, or you won’t know when someone writes. On iPhone, add Guess Me to your Home Screen first; inside the Facebook or Instagram in-app browser, open the page in Chrome or Safari to install it.'))],
      ['একটা ছোট সতর্কতা', P('স্টোরি অনেকেই দেখে — অচেনা মানুষও। তাই কেউ বাজে কিছু লিখলে উত্তর না দিয়ে ব্লক বা রিপোর্ট করো। ফোন নম্বর বা লিংক কেউ পাঠাতে পারে না, আর গালি আপনাআপনি আটকে যায়।')],
    ],
    faq: [
      ['স্টোরিতে বেনামি লিংক কীভাবে দেব?', 'Guess Me-তে Share to story চাপো, ফেসবুক বা ইনস্টাগ্রাম বেছে নাও, তারপর লিংক স্টিকারে তোমার কপি করা লিংকটা দাও।'],
      ['স্টোরি কার্ডে কি আমার ছবি থাকে?', 'না, শুধু তোমার লিংক, নাম আর “আমার সাথে বেনামে চ্যাট করো” লেখা।'],
      ['Does the story card work on Instagram and Facebook?', 'Yes. It is a normal 9:16 image, so any story app can use it.'],
      ['Will my link change if I post a new story?', 'No. Your link stays the same until you change its name.'],
    ],
    related: ['instagram-bio-link', 'anonymous-link-for-facebook', 'anonymous-message-link', 'send-anonymous-messages'],
  },
  {
    slug: 'instagram-bio-link',   // (was /anonymous-link-for-instagram-bio: 308 → here)
    nav: 'ইনস্টাগ্রাম বায়ো লিংক',
    title: 'Instagram bio link — ইনস্টাগ্রাম বায়ো লিংকে বেনামে মেসেজ | Guess Me BD',
    description: 'ইনস্টাগ্রাম বায়ো লিংক দিয়ে বেনামে মেসেজ পাও: Edit profile → Links-এ কোথায় বসাবে, “Copy for bio” লেখা সহ। Instagram bio link — free, no login.',
    h1: 'ইনস্টাগ্রাম বায়ো লিংক — বেনামে মেসেজ পাওয়ার জন্য ধাপে ধাপে',
    intro: P(
      'স্টোরি ২৪ ঘণ্টা পর চলে যায়, কিন্তু <strong>বায়োর লিংক</strong> থেকে যায় — যে-ই তোমার প্রোফাইলে আসে, সে-ই দেখে। তাই Guess Me লিংকটা একবার ইনস্টাগ্রাম বায়োতে রেখে দিলে মাসের পর মাস বেনামি মেসেজ আসতে থাকে।'),
    sections: [
      ['প্রথমে লিংক আর বায়োর লেখা কপি করো', OL(
        '<a href="/app?own=guide">✨ নিজের লিংক বানাও</a> — নাম বেছে নাও, এক ট্যাপে।',
        '<strong>Copy for bio</strong> চাপো — কপি হয়: “👀 আমার সাথে বেনামে চ্যাট করো 👇” আর তোমার লিংক।',
        'শুধু লিংক লাগলে <strong>Copy</strong> চাপো।') + '<figure class="shot"><img src="/img/gm-link-ready.webp" width="540" height="1169" loading="lazy" decoding="async" alt="লিংক তৈরির পর Copy for bio বোতাম"><figcaption>লিংক তৈরি: “Copy for bio” এক ট্যাপে</figcaption></figure>'],
      ['ইনস্টাগ্রামে কোথায় বসাবে', OL(
        'ইনস্টাগ্রাম খুলে নিজের প্রোফাইলে যাও → <strong>Edit profile</strong>।',
        '<strong>Links</strong> → <strong>Add external link</strong> — এখানে শুধু লিংকটা পেস্ট করো, টাইটেলে লিখতে পারো “Guess Me 👀”।',
        '<strong>Bio</strong> ঘরে “👀 আমার সাথে বেনামে চ্যাট করো 👇” লাইনটা দাও, যাতে মানুষ বোঝে লিংকটা কীসের।',
        'Save — হয়ে গেল।') + P('ইনস্টাগ্রামের মেনুর নাম আপডেটের সাথে একটু বদলাতে পারে, কিন্তু “Edit profile → Links” সাধারণত একই জায়গায় থাকে। বায়োর লেখার ভেতরে লিংক দিলে অনেক সময় সেটা ট্যাপ করা যায় না, তাই লিংকের জন্য Links ঘরটাই ভালো।')],
      ['কেউ ট্যাপ করলে কী হয়', P(
        'লিংকটা ইনস্টাগ্রামের ভেতরের ব্রাউজারেই খোলে — সেখানেই লাইভ চ্যাট বা বেনামি মেসেজ পাঠানো যায়, কিছু ইনস্টল করতে হয় না। তুমি অনলাইনে থাকলে রিকোয়েস্ট আসে, না থাকলে মেসেজ তোমার জন্য অপেক্ষা করে আর নোটিফিকেশন যায়।')],
      ['তোমার নিজের জন্য: অ্যাপের মতো রাখো', P(
        'ইনস্টাগ্রামের ভেতরের ব্রাউজারে ইনস্টল আর নোটিফিকেশন কাজ করে না। তাই নিজের ড্যাশবোর্ড খুলতে লিংকটা <strong>Chrome বা Safari</strong>-তে খোলো, তারপর <strong>📲 Install</strong> চাপো — হোম স্ক্রিনে Guess Me আইকন আসবে, মেসেজ এলে হোয়াটসঅ্যাপের মতো খবর পাবে। আকারে খুব ছোট, প্লে স্টোর লাগে না।')],
      ['বায়ো থেকে বেশি মেসেজ পেতে', UL(
        'মাঝে মাঝে স্টোরিতে লিখো “লিংক বায়োতে 👀” — বায়োর লিংক মানুষ তখনই খেয়াল করে।',
        'লিংকের নাম সহজ রাখো (যেমন নিজের ডাকনাম) — মনে রাখতে সুবিধা।',
        'নাম বদলালে পুরোনো লিংক কাজ করে না, তাই বায়োতেও নতুনটা বসাতে ভুলো না।',
        '৭ দিন অ্যাপ না খুললে নামটা ছেড়ে দেওয়া হয় — মাঝে মাঝে একবার খুলে দেখো।')],
      ['In English: add an anonymous link to your Instagram bio', EN(P(
        'Make your Guess Me link, tap <strong>Copy for bio</strong>, then in Instagram go to Edit profile → Links → Add external link and paste the URL; put the line “👀 Chat with me anonymously 👇” in your bio so people know what it is. Visitors can chat or leave a message right inside Instagram’s browser.',
        'For yourself, open your link in Chrome or Safari and tap Install so messages arrive like an app — install and notifications don’t work inside Instagram’s in-app browser. Opening the app at least once a week keeps your name: names unused for 7 days are released.'))],
      ['প্রাইভেসি এক নজরে', P('তুমি বা যে লেখে — কারও ইনস্টাগ্রাম আইডি একে অপরের কাছে যায় না। চ্যাট সেভ থাকে তোমার ফোনে, সার্ভারে নয়। ফোন নম্বর, লিংক আর গালি আটকানো, আর প্রতিটা চ্যাটে ব্লক ও রিপোর্ট।')],
    ],
    faq: [
      ['ইনস্টাগ্রাম বায়োতে লিংক কোথায় দেব?', 'Edit profile → Links → Add external link-এ লিংকটা দাও, আর Bio ঘরে ছোট একটা লাইন লিখো।'],
      ['বায়োর লিংকে ট্যাপ করলে কি ইনস্টাগ্রাম থেকে বেরোতে হয়?', 'না। ইনস্টাগ্রামের ভেতরের ব্রাউজারেই চ্যাট আর মেসেজ চলে।'],
      ['Is the Instagram bio link free?', 'Yes. Guess Me is free and needs no sign-up.'],
      ['Will they see my Instagram account?', 'No. Neither side’s Instagram account is shared through Guess Me.'],
    ],
    related: ['anonymous-story-link', 'anonymous-link-for-facebook', 'anonymous-message-link', 'send-anonymous-messages'],
  },
  {
    slug: 'anonymous-link-for-facebook',
    nav: 'ফেসবুকে লিংক',
    title: 'Anonymous link for Facebook — ফেসবুকে বেনামি চ্যাট লিংক | Guess Me BD',
    description: 'ফেসবুকে বেনামি চ্যাট লিংক দাও: প্রোফাইল, স্টোরি, পোস্ট আর গ্রুপে — ধাপে ধাপে। Anonymous link for Facebook: friends message you without their name. Free.',
    h1: 'ফেসবুকে বেনামি চ্যাট লিংক — প্রোফাইল, স্টোরি আর পোস্টে',
    intro: P(
      'বাংলাদেশে বন্ধুদের সবচেয়ে বেশি পাওয়া যায় ফেসবুকেই। তাই Guess Me লিংকটা ফেসবুকে ঠিক জায়গায় দিলে বেনামি মেসেজও বেশি আসে। চারটা জায়গা আছে — প্রোফাইল, স্টোরি, পোস্ট আর গ্রুপ। প্রতিটা কীভাবে, নিচে বলা আছে।'),
    sections: [
      ['১. প্রোফাইলে (সবসময় থাকে)', OL(
        '<a href="/app?own=guide">নিজের লিংক বানাও</a>, তারপর <strong>Copy</strong> চাপো।',
        'ফেসবুকে নিজের প্রোফাইল → <strong>Edit profile</strong> → <strong>Links</strong> বা <strong>Contact info → Websites</strong>-এ লিংকটা পেস্ট করো।',
        '<strong>Bio</strong>-তে লিখো “👀 আমার সাথে বেনামে চ্যাট করো — লিংক নিচে”।') + P('ফেসবুকের মেনু আপডেটে একটু বদলাতে পারে; “Edit profile”-এর ভেতরেই সাধারণত লিংকের ঘর থাকে।')],
      ['২. স্টোরিতে (সবচেয়ে বেশি মেসেজ আসে)', P('Guess Me-তে <strong>📸 Share to story</strong> চাপো, ফেসবুক বেছে নাও — রেডি স্টোরি কার্ড চলে যাবে। তারপর <strong>Link</strong> স্টিকারে তোমার লিংক দাও যাতে বন্ধুরা ট্যাপ করে লিখতে পারে। বিস্তারিত: <a href="anonymous-story-link">স্টোরিতে বেনামি লিংক</a>।')],
      ['৩. পোস্টে', P('একটা সাধারণ পোস্ট: “আমাকে নিয়ে সৎ মতামত দাও, নাম ছাড়াই 👇” আর নিচে লিংক। Guess Me লিংকের নিজস্ব প্রিভিউ ছবি আছে — “আমার সাথে বেনামে চ্যাট করো” লেখা কার্ড — তাই পোস্টে লিংকটা সুন্দর দেখায়। পোস্টের প্রাইভেসি “Friends” রাখলে শুধু বন্ধুরাই দেখবে।')],
      ['৪. গ্রুপে — একটু ভেবে', P('অনেক গ্রুপে নিজের লিংক শেয়ার করা নিষেধ — আগে নিয়ম পড়ে নাও, আর একই লিংক বারবার পোস্ট কোরো না। বন্ধুদের ছোট গ্রুপ চ্যাটে বরং “আমার সম্পর্কে একটা কথা বেনামে বলো” লিখে লিংক দাও — সেখানেই মজা বেশি।')],
      ['মেসেঞ্জার আর ফেসবুকের ভেতরের ব্রাউজার', P(
        'কেউ ফেসবুক বা মেসেঞ্জার থেকে লিংকে ট্যাপ করলে সেটা ফেসবুকের ভেতরের ব্রাউজারে খোলে — সেখানে চ্যাট আর মেসেজ ঠিকঠাক কাজ করে। কিন্তু তুমি নিজের জন্য Guess Me ইনস্টল করতে বা নোটিফিকেশন চালু করতে চাইলে লিংকটা Chrome বা Safari-তে খোলো — ফেসবুকের ভেতরে এগুলো কাজ করে না। Guess Me নিজেই তখন “Chrome/Safari-তে খোলো” বলে দেয়, সাথে লিংক কপির বোতাম।')],
      ['In English: an anonymous link for Facebook', EN(P(
        'Put your Guess Me link in four places: your profile (Edit profile → Links or Websites, plus a short bio line), your story (Share to story, then a Link sticker), a post (“Tell me honestly, no names 👇” — the link shows its own preview card) and small friend group chats. Check a group’s rules before sharing links there.',
        'Links opened from Facebook or Messenger work inside Facebook’s in-app browser, so friends can chat or leave a message without leaving the app. To install Guess Me or turn on notifications yourself, open your link in Chrome or Safari.'))],
      ['নিরাপদ থাকার কয়েকটা কথা', UL(
        'বেনামি মেসেজে কেউ বাজে কিছু লিখলে উত্তর দিও না — ব্লক বা রিপোর্ট করো।',
        'কেউ নম্বর, টাকা বা ছবি চাইলে সাবধান — Guess Me-তে নম্বর আর লিংক পাঠানোই যায় না।',
        'কে লিখেছে গেস করতে পারলেও সেটা নিয়ে কাউকে হেনস্তা কোরো না।',
        'খুব মন খারাপ লাগলে “কান পেতে রই” বিনামূল্যে কথা শোনে; জরুরি হলে ৯৯৯।')],
    ],
    faq: [
      ['ফেসবুকে বেনামি চ্যাট লিংক কোথায় দেব?', 'প্রোফাইলের Links ঘরে, স্টোরিতে লিংক স্টিকার দিয়ে, একটা পোস্টে, বা বন্ধুদের গ্রুপ চ্যাটে।'],
      ['মেসেঞ্জার থেকে লিংক খুললে কাজ করবে?', 'হ্যাঁ, চ্যাট আর মেসেজ কাজ করে। ইনস্টল বা নোটিফিকেশনের জন্য Chrome/Safari-তে খুলতে হয়।'],
      ['Does the link show a preview on Facebook?', 'Yes — a card that says “আমার সাথে বেনামে চ্যাট করো” with your link.'],
      ['Will my Facebook friends see who messaged me?', 'No. Messages arrive with an alias only; nobody’s Facebook account is shown.'],
    ],
    related: ['anonymous-story-link', 'instagram-bio-link', 'send-anonymous-messages', 'anonymous-message-link'],
  },
];
// + the Bangladesh pages (how it works, Facebook story link, FAQ, Bangla landing, safety)
module.exports = [...GUIDES, ...require('./guessme-pages-bd.js')];
