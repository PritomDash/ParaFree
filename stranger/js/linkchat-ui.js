// Saved anonymous-link chats — the words of the 🔗 লিংক tab, the বেনামি ইনবক্স and the link-chat screen, plus the
// anonymous names ("বেনামি প্যাঁচা"). The name list must match stranger-core/linkchat.js (the server uses it in pushes;
// tests/stranger-linkchat.test.js checks they are the same).
export const LC_ALIAS = {
  bn: ['প্যাঁচা', 'শিয়াল', 'বিড়াল', 'খরগোশ', 'হরিণ', 'ময়না', 'টিয়া', 'দোয়েল', 'কাঠবিড়ালি', 'পান্ডা', 'বাঘ', 'হাতি', 'ডলফিন', 'প্রজাপতি', 'জোনাকি', 'চড়ুই', 'মাছরাঙা', 'কচ্ছপ', 'ময়ূর', 'বক'],
  en: ['Owl', 'Fox', 'Cat', 'Rabbit', 'Deer', 'Myna', 'Parrot', 'Magpie', 'Squirrel', 'Panda', 'Tiger', 'Elephant', 'Dolphin', 'Butterfly', 'Firefly', 'Sparrow', 'Kingfisher', 'Turtle', 'Peacock', 'Heron'],
};
export const lcAliasName = (i, lang) => {
  const k = ((Number(i) || 0) % LC_ALIAS.en.length + LC_ALIAS.en.length) % LC_ALIAS.en.length;
  return lang === 'bn' ? 'বেনামি ' + LC_ALIAS.bn[k] : 'Anonymous ' + LC_ALIAS.en[k];
};
/** the name shown for the other side: their Mask (without the #number) or the anonymous name */
export const lcPeerName = (peer, lang) => (peer && peer.nick ? String(peer.nick).replace(/\s*#\d{4}$/, '') : lcAliasName(peer && peer.alias, lang));

export const LCS = {
  bn: {
    tab: 'Guess Me', inbox: '💌 বেনামি ইনবক্স', tChat: 'চ্যাট', tMsg: 'মেসেজ', tReq: 'রিকোয়েস্ট',
    noChats: 'এখনো কোনো চ্যাট নেই। লিংকটা স্টোরিতে দাও — কেউ চ্যাট শুরু করলে এখানে থেকে যাবে।',
    noReq: 'এখন কোনো চ্যাট রিকোয়েস্ট নেই।', reqLine: 'কেউ তোমার লিংক থেকে চ্যাট করতে চায় 👀', reqConfess: '🌙 তোমার কনফেশন থেকে কেউ চ্যাট করতে চায়', reqReply: 'তোমার মেসেজের উত্তর দিতে চায় 💬',
    accept: 'Accept', decline: 'Decline',
    pin: '✨ তুমিও নিজের Guess Me লিংক বানাও — বন্ধুরা বেনামে চ্যাট করবে',
    savedNote: '🔒 চ্যাটটা দুজনের কাছেই থেকে যাবে, যতক্ষণ না কেউ মুছে ফেলে। মেসেজ end-to-end encrypted।',
    ownerNote: 'ও বেনামি — তুমি গেস করো কে 👀', visitorNote: 'তুমি বেনামি — ও জানবে না তুমি কে',
    online: 'অনলাইন', away: 'অফলাইন — মেসেজ জমা থাকবে, ফিরে এলে পাবে', typing: 'লিখছে…',
    del: 'চ্যাট মুছে ফেলো', delAsk: 'চ্যাটটা মুছবে?', delBody: 'দুজনের কাছ থেকেই চ্যাটটা মুছে যাবে, আর ফেরত আসবে না।', delYes: 'মুছে ফেলো',
    block: 'ব্লক করো', blockBody: 'চ্যাটটা দুজনের কাছ থেকেই মুছে যাবে, আর ও তোমার লিংক থেকে আর চ্যাট করতে পারবে না।', report: 'রিপোর্ট করো',
    goneTheirs: 'ও চ্যাটটা মুছে ফেলেছে।', goneMine: 'চ্যাটটা মুছে ফেলা হয়েছে।', goneOld: 'অনেকদিন কোনো মেসেজ না থাকায় চ্যাটটা মুছে গেছে।', gone: 'এই চ্যাটটা আর নেই।', goneRel: 'এই Guess Me লিংকটা আর চালু নেই — নিজের লিংক বানাও ✨',
    keyChanged: '🔐 Security key বদলেছে — নতুন মেসেজ encrypted', oldUnreadable: 'পুরনো মেসেজ এই ডিভাইসে খোলা যাচ্ছে না — নতুন মেসেজ ঠিকঠাক আসবে', e2e: '🔒 End-to-end encrypted', e2eWhy: 'মেসেজ তোমাদের দুজনের ফোনেই encrypt আর decrypt হয়। আমাদের সার্ভার শুধু encrypted মেসেজ পৌঁছে দেয় — পড়তে পারে না। রিপোর্ট করলে শুধু তখন তোমার ফোন সেই মেসেজগুলো আমাদের পাঠায়।',
    sayHi: 'হাই বলো 👋', you: 'তুমি', back: 'ইনবক্সে ফিরে যাও',
    homeTitle: '👀 Guess Me — বেনামে চ্যাট লিংক',
    homeSub: 'তোমার ফ্রেন্ডলিস্টের যে কেউ নাম না জানিয়ে চ্যাট করবে, তুমি গেস করবে কে 👀',
    homeMake: 'লিংক বানাও', homeStory: 'Share to story', homeInbox: '💌 ইনবক্স', homeMore: 'আরো যা করা যায়',
    newChat: (n) => '👀 ' + n + ' · নতুন মেসেজ',
  },
  en: {
    tab: 'Guess Me', inbox: '💌 Anonymous inbox', tChat: 'Chats', tMsg: 'Messages', tReq: 'Requests',
    noChats: 'No chats yet. Share your link to your story — chats people start stay here.',
    noReq: 'No chat requests right now.', reqLine: 'Someone wants to chat from your link 👀', reqConfess: '🌙 Someone wants to chat about your confession', reqReply: 'Someone wants to reply to your message 💬',
    accept: 'Accept', decline: 'Decline',
    pin: '✨ Make your own Guess Me link — friends chat with you anonymously',
    savedNote: '🔒 This chat stays for both of you until one of you deletes it. Messages are end-to-end encrypted.',
    ownerNote: 'They are anonymous — guess who 👀', visitorNote: 'You are anonymous — they won’t know who you are',
    online: 'Online', away: 'Offline — your messages wait until they’re back', typing: 'typing…',
    del: 'Delete chat', delAsk: 'Delete this chat?', delBody: 'It is deleted for both of you and can’t be brought back.', delYes: 'Delete',
    block: 'Block', blockBody: 'The chat is deleted for both of you, and they can’t chat with you from your link again.', report: 'Report',
    goneTheirs: 'They deleted this chat.', goneMine: 'Chat deleted.', goneOld: 'This chat was deleted after a long time with no messages.', gone: 'This chat is gone.', goneRel: 'This Guess Me link isn’t active anymore — make your own ✨',
    keyChanged: '🔐 Security key changed — new messages are encrypted', oldUnreadable: 'Older messages can’t be opened on this device — new messages work', e2e: '🔒 End-to-end encrypted', e2eWhy: 'Messages are encrypted and decrypted on your two phones. Our server only passes the encrypted messages along — it can’t read them. Only if you tap Report does your phone send us those messages.',
    sayHi: 'Say hi 👋', you: 'You', back: 'Back to the inbox',
    homeTitle: '👀 Guess Me — anonymous chat link',
    homeSub: 'Anyone on your friend list can chat with you without telling their name — you guess who 👀',
    homeMake: 'Make my link', homeStory: 'Share to story', homeInbox: '💌 Inbox', homeMore: 'More to do',
    newChat: (n) => '👀 ' + n + ' · new message',
  },
};
export const lcStr = (lang) => LCS[lang === 'bn' ? 'bn' : 'en'];
