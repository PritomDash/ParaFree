// Safety & friendship tips shown one at a time under "Looking for a stranger…" (Part D).
export const TIPS = [
  ['You can become friends here without ever sharing your name, number or photo. 🎭', 'নাম, নাম্বার বা ছবি না দিয়েও এখানে বন্ধু হওয়া যায়। 🎭'],
  ['Never share your phone number, address or social media with someone you just met.', 'সদ্য পরিচিত কাউকে কখনো নাম্বার, ঠিকানা বা সোশ্যাল মিডিয়া দেবেন না।'],
  ['Liked the chat? Tap Add friend — you can keep talking, still anonymous.', 'চ্যাট ভালো লাগলে Add friend দিন — পরিচয় গোপন রেখেই কথা চালিয়ে যান।'],
  ['Anyone asking for money, photos or OTP codes is a scammer. Leave and report.', 'টাকা, ছবি বা OTP চাইলে সে প্রতারক। চ্যাট ছেড়ে রিপোর্ট করুন।'],
  ['Someone making you uncomfortable? Tap Next — no explanation needed.', 'অস্বস্তি লাগলে Next চাপুন — কোনো কারণ বলার দরকার নেই।'],
  ['Random chats disappear when they end. Only friend chats stay — on your device.', 'র‍্যান্ডম চ্যাট শেষ হলে মুছে যায়। শুধু বন্ধুদের চ্যাট থাকে — আপনার ফোনেই।'],
  ['Be kind. The person on the other side is a real human too. 💚', 'ভদ্র থাকুন। অপর পাশের মানুষটাও একজন মানুষ। 💚'],
  ['Calls with friends only work if you both turn them on.', 'বন্ধুর সাথে কল তখনই হবে যখন দুজনেই চালু করবেন।'],
  ['Pick interests to meet people who like the same things. 🏏🎵🎬', 'একই পছন্দের মানুষ পেতে ইন্টারেস্ট বেছে নিন। 🏏🎵🎬'],
  ['Nobody from Stranger will ever ask for bKash or Nagad money, a PIN or an OTP. Anyone who does is a scammer — leave and report.', 'Stranger-এর কেউ কখনো bKash বা Nagad-এ টাকা, PIN বা OTP চাইবে না। কেউ চাইলে সে প্রতারক — চ্যাট ছেড়ে রিপোর্ট করুন।'],
  ['18+ only. If someone seems younger, leave and report.', 'শুধু ১৮+। কাউকে কম বয়সী মনে হলে চ্যাট ছেড়ে রিপোর্ট করুন।'],
];
export const TIP_MS = 6000;   // one tip every 6 s
/** A shuffled order that never shows the same tip twice in a row (also across reshuffles). */
export function tipOrder(n = TIPS.length, last = -1, rnd = Math.random) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  if (n > 1 && a[0] === last) [a[0], a[1]] = [a[1], a[0]];
  return a;
}
