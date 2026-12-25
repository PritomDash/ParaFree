'use strict';
// Part C: the contact-sharing filter — every pattern blocks, and ordinary chat never does (false-positive cases).
// The app's copy must be byte-identical to stranger-core (it runs on the sender's device before sending).
const fs = require('node:fs'), path = require('node:path');
const { pathToFileURL } = require('node:url');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (name, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + name); } };
(async () => {
  const { contactBlock } = await import(pathToFileURL(path.join(ROOT, 'stranger-core', 'contact-filter.js')).href);
  const BLOCK = {
    phone: ['01712345678', '0171 234 5678', '0171-234-5678', '(0171) 234.5678', '+8801712345678', '+880 1712 345678', '880 1712345', '০১৭১২৩৪৫৬৭৮', '০১৭১ 234 ৫৬৭৮',
      '017 12 34', 'my number 017123', 'zero one seven one two three four five six', 'call 12345678', '1 2 3 4 5 6 7 8'],
    link: ['http://x.co', 'https://example.org/a', 'www.site', 'visit www . mysite', 'mysite.com', 'mysite dot com', 'my site.xyz', 'wa.me/88017', 't.me/someone', 'm.me/someone', 'fb.com/me', 'instagram.com/me', 'bit.ly/abc', 'abc.net'],
    email: ['me@mail.com', 'me (at) mail (dot) com', 'me [at] gmail [dot] com'],
    handle: ['@rahim_22', 'follow @abc', 'hi (@xy)'],
    app: ['whatsapp?', 'WhatsApp e aso', 'whatsap', 'watsap', 'wp te aso', 'wapp', 'হোয়াটসঅ্যাপ নাম্বার', 'insta', 'instagram e', 'ig te', 'ইনস্টা দাও', 'facebook e add dao', 'fb id', 'ফেসবুক', 'messenger e',
      'imo te', 'ইমো', 'telegram', 'tg te', 'টেলিগ্রাম', 'snapchat', 'snap id', 'sc id dao', 'tiktok', 'tik tok', 'viber', 'signal app e aso', 'signal id', 'signal number dao', 'discord', 'wp', 'my id dao', 'amar id nao', 'number dao', 'নাম্বার দাও', 'id dao', 'w h a t s a p p', 'i.n.s.t.a', 'WHATSAPP'],
  };
  for (const [why, list] of Object.entries(BLOCK)) for (const m of list) ok(`blocks (${why}): ${m}`, contactBlock(m) !== null);
  const ALLOW = ["I'm 22", 'i am 22 years old', '2 ghonta', '100 taka', '৫০০ টাকা', 'at 10:30', 'class 10', '2024 te', 'call me later', 'i have 3 cats and 2 dogs',
    'signals are weak', 'bad signal here', 'no signal in my area', 'snapped my fingers', 'oh snap', 'snap decision', 'snap e', 'signal', 'imogen', 'facebooking', 'wpm 80', 'figma', 'big', 'tiger', 'instant noodles', 'telegraph', 'my idea', 'amar idea', 'ki khobor?',
    'haha 😂😂', '🙂🙃🙂', 'ok ok ok', 'আমি ভালো আছি', 'kemon acho', 'bangladesh vs india', 'score 245/6', 'room 12', 'gg wp?'.replace('wp', 'well played'), '9.5/10', 'm.sc student', 'e.g. this', 'i.e. that', 'a.m.', 'u.s.a', 'version 2.0', 'it costs 1,500', 'meet at 7.30'];
  for (const m of ALLOW) ok(`allows: ${m}`, contactBlock(m) === null);
  ok('the app copy of filters.js is identical to stranger-core (abuse filter on the device for encrypted chats)', fs.readFileSync(path.join(ROOT, 'stranger', 'js', 'filters.js'), 'utf8') === fs.readFileSync(path.join(ROOT, 'stranger-core', 'filters.js'), 'utf8'));
  ok('the app copy is identical to stranger-core', fs.readFileSync(path.join(ROOT, 'stranger', 'js', 'contact-filter.js'), 'utf8') === fs.readFileSync(path.join(ROOT, 'stranger-core', 'contact-filter.js'), 'utf8'));
  console.log(`${pass} passed, ${fail} failed`);
  if (fail) process.exit(1);
})();
