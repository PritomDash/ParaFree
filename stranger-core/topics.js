// Stranger — curated fun topics for public group chats (English + Bangla). The source of truth: the app's
// /stranger/topics.json is generated from this file (scripts/build-stranger-topics.js; a test checks they match).
// Rules for adding topics: light and friendly only — sports, food, movies, music, tech, student life, "would you
// rather". NO politics, religion, real private individuals or tragedies.

/** Hot Topic debates: Team A vs Team B. A new one every 4 hours (different per group). */
export const HOT = [
  { id: 'h01', cat: 'food', en: { q: 'Biryani or khichuri on a rainy day?', a: 'Biryani', b: 'Khichuri' }, bn: { q: 'বৃষ্টির দিনে বিরিয়ানি নাকি খিচুড়ি?', a: 'বিরিয়ানি', b: 'খিচুড়ি' } },
  { id: 'h02', cat: 'food', en: { q: 'Tea or coffee?', a: 'Tea', b: 'Coffee' }, bn: { q: 'চা নাকি কফি?', a: 'চা', b: 'কফি' } },
  { id: 'h03', cat: 'food', en: { q: 'Pineapple on pizza?', a: 'Yes, please', b: 'Never' }, bn: { q: 'পিৎজায় আনারস?', a: 'অবশ্যই', b: 'কখনো না' } },
  { id: 'h04', cat: 'food', en: { q: 'Fuchka or chotpoti?', a: 'Fuchka', b: 'Chotpoti' }, bn: { q: 'ফুচকা নাকি চটপটি?', a: 'ফুচকা', b: 'চটপটি' } },
  { id: 'h05', cat: 'food', en: { q: 'Sweet breakfast or savoury breakfast?', a: 'Sweet', b: 'Savoury' }, bn: { q: 'সকালের নাস্তা মিষ্টি নাকি ঝাল?', a: 'মিষ্টি', b: 'ঝাল' } },
  { id: 'h06', cat: 'sports', en: { q: 'Cricket or football — which is more fun to watch?', a: 'Cricket', b: 'Football' }, bn: { q: 'দেখতে বেশি মজা কোনটা — ক্রিকেট নাকি ফুটবল?', a: 'ক্রিকেট', b: 'ফুটবল' } },
  { id: 'h07', cat: 'sports', en: { q: 'T20 or Test cricket?', a: 'T20', b: 'Test' }, bn: { q: 'টি-টোয়েন্টি নাকি টেস্ট ক্রিকেট?', a: 'টি-টোয়েন্টি', b: 'টেস্ট' } },
  { id: 'h08', cat: 'sports', en: { q: 'Watch the match at home or with a big crowd?', a: 'At home', b: 'Big crowd' }, bn: { q: 'খেলা দেখবেন বাসায় নাকি অনেক মানুষের সাথে?', a: 'বাসায়', b: 'অনেকের সাথে' } },
  { id: 'h09', cat: 'sports', en: { q: 'Morning workout or evening workout?', a: 'Morning', b: 'Evening' }, bn: { q: 'সকালে ব্যায়াম নাকি সন্ধ্যায়?', a: 'সকালে', b: 'সন্ধ্যায়' } },
  { id: 'h10', cat: 'movies', en: { q: 'Movies at the cinema or at home?', a: 'Cinema', b: 'Home' }, bn: { q: 'সিনেমা হলে নাকি বাসায়?', a: 'হলে', b: 'বাসায়' } },
  { id: 'h11', cat: 'movies', en: { q: 'Horror or comedy for movie night?', a: 'Horror', b: 'Comedy' }, bn: { q: 'মুভি নাইটে হরর নাকি কমেডি?', a: 'হরর', b: 'কমেডি' } },
  { id: 'h12', cat: 'movies', en: { q: 'Read the book first or watch the film first?', a: 'Book first', b: 'Film first' }, bn: { q: 'আগে বই পড়বেন নাকি আগে মুভি দেখবেন?', a: 'আগে বই', b: 'আগে মুভি' } },
  { id: 'h13', cat: 'movies', en: { q: 'Binge a whole series or one episode a day?', a: 'Binge it', b: 'One a day' }, bn: { q: 'পুরো সিরিজ একবারে নাকি দিনে এক পর্ব?', a: 'একবারে', b: 'দিনে এক পর্ব' } },
  { id: 'h14', cat: 'music', en: { q: 'Old songs or new songs?', a: 'Old songs', b: 'New songs' }, bn: { q: 'পুরোনো গান নাকি নতুন গান?', a: 'পুরোনো', b: 'নতুন' } },
  { id: 'h15', cat: 'music', en: { q: 'Music while studying: yes or no?', a: 'Yes', b: 'No' }, bn: { q: 'পড়ার সময় গান: হ্যাঁ নাকি না?', a: 'হ্যাঁ', b: 'না' } },
  { id: 'h16', cat: 'music', en: { q: 'Live concert or studio version?', a: 'Live', b: 'Studio' }, bn: { q: 'লাইভ কনসার্ট নাকি স্টুডিও ভার্সন?', a: 'লাইভ', b: 'স্টুডিও' } },
  { id: 'h17', cat: 'tech', en: { q: 'Dark mode or light mode?', a: 'Dark mode', b: 'Light mode' }, bn: { q: 'ডার্ক মোড নাকি লাইট মোড?', a: 'ডার্ক', b: 'লাইট' } },
  { id: 'h18', cat: 'tech', en: { q: 'Phone or laptop — which could you live without for a week?', a: 'No phone', b: 'No laptop' }, bn: { q: 'এক সপ্তাহ কোনটা ছাড়া চলবে — ফোন নাকি ল্যাপটপ?', a: 'ফোন ছাড়া', b: 'ল্যাপটপ ছাড়া' } },
  { id: 'h19', cat: 'tech', en: { q: 'Voice notes or text messages?', a: 'Voice notes', b: 'Text' }, bn: { q: 'ভয়েস মেসেজ নাকি টেক্সট?', a: 'ভয়েস', b: 'টেক্সট' } },
  { id: 'h20', cat: 'tech', en: { q: 'Games on mobile or on PC / console?', a: 'Mobile', b: 'PC / console' }, bn: { q: 'গেম মোবাইলে নাকি পিসি / কনসোলে?', a: 'মোবাইল', b: 'পিসি / কনসোল' } },
  { id: 'h21', cat: 'student', en: { q: 'Study at night or early morning?', a: 'Night owl', b: 'Early bird' }, bn: { q: 'রাতে পড়া নাকি ভোরে?', a: 'রাতে', b: 'ভোরে' } },
  { id: 'h22', cat: 'student', en: { q: 'Group study or studying alone?', a: 'Group', b: 'Alone' }, bn: { q: 'গ্রুপ স্টাডি নাকি একা পড়া?', a: 'গ্রুপে', b: 'একা' } },
  { id: 'h23', cat: 'student', en: { q: 'Handwritten notes or typed notes?', a: 'Handwritten', b: 'Typed' }, bn: { q: 'হাতে লেখা নোট নাকি টাইপ করা?', a: 'হাতে লেখা', b: 'টাইপ করা' } },
  { id: 'h24', cat: 'student', en: { q: 'Front bench or back bench?', a: 'Front bench', b: 'Back bench' }, bn: { q: 'সামনের বেঞ্চ নাকি পেছনের বেঞ্চ?', a: 'সামনে', b: 'পেছনে' } },
  { id: 'h25', cat: 'student', en: { q: 'Finish homework early or the night before?', a: 'Early', b: 'Night before' }, bn: { q: 'হোমওয়ার্ক আগেভাগে নাকি আগের রাতে?', a: 'আগেভাগে', b: 'আগের রাতে' } },
  { id: 'h26', cat: 'wyr', en: { q: 'Would you rather be able to fly or be invisible?', a: 'Fly', b: 'Invisible' }, bn: { q: 'উড়তে পারা নাকি অদৃশ্য হতে পারা?', a: 'উড়তে পারা', b: 'অদৃশ্য হওয়া' } },
  { id: 'h27', cat: 'wyr', en: { q: 'Would you rather live by the sea or in the mountains?', a: 'Sea', b: 'Mountains' }, bn: { q: 'সমুদ্রের ধারে থাকবেন নাকি পাহাড়ে?', a: 'সমুদ্র', b: 'পাহাড়' } },
  { id: 'h28', cat: 'wyr', en: { q: 'Would you rather time-travel to the past or the future?', a: 'Past', b: 'Future' }, bn: { q: 'টাইম ট্রাভেল: অতীতে নাকি ভবিষ্যতে?', a: 'অতীতে', b: 'ভবিষ্যতে' } },
  { id: 'h29', cat: 'wyr', en: { q: 'Would you rather have a cat or a dog?', a: 'Cat', b: 'Dog' }, bn: { q: 'বিড়াল পুষবেন নাকি কুকুর?', a: 'বিড়াল', b: 'কুকুর' } },
  { id: 'h30', cat: 'wyr', en: { q: 'Summer or winter?', a: 'Summer', b: 'Winter' }, bn: { q: 'গ্রীষ্ম নাকি শীত?', a: 'গ্রীষ্ম', b: 'শীত' } },
];

/** Question of the day (one per day, the same everywhere). */
export const QOTD = [
  { id: 'q01', en: 'What is a small thing that made you smile this week?', bn: 'এই সপ্তাহে ছোট কোন জিনিসটা আপনাকে হাসিয়েছে?' },
  { id: 'q02', en: 'Which food could you eat every day?', bn: 'কোন খাবার প্রতিদিন খেতে পারবেন?' },
  { id: 'q03', en: 'What song is stuck in your head right now?', bn: 'এখন কোন গানটা মাথায় ঘুরছে?' },
  { id: 'q04', en: 'What is a skill you would love to learn?', bn: 'কোন দক্ষতাটা শিখতে খুব ইচ্ছে করে?' },
  { id: 'q05', en: 'What is the best movie you watched this year?', bn: 'এ বছর দেখা সেরা মুভি কোনটা?' },
  { id: 'q06', en: 'Where would you go on a free one-day trip?', bn: 'এক দিনের ফ্রি ট্রিপ পেলে কোথায় যাবেন?' },
  { id: 'q07', en: 'What is your favourite way to relax?', bn: 'আরাম করার আপনার প্রিয় উপায় কী?' },
  { id: 'q08', en: 'Which app do you open first in the morning?', bn: 'সকালে প্রথম কোন অ্যাপ খোলেন?' },
  { id: 'q09', en: 'What is the funniest thing that happened in class or at work?', bn: 'ক্লাসে বা কাজে ঘটা সবচেয়ে মজার ঘটনা কী?' },
  { id: 'q10', en: 'What is a game you could play for hours?', bn: 'কোন গেম ঘণ্টার পর ঘণ্টা খেলতে পারেন?' },
  { id: 'q11', en: 'What is your go-to snack?', bn: 'আপনার প্রিয় নাস্তা কী?' },
  { id: 'q12', en: 'Which season do you love most, and why?', bn: 'কোন ঋতু সবচেয়ে প্রিয়, আর কেন?' },
  { id: 'q13', en: 'What is a hobby you started recently?', bn: 'সম্প্রতি কোন শখ শুরু করেছেন?' },
  { id: 'q14', en: 'What is the best advice a teacher ever gave you?', bn: 'কোনো শিক্ষকের দেওয়া সেরা পরামর্শ কী ছিল?' },
  { id: 'q15', en: 'If you could master one instrument, which would it be?', bn: 'একটা বাদ্যযন্ত্র দারুণভাবে বাজাতে পারলে কোনটা হতো?' },
  { id: 'q16', en: 'What is your dream weekend?', bn: 'আপনার স্বপ্নের ছুটির দিন কেমন?' },
  { id: 'q17', en: 'What is a sport you would like to try?', bn: 'কোন খেলাটা একবার চেষ্টা করতে চান?' },
  { id: 'q18', en: 'Which cartoon did you love as a kid?', bn: 'ছোটবেলায় কোন কার্টুন খুব প্রিয় ছিল?' },
  { id: 'q19', en: 'What is a tech gadget you would like to own?', bn: 'কোন গ্যাজেটটা কিনতে ইচ্ছে করে?' },
  { id: 'q20', en: 'What is your favourite street food?', bn: 'প্রিয় স্ট্রিট ফুড কোনটা?' },
];

/** "Would you rather" button (a question for the box; nothing is sent until you press Send). */
export const WYR = [
  { id: 'w01', en: 'Would you rather never use social media again or never watch another movie?', bn: 'আর কখনো সোশ্যাল মিডিয়া না, নাকি আর কখনো মুভি না?' },
  { id: 'w02', en: 'Would you rather always be 10 minutes early or 10 minutes late?', bn: 'সবসময় ১০ মিনিট আগে, নাকি ১০ মিনিট দেরিতে?' },
  { id: 'w03', en: 'Would you rather speak every language or play every instrument?', bn: 'সব ভাষা বলতে পারা, নাকি সব বাদ্যযন্ত্র বাজাতে পারা?' },
  { id: 'w04', en: 'Would you rather eat only rice or only bread for a month?', bn: 'এক মাস শুধু ভাত, নাকি শুধু রুটি?' },
  { id: 'w05', en: 'Would you rather have no internet for a week or no electricity for a day?', bn: 'এক সপ্তাহ ইন্টারনেট ছাড়া, নাকি এক দিন বিদ্যুৎ ছাড়া?' },
  { id: 'w06', en: 'Would you rather be a famous singer or a famous athlete?', bn: 'বিখ্যাত গায়ক, নাকি বিখ্যাত খেলোয়াড়?' },
  { id: 'w07', en: 'Would you rather read minds or see one day into the future?', bn: 'মনের কথা পড়তে পারা, নাকি এক দিন ভবিষ্যৎ দেখতে পারা?' },
  { id: 'w08', en: 'Would you rather have a pet dragon or a pet unicorn?', bn: 'পোষা ড্রাগন, নাকি পোষা ইউনিকর্ন?' },
  { id: 'w09', en: 'Would you rather explore space or the deep ocean?', bn: 'মহাকাশ ঘুরে দেখা, নাকি গভীর সমুদ্র?' },
  { id: 'w10', en: 'Would you rather give up sweets or give up spicy food?', bn: 'মিষ্টি ছাড়বেন, নাকি ঝাল খাবার ছাড়বেন?' },
  { id: 'w11', en: 'Would you rather have super speed or super strength?', bn: 'অনেক দ্রুত ছুটতে পারা, নাকি অনেক শক্তিশালী হওয়া?' },
  { id: 'w12', en: 'Would you rather live without music or without movies?', bn: 'গান ছাড়া বাঁচবেন, নাকি মুভি ছাড়া?' },
];

export const HOT_EVERY_MS = 4 * 3600 * 1000;
const DAY_MS = 24 * 3600 * 1000;
/** The Hot Topic slot number (changes every 4 hours) */
export const hotSlot = (now = Date.now()) => Math.floor(now / HOT_EVERY_MS);
/** Each public group gets a different topic in the same slot (offset by the group's index). */
export const hotTopic = (slot, groupIndex = 0) => HOT[((slot + groupIndex * 7) % HOT.length + HOT.length) % HOT.length];
export const dayNumber = (now = Date.now()) => Math.floor(now / DAY_MS);
export const questionOfDay = (now = Date.now()) => QOTD[dayNumber(now) % QOTD.length];
