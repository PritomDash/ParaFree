// Stranger — more page-specific sections + FAQ for the Bangladesh keyword pages (SEO §4: 700–1,000 words each).
// Merged by scripts/build-stranger-pages.js. Honest copy only; facts must match the app.
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';

module.exports = {
  'stranger-chat-bd': {
    sections: [
      ['A typical evening on Stranger', P(
        'Evenings after 8 pm Bangladesh time are usually the busiest. Many people come for a quick chat between study sessions, others stay in the Bangladesh group for an hour. If you meet someone you like, add them as a friend so you can find each other again tomorrow — random chats are not kept, so a friend is the only way back to a person.')],
      ['Small things that make chats better', UL(
        'Start with a question, not just “hi”: “Which team are you supporting today?” gets an answer.',
        'Add one or two interests before you search — you will meet people who care about the same things.',
        'Use replies (swipe right on a phone) so long conversations stay easy to follow.',
        'If it isn’t working, Next is not rude. Everyone does it.')],
    ],
    faq: [
      ['Does Stranger work on slow internet?', 'Yes. It is text-only and small, so it stays usable on weak 3G/4G. If the connection drops for a moment, the chat resumes on its own.'],
      ['Can I use Stranger on a computer?', 'Yes. On a laptop or desktop it opens as a centred chat window with a side menu.'],
    ],
  },
  'talk-to-stranger-bangladesh': {
    sections: [
      ['What people talk about', UL(
        'Cricket and football — especially on match days.',
        'Exams, admission tests and university life (try the Study group).',
        'Music, dramas, films and games.',
        'Life in Dhaka and other cities, food, travel, and plans for the future.')],
      ['Language tips', P(
        'If you want to practise English, say so in your first message — many people are happy to switch. If you prefer Bangla, the app can be fully in Bangla (tap বাংলা at the top), and you can type in Bangla script or Banglish. Abuse filters understand all three, so the same rules apply whatever you write in.')],
      ['When to leave a chat', P(
        'Leave straight away if someone asks for photos, money, your number or your social accounts, or if they become rude. You don’t owe anyone an explanation: Next, Block and Report exist for exactly this. Blocking means you will never be matched with that person again.')],
    ],
    faq: [
      ['Can I talk to strangers at night?', 'Yes, Stranger is open all the time. Late at night there may be fewer people online, so matching can take a little longer.'],
      ['Will the other person know if I report them?', 'No. Reports are private; the person is not told who reported them.'],
    ],
  },
  'random-chat-bd': {
    sections: [
      ['Random chat vs group chat', P(
        'Random chat is one person at a time: focused, a little unpredictable, easy to leave. Group chat is many people at once: more relaxed, good for listening before you talk. Many people do both — a few random chats, then a while in the Bangladesh group.')],
      ['What “Only Bangladesh” really means', P(
        'Stranger doesn’t look up your location. “Only Bangladesh” is a separate queue: you meet other people who chose it. Visitors who open Stranger directly start in that queue; people who come from parafree.app start Worldwide. Your choice stays for the rest of your visit.')],
      ['If nobody is online', P(
        'The search never times out. It keeps your place, reconnects quietly if your signal drops, and keeps the region you chose. You can leave the search screen any time with Back.')],
    ],
    faq: [
      ['How many random chats can I have in a day?', 'There is no daily limit. New devices have a short wait and a gentle message rate at first, to keep spammers out.'],
      ['Can I go back to a chat after pressing Next?', 'No — Next ends that chat. If you both tap “Talk again” within a minute after a chat ends, you reconnect.'],
    ],
  },
  'bd-chat-room': {
    sections: [
      ['Etiquette in a busy group', UL(
        'Read a few messages before you jump in.',
        'Reply to a specific message (tap it → Reply) so others can follow.',
        'Keep personal details out of open groups — they are visible to everyone there for 24 hours.',
        'If someone is being rude, report them from their mask card instead of arguing.')],
      ['Finding people in a group', P(
        'Tap ⋮ → Members to see everyone in the group with their avatars and Mask IDs, online first. If a member is already your friend, you see a Friend badge and can jump straight to your friend chat.')],
    ],
    faq: [
      ['Why can I only send a message every few seconds?', 'A short slow mode keeps groups readable and stops floods.'],
      ['Do people see when I join?', 'You appear in the member count and the Members list; there is no loud “joined” announcement.'],
    ],
  },
  'bangladeshi-chat-site': {
    sections: [
      ['Made for phones first', P(
        'Most people open Stranger on a phone, so every screen is designed for 320–430 px wide: a large input, buttons you can reach with your thumb, and no sideways scrolling. Android’s back button moves through the app instead of closing it, and “Press back again to exit” protects you from closing by accident.')],
      ['Built on free infrastructure', P(
        'Stranger runs on free hosting plans and serverless chat groups close to users. That keeps it free for everyone, and it also means we are open about limits: on rare peak moments you may see a short “Stranger is full” message.')],
      ['Part of ParaFree', P(
        'ParaFree makes free tools: a paraphraser, a grammar checker, a summarizer, an AI detector and a CV builder with free PDF downloads. Stranger is ParaFree’s chat — separate from the writing tools, so nothing you write in a tool is ever connected to your chats.')],
    ],
    faq: [
      ['Is there an Android or iPhone app?', 'Stranger is a web app; you can install it to your home screen from the browser. There is no store app.'],
      ['Are there ads in chats?', 'No ads inside chats.'],
    ],
  },
  'anonymous-chat-bangladesh': {
    sections: [
      ['Why no photos?', P(
        'A text-only chat removes the biggest privacy risk in stranger chats: pictures. Nobody can send you an unwanted image, and nobody can ask you for a selfie inside the app. Our own stickers and emoji reactions keep conversations lively without that risk.')],
      ['How bans work without knowing who you are', P(
        'Because Stranger has no accounts, abuse is handled with a device ID, a hashed network address (we never store the raw address) and your Mask ID. A ban blocks those together. Automatic pauses kick in after three reports from different people within 24 hours.')],
    ],
    faq: [
      ['Does Stranger read my messages?', 'Messages pass through the server to be delivered and filtered automatically. People read a chat only when it is reported.'],
      ['Can I delete my data?', 'Yes. Me → Your data → Delete my chats removes everything on your device.'],
    ],
  },
  'online-friends-bangladesh': {
    sections: [
      ['From a good chat to a friendship', P(
        'The best friendships on Stranger start with a real conversation, not a profile. Talk first; if it clicks, the Add friend button is right in the chat header (the person-plus icon). When they tap it too, you both see “You are now friends” — and the chat moves to your Friends tab.')],
      ['Friends and groups', P(
        'Once you have a few friends, make a private group for your circle: tap Create a group in Group Chat and pick friends from the list. Friends who are in the same group see each other with a Friend badge.')],
      ['People you met today', P(
        'Forgot to add someone? For 24 hours, people you chatted with appear at the top of the Friends tab with a dashed ring. Tap one to send a single friend request. No messages are kept — just the chance to connect.')],
    ],
    faq: [
      ['Can I unfriend someone?', 'Yes — long-press (or swipe left on) their row in Friends → Unfriend & block.'],
      ['What if I don’t want friend requests from strangers?', 'Turn off “Allow friend requests from people I met” in Me → Privacy.'],
    ],
  },
  'group-chat-bd': {
    sections: [
      ['Ideas for private groups', UL(
        'A study group for your batch or coaching class.',
        'A fan group for a team during a tournament.',
        'Friends you met on Stranger who want to keep chatting together.',
        'A short project group that can be deleted when it is done.')],
      ['Who controls a private group', P(
        'The person who creates a group owns it. The owner can turn “Members can invite” on or off, remove members, reset the invite link and make another member the owner. If the owner leaves, the longest-standing member becomes the owner automatically.')],
      ['Invites that respect people', P(
        'An invite is a question, not a door: it arrives in the 🔔 bell with Join / No thanks. People can switch off group invites in Me → Privacy, and anyone can send at most 10 invites an hour.')],
    ],
    faq: [
      ['Can I see who is online in my group?', 'Yes — the header shows “N online · M members”, and the Members list has green dots.'],
      ['Can a group have an icon?', 'Yes, pick one when you create it.'],
    ],
  },
  'chat-without-login': {
    sections: [
      ['Install it like an app — still no login', P(
        'On Android, tap “Install app”; on iPhone, Share → “Add to Home Screen”. Stranger then opens full-screen from an icon, straight to your chats. It is the same no-login web app, just quicker to reach.')],
      ['What “no login” doesn’t mean', P(
        'It doesn’t mean no rules. Everyone agrees to the rules and confirms they are 18+ before the first chat, and bans work without accounts. It also doesn’t mean nothing is stored: see exactly what is kept on the <a href="privacy">Privacy</a> page.')],
      ['Your Mask, your device', P(
        'Your Mask ID is created on your first visit and stays on that device. You can change the name (three times a day), the avatar and the colour in Me → Edit mask, and add a short 60-character bio that others see on your mask card.')],
    ],
    faq: [
      ['Can I log in from another phone?', 'There is no login. A second phone gets its own Mask.'],
      ['Is no-login chat safe?', 'It avoids collecting personal data. Safety comes from filters, reports, bans and your own common sense.'],
    ],
  },
  'ochena-chat': {
    sections: [
      ['Ki niye kotha bolbe?', UL(
        'Khela — cricket, football, IPL ba BPL.',
        'Porikkha, admission, varsity life — Study group-e jao.',
        'Gaan, natok, cinema, game.',
        'Ajker din kemon gelo — simple shuru-ta-i bhalo.')],
      ['Bondhu banate chaile', P(
        'Chat jome gele duijonei header-er person-plus button (Add friend) chapo. Tokhon theke Friends tab-e paba, jokhon khushi kotha bolte parba. Bhule gele “People you met today”-te 24 ghonta porjonto ek bar request pathate parba.')],
      ['Data-o kom lage', P(
        'Stranger shudhu text — tai kom data-e chole, slow 3G/4G-teo. Net chole gele chat nije nije abar jure jay.')],
    ],
    faq: [
      ['iPhone-e chole?', 'Haa, Safari ba je kono browser-e. Home Screen-e add korte paro.'],
      ['Chat ki save thake?', 'Random chat server-e thake na; group message 24 ghonta thake.'],
    ],
  },
  'bn/অচেনা-চ্যাট': {
    sections: [
      ['কী নিয়ে কথা বলবেন', UL(
        'খেলা — ক্রিকেট, ফুটবল।',
        'পরীক্ষা, ভর্তি, বিশ্ববিদ্যালয় — পড়াশোনা গ্রুপে।',
        'গান, নাটক, সিনেমা, গেম।',
        '“আজকের দিনটা কেমন গেল?” — সহজ শুরুই সবচেয়ে ভালো।')],
      ['কম ডেটায় চলে', P(
        'Stranger শুধু টেক্সট, তাই দুর্বল ৩জি/৪জিতেও চলে। নেট কয়েক সেকেন্ডের জন্য চলে গেলে চ্যাট নিজে থেকেই আবার যুক্ত হয়।')],
      ['বন্ধু বানাতে চাইলে', P(
        'আলাপ জমে গেলে দুজনেই চ্যাটের ওপরের “বন্ধু যোগ করুন” বোতাম চাপুন। ভুলে গেলে ২৪ ঘণ্টা পর্যন্ত “আজ যাদের সাথে দেখা হয়েছে”-তে একবার অনুরোধ পাঠাতে পারবেন।')],
    ],
    faq: [
      ['আইফোনে চলে?', 'হ্যাঁ, সাফারি বা যেকোনো ব্রাউজারে; হোম স্ক্রিনেও যোগ করা যায়।'],
      ['রাতেও কি মানুষ পাওয়া যায়?', 'Stranger সবসময় খোলা; গভীর রাতে কম মানুষ থাকলে ম্যাচ হতে একটু সময় লাগতে পারে।'],
    ],
  },
  'bn/বাংলা-চ্যাট-রুম': {
    sections: [
      ['ব্যস্ত গ্রুপে ভদ্রতা', UL(
        'ঢোকার আগে কয়েকটা মেসেজ পড়ুন।',
        'নির্দিষ্ট মেসেজের উত্তর দিতে সেটায় ট্যাপ করে “রিপ্লাই” দিন।',
        'খোলা গ্রুপে ব্যক্তিগত তথ্য দেবেন না — সেখানকার মেসেজ ২৪ ঘণ্টা সবাই দেখতে পান।',
        'কেউ বাজে আচরণ করলে তর্ক না করে মাস্ক কার্ড থেকে রিপোর্ট করুন।')],
      ['সদস্যদের তালিকা', P(
        '⋮ → সদস্যরা চাপলে গ্রুপের সবাইকে অ্যাভাটার আর মাস্ক আইডিসহ দেখা যায়, অনলাইনরা আগে। কেউ আগে থেকেই আপনার বন্ধু হলে “বন্ধু” ব্যাজ দেখাবে, ট্যাপ করে সরাসরি বন্ধুর চ্যাটে যেতে পারবেন।')],
      ['গ্রুপের আয়ু', P(
        'খোলা গ্রুপগুলো স্থায়ী। প্রাইভেট গ্রুপ টিকে থাকে যতদিন কথা হয়: ২৫ দিন চুপচাপ থাকলে সদস্যরা সতর্কবার্তা পান, ৩০ দিনে মুছে যায়। শেষ সদস্য চলে গেলেও মুছে যায়।')],
    ],
    faq: [
      ['কয়েক সেকেন্ড পরপর মেসেজ কেন পাঠাতে হয়?', 'অল্প স্লো মোড গ্রুপ পড়ার মতো রাখে আর স্প্যাম থামায়।'],
      ['গ্রুপের আইকন দেওয়া যায়?', 'হ্যাঁ, গ্রুপ বানানোর সময়।'],
    ],
  },
  'bn/অপরিচিতদের-সাথে-কথা-বলা': {
    sections: [
      ['ছবি নেই কেন', P(
        'শুধু টেক্সট চ্যাট অচেনা চ্যাটের সবচেয়ে বড় ঝুঁকি — ছবি — বাদ দেয়। কেউ আপনাকে অনাকাঙ্ক্ষিত ছবি পাঠাতে পারে না, আর অ্যাপের ভেতরে কেউ সেলফি চাইতেও পারে না। আমাদের নিজস্ব স্টিকার আর ইমোজি রিঅ্যাকশন আলাপ জমিয়ে রাখে।')],
    ],
    faq: [
      ['রিপোর্ট করলে কি অন্যজন জানতে পারে?', 'না, রিপোর্ট গোপন থাকে।'],
      ['আমার সব ডেটা মুছতে পারি?', 'হ্যাঁ — আমি → আপনার ডেটা → এই ডিভাইসের চ্যাট মুছুন।'],
    ],
  },
  'bn/অনলাইনে-বন্ধু-বানান': {
    sections: [
      ['ভালো আলাপ থেকে বন্ধুত্ব', P(
        'Stranger-এ সেরা বন্ধুত্ব শুরু হয় সত্যিকারের আলাপ থেকে, প্রোফাইল দেখে নয়। আগে কথা বলুন; জমে গেলে চ্যাটের ওপরের বন্ধু যোগ করার বোতাম চাপুন। উনিও চাপলে দুজনেই দেখবেন “আপনারা এখন বন্ধু” — আর চ্যাটটা চলে যাবে বন্ধু ট্যাবে।')],
      ['বন্ধু আর গ্রুপ', P(
        'কয়েকজন বন্ধু হলে তাদের নিয়ে প্রাইভেট গ্রুপ বানান: গ্রুপ চ্যাটে “গ্রুপ বানান” চাপুন আর তালিকা থেকে বন্ধুদের বেছে নিন। একই গ্রুপে থাকা বন্ধুরা একে অপরকে “বন্ধু” ব্যাজসহ দেখেন।')],
      ['আজ যাদের সাথে দেখা হয়েছে', P(
        'কাউকে যোগ করতে ভুলে গেছেন? ২৪ ঘণ্টা পর্যন্ত বন্ধু ট্যাবের ওপরে ড্যাশ-রিং দেওয়া ছোট ছবিতে তারা থাকেন। ট্যাপ করে একবার অনুরোধ পাঠান। কোনো মেসেজ রাখা হয় না।')],
    ],
    faq: [
      ['কাউকে আনফ্রেন্ড করা যায়?', 'হ্যাঁ — বন্ধু ট্যাবে তার সারিতে লং-প্রেস (বা বাঁয়ে সোয়াইপ) → আনফ্রেন্ড ও ব্লক।'],
      ['অচেনা কারও অনুরোধ নিতে না চাইলে?', 'আমি → প্রাইভেসিতে “যাদের সাথে দেখা হয়েছে তাদের বন্ধুত্বের অনুরোধ নিন” বন্ধ করুন।'],
    ],
  },
  'stranger-bd': {
    sections: [
      ['Getting started in 30 seconds', P(
        'Open stranger.parafree.app, tap <em>Start chatting</em>, tick that you are 18+ and agree to the rules. Your Mask ID is created automatically. The first message on a brand-new device can be sent after a few seconds — a small step that keeps spam bots out.')],
    ],
    faq: [],
  },
};
