// Stranger — Icebreaker questions (English + Bangla). The button puts one in the message box; the person can edit it
// before sending (it goes through the same filters as any message).
export const ICEBREAKERS = {
  en: [
    'If you could learn any skill in a week, what would it be?', 'What song is stuck in your head right now?',
    'Tea or coffee — and how do you take it?', 'What is the best thing that happened to you this week?',
    'If you could visit any city tomorrow, where would you go?', 'What are you studying or working on these days?',
    'What is a movie you can watch again and again?', 'Sunrise or sunset?', 'What food could you eat every day?',
    'What is a small thing that always makes you happy?', 'Which game have you played the most?',
    'If you had a free day with no phone, what would you do?', 'What is a hobby you want to start?',
    'Rain or sunshine — which is your weather?', 'What is the most useful app on your phone?',
    'Cats or dogs?', 'What was your favourite subject at school?', 'What is a book or show you recommend?',
    'If you could have any superpower, which one?', 'What is the best advice anyone gave you?',
    'Morning person or night owl?', 'What is your dream job?', 'Which season do you like most?',
    'What is something new you learned recently?', 'What is the last thing that made you laugh out loud?',
  ],
  bn: [
    'এক সপ্তাহে যেকোনো একটা দক্ষতা শিখতে পারলে কোনটা শিখতেন?', 'এখন মাথায় কোন গানটা ঘুরছে?',
    'চা না কফি — আর কীভাবে খান?', 'এই সপ্তাহে সবচেয়ে ভালো কী হয়েছে?', 'কাল যেকোনো শহরে যেতে পারলে কোথায় যেতেন?',
    'এখন কী পড়ছেন বা কী কাজ করছেন?', 'কোন সিনেমাটা বারবার দেখতে পারেন?', 'সূর্যোদয় না সূর্যাস্ত?',
    'কোন খাবারটা প্রতিদিন খেতে পারবেন?', 'কোন ছোট্ট জিনিস সবসময় আপনাকে খুশি করে?', 'কোন গেমটা সবচেয়ে বেশি খেলেছেন?',
    'ফোন ছাড়া একটা ছুটির দিন পেলে কী করতেন?', 'কোন শখটা শুরু করতে চান?', 'বৃষ্টি না রোদ — কোনটা আপনার আবহাওয়া?',
    'ফোনের সবচেয়ে কাজের অ্যাপ কোনটা?', 'বিড়াল না কুকুর?', 'স্কুলে প্রিয় বিষয় কোনটা ছিল?', 'কোন বই বা শো দেখতে বলবেন?',
    'যেকোনো একটা সুপারপাওয়ার পেলে কোনটা চাইতেন?', 'জীবনে পাওয়া সবচেয়ে ভালো পরামর্শ কোনটা?', 'সকালের মানুষ না রাতের?',
    'স্বপ্নের চাকরি কোনটা?', 'কোন ঋতু সবচেয়ে ভালো লাগে?', 'সম্প্রতি নতুন কী শিখেছেন?', 'শেষ কবে জোরে হেসেছিলেন, কী নিয়ে?',
  ],
};
let last = -1;
export function icebreaker(lang = 'en') {
  const list = ICEBREAKERS[lang] || ICEBREAKERS.en;
  let i = Math.floor(Math.random() * list.length);
  if (i === last) i = (i + 1) % list.length;
  last = i;
  return list[i];
}
