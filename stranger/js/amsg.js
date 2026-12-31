// Stranger — 💌 Messages: anonymous messages left at my link (/m/<code>). The cards look like the confession posters:
// a soft gradient, a rounded card, the message in large Bangla-friendly type, an "anonymous" label and a small logo.
// Also the 1080 × 1920 "Share to story" picture (message on top, my optional reply under it, my link at the bottom).
// Drawn on this device; nothing is uploaded.
import { LOGO } from './story.js';

// 8 colour themes: [from, to, ink, label background]
export const THEMES = [
  ['#ff7aa2', '#b8336a', '#ffffff', 'rgba(255,255,255,.22)'],
  ['#5b3bd1', '#1f1a5e', '#f2edff', 'rgba(255,255,255,.18)'],
  ['#1fb98a', '#0b6b52', '#effff8', 'rgba(255,255,255,.2)'],
  ['#ffd36e', '#ff9f43', '#3b2400', 'rgba(0,0,0,.12)'],
  ['#1c2f5a', '#0f1730', '#e6ecff', 'rgba(255,255,255,.14)'],
  ['#ff9a8b', '#ff6a88', '#ffffff', 'rgba(255,255,255,.22)'],
  ['#43cea2', '#185a9d', '#ffffff', 'rgba(255,255,255,.2)'],
  ['#f7971e', '#d4145a', '#ffffff', 'rgba(255,255,255,.2)'],
];
const theme = (i) => THEMES[((Number(i) || 0) % THEMES.length + THEMES.length) % THEMES.length];

export const S = {
  en: {
    open: 'Open', replied: 'They replied to your message 💬', keep: 'They won’t see who you are. Messages are deleted after 30 days. No numbers, links or @handles.', notifTitle: '🔔 Turn on notifications — otherwise you won’t know when someone messages you', notifOn: 'Turn on notifications', later: 'Later',
    notifOff: '🔕 Notifications off — you may miss messages', turnOn: 'Turn on', iosFirst: 'Add Stranger to your Home Screen first to get notifications (iPhone):',
    iosSteps: ['Tap Share ⬆️ at the bottom of Safari', 'Tap “Add to Home Screen”', 'Open Stranger from your Home Screen, then turn on notifications'],
    ownTitle: 'This is your link.', ownBody: 'Share it to your story so friends can message you anonymously.', shareIt: '📸 Share to story / status',
    e2eSend: '🔒 End-to-end encrypted — locked on your phone; only the link owner’s app can open it. We can’t read it.', e2eLegacy: 'This link’s owner hasn’t opened the new app yet, so this message is sent the old way (not end-to-end encrypted).',
    warnSend: 'Check your message before sending', warnBody: 'We check messages on your phone (we can’t read them after they’re sent).',
    locked: '🔒 This message can’t be opened on this device.', lockedOld: 'Older messages can’t be opened on this device — new messages work. To bring them here, make a code under “The same account in another app or phone” (Me) on the device that can read them.',
    hiddenWords: 'Some words were hidden 🙈', showWords: 'Show them', hideWords: 'Hide them',
    repTitle: 'Report this message?', repBody: 'Messages are end-to-end encrypted, so we can’t see them. If you report, your phone sends THIS message’s text to our safety team with the report. That is the only time we see a message. The message is then removed from your inbox.', repYes: 'Report and send this message', repNo: 'Cancel',
    waitHint: 'Your request stays open until they answer.', notifyAsk: '🔔 Get a notification the moment they accept — then you can close this page.', notifyOn: '🔔 Turn on notifications',
    notifyDone: '✅ Notifications on — we’ll ping you when they accept. You can close this page; your request stays open.', notifyAlready: '🔔 Notifications are on — you can close this page. We’ll ping you when they accept.',
    notifyKeep: 'Keep this page open — if you leave, your request ends after a minute.', ownerAway: 'They’re not in the app right now — they’ll see your request when they open it.',
    leaveInstead: '💌 Leave a message instead', cancelReq: 'Cancel request', reqCancelled: 'Request cancelled.', acceptedOpen: '✅ They accepted — your chat is open.',
    reqAway: '👋 Left the page — Accept and they’ll get a notification', reqMissed: '⏰ Missed — they left before you answered', reqMissedOk: 'OK', reqSaved: 'They’re not on the page — your message waits for them, and they’ve been notified.', reqMissedH: 'Missed',
    waitingFor: (n) => 'Waiting for ' + n + ' to accept…', notActive: 'This Guess Me link isn’t active anymore — make your own ✨', home: 'Go to the home page',
    inbox: '💌 Messages', empty: 'No messages yet. Share your link — people can leave you an anonymous message here.', anon: 'anonymous',
    reply: '💬 Reply', story: '📸 Share to story', del: 'Delete', report: 'Report', block: 'Block', delAsk: 'Delete this message?', blockAsk: 'Block whoever sent this? Their messages disappear and new ones won’t reach you.',
    reported: 'Reported. Thank you — we’ll look at it.', blocked: 'Blocked.', deleted: 'Deleted.', replyGone: 'They can’t be reached any more.',
    leave: '💌 Leave a message', leaveTitle: 'Leave an anonymous message 💌', offline: 'They’re not online right now. Leave an anonymous message 💌', send: 'Send anonymously',
    sent: 'Sent anonymously 💌 They’ll see it in their Messages.', ph: 'Write something kind…', left: (n) => n + ' left',
    'err.limit_link': 'You can leave 3 messages on this link a day.', 'err.limit_hour': 'That’s a lot of messages — try again in a while.', 'err.off': 'This link isn’t active.',
    'err.too_long': 'Max 300 characters.', 'err.empty': 'Write a message first.', 'err.mask_is_you': 'This is your own link.',
    contact: 'No numbers, links or @handles — that keeps everyone safe.', abuse: 'Please keep it kind.', storyReply: 'Your reply (optional, shown on the picture)',
    storyFoot: 'Message me anonymously too 👉', selfharm: 'This message might be from someone who is struggling. If you or they need to talk, কান পেতে রই offers free emotional support; in an emergency call 999.',
    ago: (s) => (s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'),
    handleTitle: 'Choose your link name', handleHint: '1–20 English letters, numbers, dot or underscore. Change it whenever you like.', checking: 'Checking…', available: 'Available',
    handleSave: 'Save', handleSaved: 'Your new link is ready ✅', sugTitle: 'Free right now — tap one:', sugMore: '🔄 Show more', warnTitle: 'Change your link name?',
    warn: (old) => 'If you change your name, your old link (' + old + ') will stop working. People you shared the old link with won’t be able to message you any more. You’ll need to share the new link again.',
    warnYes: 'Yes, change it', warnNo: 'Cancel',
    'h.handle_taken': 'This name is taken', 'h.handle_length': '1–20 characters', 'h.handle_empty': 'Type a name — or tap one below', 'h.handle_chars': 'Only English letters, numbers, dot or underscore (no dot at the start or end)',
    'h.handle_reserved': 'This name can’t be used', 'h.handle_language': 'Please choose a kinder name', 'h.handle_contact': 'No phone numbers or contact details', 'h.handle_week': 'You can change your link once a week',
    sentDone: 'Message sent ✅', ownTitle2: '✨ Make your own link', ownHint: 'Friends can message you anonymously too — no sign-up.', ownBtn: 'Now make your own link 👀', ownReady: 'Your link is ready 🎉',
  },
  bn: {
    open: 'খোলো', replied: 'তোমার message-এর reply দিয়েছে 💬', keep: 'ও দেখবে না তুমি কে। Message ৩০ দিন পর মুছে যায়। নম্বর, link বা @ID দেওয়া যাবে না।', notifTitle: '🔔 Notification on করো, নাহলে message miss করবে', notifOn: '🔔 Notification on করো', later: 'পরে',
    notifOff: '🔕 Notification off — message miss হতে পারে', turnOn: 'On করো', iosFirst: 'Notification পেতে আগে home screen-এ যোগ করো (iPhone):',
    iosSteps: ['Safari-র নিচে Share ⬆️ চাপো', '“Add to Home Screen” চাপো', 'Home screen থেকে খুলে notification on করো'],
    ownTitle: 'এটা তোমার link।', ownBody: 'Story-তে share করো — বন্ধুরা তোমাকে anonymous message দিতে পারবে।', shareIt: '📸 Story / status-এ share',
    e2eSend: '🔒 End-to-end encrypted — তোমার ফোনেই লক হয়; শুধু লিংকের মালিকের অ্যাপ খুলতে পারবে। আমরা পড়তে পারি না।', e2eLegacy: 'এই লিংকের মালিক এখনো নতুন অ্যাপ খোলেনি, তাই এই মেসেজটা পুরনো নিয়মে যাবে (end-to-end encrypted নয়)।',
    warnSend: 'পাঠানোর আগে মেসেজটা দেখে নাও', warnBody: 'মেসেজ তোমার ফোনেই চেক হয় (পাঠানোর পর আমরা পড়তে পারি না)।',
    locked: '🔒 এই মেসেজটা এই ডিভাইসে খোলা যাচ্ছে না।', lockedOld: 'পুরনো মেসেজ এই ডিভাইসে খোলা যাচ্ছে না — নতুন মেসেজ ঠিকঠাক আসবে। পুরনোগুলো আনতে যে ডিভাইসে পড়া যায়, সেখানে Me-তে “অন্য app বা ফোনে একই account” থেকে কোড বানাও।',
    hiddenWords: 'কিছু শব্দ লুকানো হয়েছে 🙈', showWords: 'দেখাও', hideWords: 'লুকাও',
    repTitle: 'মেসেজটা রিপোর্ট করবে?', repBody: 'মেসেজ end-to-end encrypted, তাই আমরা দেখতে পাই না। রিপোর্ট করলে তোমার ফোন শুধু এই মেসেজের লেখাটা রিপোর্টের সাথে আমাদের safety টিমকে পাঠাবে। শুধু তখনই আমরা কোনো মেসেজ দেখি। এরপর মেসেজটা তোমার ইনবক্স থেকে সরে যাবে।', repYes: 'রিপোর্ট করো ও মেসেজটা পাঠাও', repNo: 'বাতিল',
    waitHint: 'ও উত্তর না দেওয়া পর্যন্ত তোমার request খোলা থাকবে।', notifyAsk: '🔔 ও accept করলেই notification পেতে চাও? তাহলে এই পেজ বন্ধ করলেও চলবে।', notifyOn: '🔔 Notification চালু করো',
    notifyDone: '✅ Notification চালু — ও accept করলেই জানাবো। পেজ বন্ধ করলেও request খোলা থাকবে।', notifyAlready: '🔔 Notification চালু আছে — পেজ বন্ধ করলেও চলবে, ও accept করলেই জানাবো।',
    notifyKeep: 'এই পেজটা খোলা রাখো — চলে গেলে এক মিনিট পর request শেষ হয়ে যাবে।', ownerAway: 'ও এখন অ্যাপে নেই — খুললেই তোমার request দেখবে।',
    leaveInstead: '💌 বরং একটা message রেখে যাও', cancelReq: 'Request বাতিল করো', reqCancelled: 'Request বাতিল হয়েছে।', acceptedOpen: '✅ ও accept করেছে — তোমাদের chat খোলা।',
    reqAway: '👋 পেজ থেকে চলে গেছে — Accept করলে ও notification পাবে', reqMissed: '⏰ মিস হয়েছে — তুমি উত্তর দেওয়ার আগেই চলে গেছে', reqMissedOk: 'ঠিক আছে', reqSaved: 'ও এখন পেজে নেই — তোমার message ওর জন্য থাকবে, ওকে notification পাঠানো হয়েছে।', reqMissedH: 'মিস হয়েছে',
    waitingFor: (n) => n + ' রাজি হওয়ার অপেক্ষা…', notActive: 'এই Guess Me link-টা আর চালু নেই — নিজের link বানাও ✨', home: 'হোম পেজে যাও',
    inbox: '💌 Message', empty: 'এখনো কোনো message নেই। Link-টা share করো — যে কেউ এখানে তোমাকে anonymous message রেখে যেতে পারবে।', anon: 'বেনামি',
    reply: '💬 Reply দাও', story: '📸 Story-তে share', del: 'মুছে ফেলো', report: 'রিপোর্ট', block: 'ব্লক', delAsk: 'মেসেজটা মুছে ফেলবে?', blockAsk: 'যে পাঠিয়েছে তাকে ব্লক করবে? তার মেসেজগুলো মুছে যাবে, নতুন মেসেজও আর আসবে না।',
    reported: 'রিপোর্ট হয়েছে। ধন্যবাদ — আমরা দেখব।', blocked: 'ব্লক হয়েছে।', deleted: 'মুছে ফেলা হয়েছে।', replyGone: 'তাকে আর পাওয়া যাচ্ছে না।',
    leave: '💌 Message রেখে যাও', leaveTitle: 'একটা anonymous message রেখে যাও 💌', offline: 'ও এখন online নেই। একটা anonymous message রেখে যাও 💌', send: 'Anonymous-ভাবে পাঠাও',
    sent: 'Anonymous-ভাবে পাঠানো হয়েছে 💌 ও ওর inbox-এ দেখতে পাবে।', ph: 'সুন্দর কিছু লেখো…', left: (n) => n + ' বাকি',
    'err.limit_link': 'এই লিংকে দিনে ৩টা মেসেজ রাখা যায়।', 'err.limit_hour': 'অনেক মেসেজ হয়ে গেছে — একটু পরে চেষ্টা করো।', 'err.off': 'এই লিংকটা চালু নেই।',
    'err.too_long': 'সর্বোচ্চ ৩০০ অক্ষর।', 'err.empty': 'আগে কিছু লেখো।', 'err.mask_is_you': 'এটা তোমার নিজের লিংক।',
    contact: 'নম্বর, লিংক বা @আইডি দেওয়া যাবে না — এতে সবাই নিরাপদ থাকে।', abuse: 'দয়া করে ভদ্রভাবে লেখো।', storyReply: 'তোমার উত্তর (ইচ্ছা হলে — ছবিতে দেখাবে)',
    storyFoot: 'আমাকেও anonymous message করো 👉', selfharm: 'যে লিখেছে সে হয়তো কষ্টে আছে। কথা বলতে চাইলে কান পেতে রই (বিনামূল্যে মানসিক সহায়তা) আছে, আর জরুরি বিপদে ৯৯৯-এ কল করো।',
    ago: (s) => { const b = (n) => String(n).replace(/[0-9]/g, (c) => '০১২৩৪৫৬৭৮৯'[c]); return s < 60 ? 'এইমাত্র' : s < 3600 ? b(Math.round(s / 60)) + ' মিনিট আগে' : s < 86400 ? b(Math.round(s / 3600)) + ' ঘণ্টা আগে' : b(Math.round(s / 86400)) + ' দিন আগে'; },
    handleTitle: 'লিংকের নাম বেছে নাও', handleHint: '১–২০ অক্ষর: ইংরেজি অক্ষর, সংখ্যা, ডট বা আন্ডারস্কোর। যখন খুশি বদলাতে পারবে।', checking: 'দেখছি…', available: 'পাওয়া যাচ্ছে',
    handleSave: 'সেভ করো', handleSaved: 'তোমার নতুন লিংক তৈরি ✅', sugTitle: 'এগুলো খালি আছে — একটায় চাপ দাও:', sugMore: '🔄 আরো দেখাও', warnTitle: 'লিংকের নাম বদলাবে?',
    warn: (old) => 'নাম বদলালে তোমার আগের লিংকটা (' + old + ') আর কাজ করবে না। যাদের সাথে আগের লিংক শেয়ার করেছো, তারা আর তোমাকে মেসেজ পাঠাতে পারবে না। নতুন লিংকটা আবার শেয়ার করতে হবে।',
    warnYes: 'হ্যাঁ, বদলাও', warnNo: 'বাতিল',
    'h.handle_taken': 'এই নামটা নেওয়া হয়ে গেছে', 'h.handle_length': '১–২০ অক্ষর', 'h.handle_empty': 'একটা নাম লেখো — বা নিচের একটায় চাপ দাও', 'h.handle_chars': 'শুধু ইংরেজি অক্ষর, সংখ্যা, ডট বা আন্ডারস্কোর (ডট শুরুতে বা শেষে নয়)',
    'h.handle_reserved': 'এই নামটা নেওয়া যাবে না', 'h.handle_language': 'একটু ভদ্র নাম বেছে নাও', 'h.handle_contact': 'ফোন নম্বর বা যোগাযোগের তথ্য দেওয়া যাবে না', 'h.handle_week': 'লিংক সপ্তাহে একবার বদলানো যায়',
    sentDone: '✅ Message পাঠানো হয়েছে — anonymous-ভাবে!', ownTitle2: '✨ নিজের link বানাও', ownHint: 'জানতে চাও বন্ধুরা তোমাকে নিয়ে আসলে কী ভাবে? 👀 ওরাও তোমাকে anonymous message করবে — sign-up লাগবে না।', ownBtn: '✨ এবার নিজের Guess Me link বানাও', ownReady: 'তোমার লিংক তৈরি 🎉',
  },
};
export const str = (lang) => S[lang === 'bn' ? 'bn' : 'en'];

/** one message as a poster card (inbox) */
export function amsgCard(h, m, lang) {
  const [c1, c2, ink, lab] = theme(m.theme), L = str(lang);
  const size = [...m.text].length < 60 ? 24 : [...m.text].length < 140 ? 20 : 17;
  return h('div', { class: 'am-card' + (m.read ? '' : ' unread'), style: `background:linear-gradient(135deg,${c1},${c2});color:${ink}` },
    h('div', { class: 'am-top' }, h('span', { class: 'am-anon', style: `background:${lab}`, text: '🎭 ' + L.anon }), h('span', { class: 'am-when', text: L.ago((Date.now() - m.at) / 1000) })),
    h('p', { class: 'am-text', style: `font-size:${size}px`, text: m.text }),
    h('div', { class: 'am-logo', 'aria-hidden': 'true', svg: LOGO.replace('width="120" height="120"', 'width="22" height="22"') }));
}

const FONT = '"Hind Siliguri", "Noto Sans Bengali", "Nirmala UI", "Segoe UI", system-ui, sans-serif';
function wrap(c, text, max) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let cur = '';
    for (const w of para.split(' ')) { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; }
    out.push(cur);
  }
  return out;
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const svgImg = (svg) => new Promise((res) => { const u = URL.createObjectURL(new Blob([svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')], { type: 'image/svg+xml' })), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); res(null); }; i.src = u; });

/** → a PNG File, 1080 × 1920: the message card on top, my reply under it (optional), my link at the bottom */
const STORY_FOOT = 'আমাকেও বেনামে মেসেজ করো 👉';
export async function amsgStory(m, reply, linkShown, lang) {
  try { await document.fonts.load('700 60px "Hind Siliguri"', 'অআ'); } catch (_) {}
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), [c1, c2, ink, lab] = theme(m.theme), L = str(lang);
  const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#04291F'); bg.addColorStop(0.55, '#063D2E'); bg.addColorStop(1, '#0A6B4A');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.06)'; for (const [x, y, r] of [[120, 300, 230], [1000, 760, 300], [90, 1600, 260]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  const logo = await svgImg(LOGO); if (logo) c.drawImage(logo, 90, 270, 72, 72);
  c.fillStyle = '#fff'; c.font = `800 54px ${FONT}`; c.textBaseline = 'middle'; c.fillText('Guess Me BD', 180, 308);
  // the message card
  const x = 90, w = W - 180, y = 400;
  let fs = 64; c.font = `700 ${fs}px ${FONT}`; let lines = wrap(c, m.text, w - 120);
  while (lines.length > 8 && fs > 40) { fs -= 4; c.font = `700 ${fs}px ${FONT}`; lines = wrap(c, m.text, w - 120); }
  lines = lines.slice(0, 10);
  const lh = fs * 1.45, ch = Math.max(520, 220 + lines.length * lh);
  const g = c.createLinearGradient(x, y, x + w, y + ch); g.addColorStop(0, c1); g.addColorStop(1, c2);
  c.save(); rr(c, x, y, w, ch, 56); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 60; c.shadowOffsetY = 24; c.fillStyle = g; c.fill(); c.restore();
  c.fillStyle = lab; rr(c, x + 56, y + 50, 300, 64, 32); c.fill();
  c.fillStyle = ink; c.font = `700 34px ${FONT}`; c.fillText('🎭 ' + L.anon, x + 80, y + 83);
  c.font = `700 ${fs}px ${FONT}`; c.textBaseline = 'alphabetic';
  lines.forEach((l, i) => c.fillText(l, x + 60, y + 200 + i * lh));
  let yy = y + ch + 60;
  if (reply && reply.trim()) {   // my reply, as a white chat bubble
    c.font = `600 46px ${FONT}`; const rl = wrap(c, reply.trim(), w - 120).slice(0, 5), rh = 70 + rl.length * 64;
    c.fillStyle = '#fff'; rr(c, x + 80, yy, w - 80, rh, 44); c.fill();
    c.fillStyle = '#0c2a20'; rl.forEach((l, i) => c.fillText(l, x + 130, yy + 78 + i * 64));
    yy += rh + 50;
  }
  // the link, at the bottom (above the story apps' own buttons)
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(255,255,255,.92)'; c.font = `600 44px ${FONT}`; c.fillText(STORY_FOOT, W / 2, 1500);   // (always Bangla, above the guessme.parafree.app link)
  c.fillStyle = '#F2545B'; rr(c, 110, 1550, W - 220, 116, 58); c.fill();
  c.fillStyle = '#fff'; let ls = 50; c.font = `700 ${ls}px ${FONT}`; while (c.measureText(linkShown).width > W - 300 && ls > 28) { ls -= 2; c.font = `700 ${ls}px ${FONT}`; }
  c.fillText(linkShown, W / 2, 1609);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  return blob ? new File([blob], 'stranger-message.png', { type: 'image/png' }) : null;
}
