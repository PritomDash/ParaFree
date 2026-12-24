// Stranger — keyword landing pages, part 2 (see stranger-pages-content.js).
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';

module.exports = [
  {
    slug: 'random-chat-bangladesh',
    title: 'Random Chat Bangladesh — Chat With Bangladeshi Strangers Free | Stranger',
    description: 'Random chat in Bangladesh: pick "Only Bangladesh" to chat with Bangladeshi strangers in Bangla, English or Banglish. Free, text only, no sign-up, 18+.',
    h1: 'Random Chat in Bangladesh',
    intro: P(
      'Looking for a <strong>random chat in Bangladesh</strong>? Choose <em>Only Bangladesh</em> before you start, and Stranger matches you with people who picked the Bangladesh pool too — so you can <strong>chat with Bangladeshi strangers</strong> in Bangla, English or the Banglish most of us actually type.'),
    sections: [
      ['Made with Bangladesh in mind', UL(
        'The whole interface switches to Bangla with one tap (বাংলা).',
        'Icebreaker questions come in Bangla as well as English.',
        'Our filters understand Bangla script and Banglish, not only English — abuse like "khanki" or a phone number typed with Bangla digits (০১৭…) is blocked.',
        'Light enough for 3G and cheap data packs: no video, no images, and the chat code only loads when you press Start.')],
      ['Who you will meet', P(
        'The Bangladesh pool is shared by everyone who chooses it — people in Dhaka, Chattogram, Sylhet, Khulna and every other district, plus Bangladeshis abroad who want to talk to someone from home. With interests set (cricket, natok, university admission, coding…), you meet someone who shares one first.')],
      ['A Bangladesh group too', P(
        'Prefer a group? The <em>Bangladesh</em> group chat is open to everyone and shows the messages of the past 24 hours when you join. If it gets very busy, "Bangladesh #2" opens automatically. See all our <a href="bangla-chat-room">Bangla group chat</a> options.')],
      ['Stay safe', P(
        'Never share your phone number, Facebook, IMO or WhatsApp with a stranger — Stranger blocks them in messages anyway, because moving a chat to another app is the most common first step in scams and harassment. If someone asks for money, bKash or Nagad details, or pictures, report and block them. In an emergency in Bangladesh, call 999. Our <a href="safety">safety guide</a> has more.')],
    ],
    faq: [
      ['Can I chat only with people from Bangladesh?', 'Choose "Only Bangladesh" and you are matched within the Bangladesh pool. It is based on what people choose, not on their location, so someone abroad can choose it too.'],
      ['Can I type in Bangla?', 'Yes — Bangla, English or Banglish all work, and the app itself can be switched to Bangla.'],
      ['Is it free on mobile data?', 'Yes. It is a light text chat with no video or images, so it uses very little data.'],
    ],
    related: ['bangla-chat-room', 'random-chat', 'talk-to-strangers', 'free-chat-rooms'],
  },
  {
    slug: 'bangla-chat-room',
    title: 'Bangla Chat Room — Free Bangla Group Chat Online | Stranger',
    description: 'A free Bangla group chat: join the Bangladesh group, make a private Bangla group with an invite link, or chat 1-to-1 in Bangla. No sign-up, text only, 18+.',
    h1: 'Bangla Group Chat, Free and Open',
    intro: P(
      'Old-style Bangla chat rooms were busy, chaotic and full of spam. Stranger brings back the good part — a place to talk in Bangla with people you don\'t know — with modern safety built in. Join the <strong>Bangladesh group</strong>, open your own private group, or go one-to-one.'),
    sections: [
      ['The Bangladesh group', P(
        'Anyone can join. When you arrive you see the last 100 messages of the past 24 hours, so you can catch up on the conversation; after 24 hours messages are deleted for good. You can see who is typing, react with emoji and send our stickers. If more than 1,500 people are in, a second group ("Bangladesh #2") opens so everyone can still follow along.')],
      ['Your own Bangla group', UL(
        'Tap <em>Create a private group</em>, give it a name, and share the invite link with friends or classmates.',
        'Up to 20 people can join. Slow mode (one message every 3 seconds) keeps it readable.',
        'The creator can remove someone or close the group for everyone.',
        'Members stay anonymous to each other — just nicknames and avatars.')],
      ['Bangla, English or Banglish', P(
        'Write the way you normally do. The Stranger interface itself has a full Bangla version, and the Icebreaker gives you Bangla questions like "এখন মাথায় কোন গানটা ঘুরছে?". There is also a page in Bangla: <a href="bn/অচেনা-মানুষের-সাথে-চ্যাট" lang="bn">অচেনা মানুষের সাথে চ্যাট</a>.')],
      ['Rules that keep a group chat usable', P(
        'Links, phone numbers and social IDs are blocked, Bangla and English abuse is filtered, and anyone who floods the group is muted for 30 seconds. Tap a message to report its sender. Three reports from different people within a day pause that person.')],
    ],
    faq: [
      ['Is there a Bangla group chat without registration?', 'Yes — the Bangladesh group needs no account. You only confirm you are 18+ and accept the rules.'],
      ['Are Bangla group chat messages saved?', 'For 24 hours only. Messages in group chats are visible to new members for 24 hours so they can catch up, then they are deleted. Random 1-to-1 chats are never stored.'],
      ['Can I make a private Bangla group?', 'Yes, with an invite link for up to 20 people. The creator can remove members and close the group.'],
    ],
    related: ['random-chat-bangladesh', 'group-chat-with-strangers', 'free-chat-rooms', 'chat-without-registration'],
  },
  {
    slug: 'free-chat-rooms',
    title: 'Free Chat Rooms — Online Group Chats, No Sign-Up | Stranger',
    description: 'Free online group chats with no sign-up: Everyone, Study, Bangladesh, Tech, Music, Movies, Gaming and Random — plus private groups by invite link. 18+, text only.',
    h1: 'Free Group Chats, No Sign-Up',
    intro: P(
      'Stranger has eight <strong>free group chats</strong> you can join without signing up, plus private groups you can open yourself. They are text only, moderated by filters and reports, and they don\'t keep a history once everyone has left.'),
    sections: [
      ['The group chats', UL(
        '🌍 <strong>Everyone</strong> — the general group, the busiest one.',
        '📚 <strong>Study</strong> — revision buddies, exam stress, "anyone awake doing physics?".',
        '🇧🇩 <strong>Bangladesh</strong> — in Bangla, English or Banglish (see <a href="bangla-chat-room">Bangla group chat</a>).',
        '💻 <strong>Tech</strong> — phones, coding, builds, help.',
        '🎵 <strong>Music</strong>, 🎬 <strong>Movies</strong>, 🎮 <strong>Gaming</strong> — what you are listening to, watching and playing.',
        '🎲 <strong>Random</strong> — anything goes (within the rules).')],
      ['Online group chats that stay readable', P(
        'A group chat with thousands of people turns into noise. So every group chat is split automatically: above 1,500 people, newcomers go to a second copy ("Everyone #2"). Typing indicators are grouped ("3 typing…"), and flooding mutes the sender for 30 seconds.')],
      ['What you see when you join', P(
        'The messages of the past 24 hours (up to 100 at a time — scroll up for more), how many people are in the group, and who is typing. Tap any message to react with an emoji or to report its sender. After 24 hours messages are deleted — no archive, no search history.')],
      ['Private groups', P(
        'Want a group chat just for your friends? Create a private group, share the invite link (up to 20 people), and you are the owner: you can remove members and close the group. Read more in <a href="group-chat-with-strangers">group chat with strangers</a>.')],
    ],
    faq: [
      ['Do I need an account for the group chats?', 'No. You only confirm that you are 18 or older and accept the rules.'],
      ['Why does it say "group chats are full right now"?', 'Stranger runs on free hosting plans with a daily limit. Near that limit, new group chat joins pause first so running chats keep working; try a random 1-to-1 chat or come back a bit later.'],
      ['Can I share photos in the group chats?', 'No — group chats are text only, with our stickers and emoji reactions.'],
    ],
    related: ['group-chat-with-strangers', 'bangla-chat-room', 'random-chat', 'chat-with-strangers'],
  },
  {
    slug: 'group-chat-with-strangers',
    title: 'Group Chat With Strangers — Anonymous Group Chat Free | Stranger',
    description: 'Group chat with strangers in topic group chats, or create an anonymous group chat with an invite link (up to 20 people, owner controls, slow mode). Free, 18+.',
    h1: 'Group Chat With Strangers',
    intro: P(
      'One-to-one chats are great, but sometimes a conversation is better with more voices. Stranger has public topic group chats where you can <strong>group chat with strangers</strong>, and private <strong>anonymous group chats</strong> that you create and control.'),
    sections: [
      ['Public group chats by topic', P(
        'Pick a group chat that matches your mood — Study, Tech, Music, Movies, Gaming, Bangladesh, Random or the big Everyone group. You join instantly, see the messages of the past 24 hours and how many people are there, and everyone shows up with a nickname and a generated avatar. Full list: <a href="free-chat-rooms">free group chats</a>.')],
      ['Your own anonymous group chat', UL(
        'Create a group, give it a name and share the invite link.',
        'Up to 20 members, so it stays a conversation, not a crowd.',
        '<strong>Slow mode</strong>: each member can send one message every 3 seconds.',
        'As the creator you can remove a member (they can\'t come back with that link) or close the group for everyone.',
        'Members are anonymous to each other: nobody sees phone numbers, emails or real names.')],
      ['Good uses for a private group', P(
        'A study group that met in the Study group and wants a quieter space. A few people who share a fandom. A temporary group for a gaming session. Because group messages are not stored, it is a place for conversation, not for keeping files or notes.')],
      ['Moderation in groups', P(
        'The same filters as everywhere else apply: no links, contact details or abuse, and no flooding. Tap a member\'s message to report them; a report sends only the group\'s last 50 messages for review. See the <a href="safety">safety guide</a> for how reports are handled.')],
    ],
    faq: [
      ['How many people can join a private group?', 'Up to 20, including the creator.'],
      ['Can I remove someone from my group?', 'Yes — as the creator, tap their message and choose "Remove from group". They can\'t rejoin with the same link.'],
      ['Are group messages saved anywhere?', 'For 24 hours, inside that group only, so new members can catch up; then they are deleted. The creator can close a private group (and delete its messages) at any time.'],
    ],
    related: ['free-chat-rooms', 'bangla-chat-room', 'make-friends-online', 'anonymous-chat'],
  },
  {
    slug: 'make-friends-online',
    title: 'Make Friends Online — Meet New People and Stay Anonymous | Stranger',
    description: 'Make friends online without giving out your number: meet new people in random chats, add each other only if both agree, and keep chatting anonymously. Free, 18+.',
    h1: 'Make Friends Online, Safely',
    intro: P(
      'It can be hard to <strong>meet new people</strong> outside school, work or your usual group chats. Stranger lets you talk to someone new and — if you both enjoy it — keep in touch without ever swapping phone numbers or social-media accounts.'),
    sections: [
      ['From stranger to friend, step by step', UL(
        'Chat with a random stranger (add interests to meet people who like what you like).',
        'If it\'s going well, tap <em>Add friend</em>. Nothing happens unless <strong>both</strong> of you tap it.',
        'Once you are both in, they appear in your Friends tab with their nickname and avatar.',
        'Chat any time from Friends. Your friend chats are stored only on your devices — not on our servers.')],
      ['Missed the chance to add someone?', P(
        '"People you met today" keeps the nicknames of people you chatted with for 24 hours (no messages). You can send one of them a friend request; it only connects if they accept. After 24 hours the list clears itself.')],
      ['Invite a friend you already know', P(
        'Make a friend invite link in the Friends tab and send it however you like. It works once and expires after 7 days; whoever opens it becomes your friend on Stranger — still anonymous, still text only.')],
      ['Healthy habits when making friends online', P(
        'Take your time before sharing anything personal. Be suspicious of anyone who quickly asks for photos, money, or to move to another app. You can unfriend or report a friend at any time, and they are not told who reported them. If you ever decide to meet someone in person, choose a public place and tell someone you trust.')],
    ],
    faq: [
      ['Can someone add me as a friend without my consent?', 'No. In a chat, you only become friends if both of you tap "Add friend". Friend requests from "People you met today" need you to accept.'],
      ['Where are my friend chats stored?', 'Only on your device (in your browser\'s storage). Our server relays the messages but never stores them.'],
      ['Will I get notified about friend messages?', 'If you turn alerts on, you get a notification that only says "New message" — it never shows who sent it or what it says.'],
    ],
    related: ['talk-to-strangers', 'anonymous-chat', 'group-chat-with-strangers', 'chat-with-strangers'],
  },
  {
    slug: 'chat-without-registration',
    title: 'Chat Without Registration — Online Group Chats, No Sign-Up | Stranger',
    description: 'Chat without registration: no email, no phone number, no password. Random text chat, online group chats with no sign-up and anonymous friends. Free, 18+.',
    h1: 'Chat Without Registration',
    intro: P(
      'Most apps want an email, a phone number or a social login before you can say hello. Stranger doesn\'t. You can <strong>chat without registration</strong>: open the page, confirm you are 18 or older, accept the rules, and you are in.'),
    sections: [
      ['What you skip', UL(
        'No email address, no phone number, no password.',
        'No Google, Facebook or Apple sign-in.',
        'No profile photo, no bio, no follower count.',
        'No verification codes — and no "premium" upgrade screen.')],
      ['So how does it remember anything?', P(
        'Your browser creates a random device ID the first time you visit and keeps it in local storage. That is enough for the things a chat needs: rate limits, the people you blocked, your settings, and your friends. If you clear your browser\'s site data, Stranger simply starts fresh with a new ID. Details are on the <a href="privacy">privacy page</a>.')],
      ['Online group chats with no sign-up', P(
        'All eight <a href="free-chat-rooms">group chats</a> work without registration, and so do private groups: create one and share the invite link — your friends don\'t need accounts either. The same goes for random 1-to-1 chat and for anonymous friends.')],
      ['Why no registration doesn\'t mean no rules', P(
        'Without accounts, moderation has to work differently. Stranger filters messages on the server, slows down brand-new devices for their first few minutes, and pauses anyone who gets three reports from different people within a day. Bans apply to the device and to a one-way hash of its network address, so simply reloading the page doesn\'t undo them.')],
    ],
    faq: [
      ['Do I need an email to use Stranger?', 'No. There is no registration at all — no email, phone number or password.'],
      ['Will my friends and settings survive if I switch phones?', 'No, they live on the device you use. On a new device you start fresh; you can send your friends an invite link from there.'],
      ['Is chatting without registration safe?', 'It can be, if you are careful. Never share personal details, use Report and Block, and read the safety guide. Stranger blocks links and contact details in messages to help.'],
    ],
    related: ['anonymous-chat', 'free-chat-rooms', 'talk-to-strangers', 'stranger-chat'],
  },
  {
    slug: 'omegle-alternative',
    title: 'Omegle Alternative — Free Text Chat With Strangers | Stranger',
    description: 'Looking for an Omegle alternative? Stranger is a free text-only chat with strangers: random 1-to-1, group chats and anonymous friends, with an 18+ gate.',
    h1: 'A Text-Only Omegle Alternative',
    intro: P(
      'Omegle, the site that made random chat with strangers famous, shut down in November 2023. If you miss the idea — press a button, meet someone new — Stranger is a free <strong>Omegle alternative</strong> built around text chat, with more safety tools and no video at all.'),
    sections: [
      ['What is similar', UL(
        'One button to meet a random stranger, one-to-one.',
        'Optional interests to meet people who like the same things.',
        'No account and no sign-up.',
        'Leave whenever you want and find someone new.')],
      ['What is different, on purpose', UL(
        '<strong>Text only.</strong> No camera, no microphone, no uploads — so no unwanted video or images.',
        '<strong>18+ gate and rules</strong> before the first chat.',
        '<strong>Server-side filters</strong> that block links, phone numbers, social handles and abuse in English, Bangla and Banglish.',
        '<strong>Report and Block</strong> in every chat; three reports from different people pause someone automatically.',
        '<strong>Group chats and anonymous friends</strong>, so a good chat doesn\'t have to end when you close the tab.')],
      ['Who Stranger is for', P(
        'People who want a calm conversation with someone new — to practise a language, to talk about a shared interest, or just to chat. If you are looking for video chat, Stranger isn\'t it; we think text is the better fit for meeting strangers safely, especially on mobile data.')],
      ['Honest about limits', P(
        'Stranger is free and runs on free hosting plans. On a very busy day you might see "Stranger is full right now — try again in a few minutes." We would rather tell you that than slow everyone down or add ads to the chat itself.')],
    ],
    faq: [
      ['Is Omegle still available?', 'No. Omegle closed in November 2023. Stranger is an independent free text chat run by ParaFree and is not affiliated with Omegle.'],
      ['Does Stranger have video chat?', 'No. Stranger is text only — no video, voice, photos or files — with stickers and emoji reactions instead.'],
      ['Is Stranger free like Omegle was?', 'Yes, free with no account. There are no paid filters or upgrades.'],
    ],
    related: ['talk-to-strangers', 'random-chat', 'chat-with-strangers', 'stranger-chat'],
  },
];

// The Bangla page: stranger.parafree.app/bn/অচেনা-মানুষের-সাথে-চ্যাট (served from stranger/bn/index.html)
module.exports.bangla = {
  slug: 'bn/অচেনা-মানুষের-সাথে-চ্যাট',
  file: 'bn/index.html',
  lang: 'bn',
  title: 'অচেনা মানুষের সাথে চ্যাট — ফ্রি বাংলা গ্রুপ চ্যাট | Stranger',
  description: 'অচেনা মানুষের সাথে ফ্রি টেক্সট চ্যাট: র‍্যান্ডম ১-টু-১ চ্যাট, বাংলা গ্রুপ চ্যাট আর বেনামি বন্ধু। সাইন-আপ লাগবে না, শুধু টেক্সট, ১৮+।',
  h1: 'অচেনা মানুষের সাথে চ্যাট',
  intro: P(
    'নতুন কারও সাথে কথা বলতে চান, যিনি আপনাকে আগে থেকে চেনেন না? Stranger-এ আপনি <strong>অচেনা মানুষের সাথে চ্যাট</strong> করতে পারেন — একজনের সাথে একা, বাংলা গ্রুপ চ্যাটে সবার সাথে, অথবা ভালো লাগলে বেনামি বন্ধু হিসেবে। কোনো অ্যাকাউন্ট লাগে না, কোনো অ্যাপ ডাউনলোড লাগে না।'),
  sections: [
    ['কীভাবে চ্যাট শুরু করবেন', P(
      '"চ্যাট শুরু করুন" চাপুন, নিশ্চিত করুন যে আপনার বয়স ১৮ বা তার বেশি এবং নিয়মগুলো মানছেন — ব্যস। "শুধু বাংলাদেশ" বেছে নিলে বাংলাদেশের মানুষের সাথে মিলবে, "সারা বিশ্ব" বেছে নিলে যে কারও সাথে। আগ্রহ (যেমন ক্রিকেট, গান, কোডিং) যোগ করলে আগে একই আগ্রহের কাউকে খোঁজা হয়।')],
    ['অপরিচিতদের সাথে কথা বলা — নিরাপদে', P(
      '<strong>অপরিচিতদের সাথে কথা বলা</strong> মজার, কিন্তু সাবধান থাকা জরুরি। Stranger-এ লিংক, ফোন নম্বর, ইমেইল আর ফেসবুক/ইমো/হোয়াটসঅ্যাপ আইডি মেসেজে পাঠানো যায় না — সার্ভারেই ব্লক হয়। বাংলা, ইংরেজি আর বাংলিশে গালাগাল ফিল্টার করা হয়। প্রতিটি চ্যাটে রিপোর্ট ও ব্লক বোতাম আছে; ২৪ ঘণ্টায় তিনজন আলাদা মানুষ রিপোর্ট করলে সেই ব্যক্তির অ্যাক্সেস স্বয়ংক্রিয়ভাবে ২৪ ঘণ্টার জন্য বন্ধ হয়। কেউ টাকা, বিকাশ/নগদের তথ্য বা ছবি চাইলে সঙ্গে সঙ্গে রিপোর্ট করুন। জরুরি প্রয়োজনে ৯৯৯-এ কল করুন।')],
    ['বাংলা গ্রুপ চ্যাট', P(
      '<strong>বাংলা গ্রুপ চ্যাট</strong> হিসেবে "বাংলাদেশ" গ্রুপে যে কেউ যোগ দিতে পারেন। ঢুকলে গত ২৪ ঘণ্টার মেসেজ দেখা যায়; ২৪ ঘণ্টা পর মেসেজ মুছে ফেলা হয়। চাইলে নিজের প্রাইভেট গ্রুপ খুলে আমন্ত্রণ লিংক দিয়ে সর্বোচ্চ ২০ জনকে ডাকতে পারেন; গ্রুপের মালিক কাউকে সরাতে বা গ্রুপ বন্ধ করতে পারেন।')],
    ['শুধু টেক্সট, কম ডেটায়', P(
      'Stranger-এ কোনো ভিডিও, ভয়েস, ছবি বা ফাইল নেই — শুধু টেক্সট, আমাদের নিজস্ব স্টিকার (নাচতে থাকা বিড়ালসহ) আর ইমোজি রিঅ্যাকশন। তাই ৩জি বা কম ডেটাতেও ভালো চলে। পুরো অ্যাপ বাংলায় চালানো যায়, আর "আলাপ শুরুর প্রশ্ন" বোতাম বাংলায় প্রশ্ন দেয়।')],
    ['বেনামি বন্ধু', P(
      'ভালো আলাপ হলে দুজনেই "বন্ধু করুন" চাপুন — দুজনে না চাপলে বন্ধু হয় না। বন্ধুরা শুধু ডাকনাম আর অ্যাভাটার দেখেন; ফোন নম্বর বা সোশ্যাল মিডিয়া দিতে হয় না। বন্ধুর সাথে চ্যাট শুধু আপনার ডিভাইসে থাকে, আমাদের সার্ভারে নয়।')],
  ],
  faq: [
    ['Stranger কি সত্যিই ফ্রি?', 'হ্যাঁ, সম্পূর্ণ ফ্রি, সাইন-আপ বা কার্ড লাগে না। খুব ব্যস্ত দিনে কখনো "Stranger এখন পূর্ণ — কয়েক মিনিট পরে আবার চেষ্টা করুন" দেখাতে পারে।'],
    ['বাংলায় লেখা যাবে?', 'হ্যাঁ — বাংলা, ইংরেজি বা বাংলিশ, যেভাবে খুশি লিখুন। অ্যাপের ভাষাও বাংলা করা যায়।'],
    ['চ্যাট কি সেভ থাকে?', 'র‍্যান্ডম চ্যাট আর গ্রুপ চ্যাটের মেসেজ আমাদের সার্ভারে জমা থাকে না, বের হলে মুছে যায়। বন্ধুর চ্যাট শুধু আপনার ডিভাইসে থাকে। কাউকে রিপোর্ট করলে শুধু সেই চ্যাটের মেসেজ ৩০ দিন রাখা হয়।'],
  ],
  related: ['random-chat-bangladesh', 'bangla-chat-room', 'talk-to-strangers', 'make-friends-online'],
};
