// Stranger — extra sections + FAQ per landing page (merged by build-stranger-pages.js), so each page answers more of
// what people actually search for, in its own words.
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';

module.exports = {
  'talk-to-strangers': {
    sections: [['Good first messages', P(
      'Openers like "hi" or "m or f?" usually end a chat fast. Something small and specific works better: what you are doing right now, a question about a shared interest, or one of the Icebreaker questions. "Is anyone else up studying at 2 am?" gets far more replies than "hey".',
      'And if the other person is quiet, it\'s fine to move on — they may be on a slow connection or just browsing. Talking to strangers is a numbers game, and nobody keeps score.')]],
    faq: [['What should I talk about with a stranger?', 'Start with something light and specific — music, a show, what you are studying, the weather where you are. The Icebreaker button suggests questions in English and Bangla.'],
      ['How do I leave a conversation politely?', 'A quick "nice chatting, bye!" is kind, but you never have to explain. Tapping Next or Leave ends the chat and the other person sees "Stranger left".']],
  },
  'chat-with-strangers': {
    sections: [['Chat with strangers on a phone', P(
      'Stranger was designed on a phone first. The chat fills the screen, the keyboard pushes the message box up instead of hiding it, and buttons are big enough for thumbs. Install it from your browser menu and it opens like an app, full-screen and without the address bar.',
      'Because it is text only, a long chat uses about as much data as loading one photo. It keeps working on 3G and on crowded campus Wi-Fi where video chat would freeze.')]],
    faq: [['Do I need to download an app to chat with strangers?', 'No. Stranger runs in your browser. You can optionally install it as an app (a PWA) from the browser menu.'],
      ['Can I see if the stranger read my message?', 'If you both keep read receipts on, you see ✓✓ when your message was read. Either of you can switch read receipts off in Settings.']],
  },
  'stranger-chat': {
    sections: [['What happens behind a stranger chat', P(
      'When you press Start, your browser opens a secure connection to our chat service. A matchmaker pairs you with someone in your region pool (and, if you set interests, someone who shares one). The two of you then talk in a private space that exists only for that chat: every message goes through our server, which checks it against the filters and passes it on. When the chat ends, it is gone.',
      'If you both tap Add friend, our server remembers only that you are friends — not what you said. That is how Stranger can offer friends without keeping a chat history.'),
    ], ['Stranger chat etiquette', UL(
      'Say hello before asking questions; nobody likes an interview.',
      'Don\'t ask for age, gender or location as your first message.',
      'If you share an interest, lead with it — it\'s why you were matched.',
      'Leave gracefully when it\'s over, and report anyone who makes the chat unsafe.')]],
    faq: [['Can the other person find out where I am?', 'Not from Stranger: your location and network address are never shown. Only share what you are comfortable with.'],
      ['Is there an age or gender filter?', 'No. You can choose a region and interests; there are no filters by age, gender or appearance.']],
  },
  'random-chat': {
    sections: [['A random chat that works on slow internet', P(
      'Random chat apps often stutter on mobile data because they stream video or load heavy pages. Stranger loads a small, static page first; the chat code arrives only when you tap Start, and messages are tiny text frames. A heartbeat every 25 seconds keeps the connection alive without draining your battery.',
      'If your connection drops for a moment, the other person sees "Stranger left" and you can simply start again — there is no penalty and no queue to rejoin.')], ['Random chat with interests', P(
      'Interests are optional words like "cricket", "kpop" or "physics". You can add up to five. They are only used to pick who you meet first; the other person sees which interests you share once you are matched, so you already have something to talk about.')]],
    faq: [['How many interests can I add?', 'Up to five. They are saved on your device for next time and can be removed with one tap.'],
      ['What happens if no one shares my interests?', 'After about eight seconds Stranger matches you with anyone in your region pool, so you are not left waiting.']],
  },
  'anonymous-chat': {
    sections: [['Anonymous chat compared with social apps', P(
      'Messaging apps and social networks tie every conversation to a phone number or a profile. That is useful with people you know, and risky with people you don\'t: one screenshot or one message can lead back to your real accounts. An anonymous chat keeps the two worlds apart. You can be open about how you feel or what you think, and walk away completely when the chat ends.',
      'The trade-off is that anonymous spaces need good moderation, because people can behave worse when they think nobody knows them. That is why Stranger combines anonymity with server-side filters, rate limits and reports that actually lead to suspensions.')]],
    faq: [['Does Stranger record my IP address?', 'Our hosting providers process network addresses to deliver the service. Stranger itself stores only a one-way hash of the address, and only when a ban needs it.'],
      ['Can I report someone anonymously?', 'Yes. The person you report is never told who reported them.']],
  },
  'random-chat-bangladesh': {
    sections: [['Chat with Bangladeshi strangers — what people talk about', P(
      'Admission tests and HSC results. Which BPL team will win. Where to find good fuchka in Dhanmondi. Load-shedding stories. A new natok everyone is watching. The Bangladesh pool is full of everyday conversations like these, in whatever mix of Bangla and English feels natural.',
      'Set an interest — "BUET admission", "cricket", "Humayun Ahmed" — and Stranger tries to match you with someone who picked the same thing. It is a simple way to find people who care about the same things you do, without joining a Facebook group under your real name.')], ['Night-time chats', P(
      'Late at night the Worldwide pool is often busier than the Bangladesh one, because it is daytime elsewhere. If you are waiting too long, switch to Worldwide: you may meet another Bangladeshi abroad, or someone curious about Bangladesh.')]],
    faq: [['Is Stranger made in Bangladesh?', 'Stranger is part of ParaFree, a free toolkit used by many students in Bangladesh and South Asia, and it is designed with Bangla support from the start.'],
      ['Can I use Stranger on Grameenphone, Robi or Banglalink data?', 'Yes. Any mobile connection works, and the text-only design keeps data use low.']],
  },
  'bangla-chat-room': {
    sections: [['Bangla group chat manners', UL(
      'Greet the group ("সবাইকে সালাম / hi everyone") before jumping in.',
      'Keep personal questions out of the public group chat; move to a 1-to-1 chat or a private group if you both want.',
      'Use reactions instead of flooding the group with "😂😂😂".',
      'Report anyone who spams, harasses or asks for money — tap their message, then ⚑.')], ['Bangla, phonetic Bangla or English?', P(
      'All three are welcome. Many people type Bangla phonetically ("kemon acho?") because it is faster on a phone keyboard; others use Avro or a Bangla keyboard. Stranger\'s filters understand both scripts, so the group stays clean whichever way people type.')]],
    faq: [['How many people can be in the Bangla group chat?', 'Up to about 1,500 in one group. Above that, a second group opens automatically so the conversation stays readable.'],
      ['Do I need to choose a name for group chats?', 'No. You get a Mask ID like JollyTiger#4821 on your first visit; you can rename it in Me → Edit mask.']],
  },
  'free-chat-rooms': {
    sections: [['Why our group chats forget after 24 hours', P(
      'Classic chat rooms kept logs, which meant anything you typed could be read, copied or searched long after you left. Stranger group chats keep messages for 24 hours, so people who join mid-conversation can catch up — then they are deleted for good. If someone reports a message, that report keeps the group\'s last 50 messages for 30 days so it can be reviewed — and nothing else.')], ['Picking the right group chat', P(
      'If you want to be noticed, choose a smaller topic group: in a quieter group your messages stay on screen longer and people reply to each other. The Everyone group is great for quick back-and-forth when lots of people are online. When you find a few people you like, a private group is the next step.')]],
    faq: [['Can I create a new public group chat?', 'Not yet — the eight topic group chats are fixed. You can create a private group with an invite link for up to 20 people.'],
      ['Are the group chats moderated?', 'Yes, by automatic filters, rate limits and reports. Anyone reported by three different people within 24 hours is paused automatically, and the team can ban devices.']],
  },
  'group-chat-with-strangers': {
    sections: [['Running a good private group', UL(
      'Give the group a clear name so people know what it is for.',
      'Invite people from the app (friends or people you met today); a link is optional, and the owner can reset it at any time.',
      'Use slow mode to your advantage: shorter messages, more voices.',
      'Close the group when the conversation is done; that ends it for everyone.')], ['Private groups versus public group chats', P(
      'Public group chats are always open; private groups are invite-only and temporary. A public group chat is a good place to find people, a group is a good place to keep talking with the ones you found — without anyone having to share a phone number or a social-media account.')]],
    faq: [['What happens when the creator leaves?', 'The group keeps running for the people in it. Only the creator can close it, using the same device they created it on.'],
      ['Can someone rejoin after being removed?', 'Not on their own — a removed member can only come back with a new invite from the group.']],
  },
  'make-friends-online': {
    sections: [['Why it can be easier to meet new people online', P(
      'Moving cities, starting university or working odd hours can leave you without many people to talk to. Meeting new people online lets you start small: a short conversation, no expectations, and you decide whether it goes any further. Many friendships start with a shared interest — a game, a band, an exam everyone is dreading — and Stranger\'s interest matching is built for exactly that.')]],
    faq: [['How many friends can I have on Stranger?', 'There is no fixed limit. Friend lists are kept small and simple: a Mask ID, an avatar and the date you became friends.'],
      ['Can my friends see when I am online?', 'Only if you allow it. Settings → "Show friends when I\'m online" can be switched off at any time.']],
  },
  'chat-without-registration': {
    sections: [['Chat without registration on a shared computer', P(
      'Using a library or cyber-café PC? Because there is no account, there is nothing to log out of — but your device ID, settings and friend chats are stored in that browser. When you are done, use Settings → "Delete my chats on this device", or clear the browser\'s site data, so the next person starts fresh.')]],
    faq: [['Can I use the same Stranger on two devices?', 'Each device has its own anonymous ID, settings and friends, and nothing syncs between them. Pick one main device for Stranger; a second device is a new Mask, and friendships start again there.'],
      ['Does chatting without registration mean messages are public?', 'No. 1-to-1 chats are only between the two of you, and nothing is stored on our servers after the chat ends.']],
  },
  'omegle-alternative': {
    sections: [['Why text instead of video?', P(
      'Video chat with strangers has a well-known problem: you can\'t un-see what someone shows you. Text puts you in control. You read a message before deciding how to answer, filters can stop contact details and abuse before they arrive, and a report includes the actual words that were sent — which makes moderation fairer.',
      'Text also works for more people: on slow connections, in quiet places, and for people who are shy on camera. It is why many old-school chat rooms were text-only, and why we chose it.')]],
    faq: [['Does Stranger have a "spy mode" or "question mode"?', 'No. You can use the Icebreaker button to get a random question to send, but every chat is a normal one-to-one conversation.'],
      ['Can I use Stranger for language practice?', 'Yes — many people do. Add the language as an interest (for example "english practice") to meet others who want the same.']],
  },
  'bn/অচেনা-মানুষের-সাথে-চ্যাট': {
    sections: [['প্রথম মেসেজে কী লিখবেন', P(
      'শুধু "হাই" লিখলে অনেক সময় আলাপ জমে না। নির্দিষ্ট কিছু লিখুন — এখন কী করছেন, কোন গান শুনছেন, বা একই আগ্রহ নিয়ে একটা প্রশ্ন। কী লিখবেন বুঝতে না পারলে "আলাপ শুরুর প্রশ্ন" বোতাম চাপুন; বাংলায় একটা প্রশ্ন বক্সে চলে আসবে, চাইলে বদলে পাঠাতে পারবেন।',
      'আলাপ ভালো না লাগলে "পরবর্তী" চাপুন — কাউকে ব্যাখ্যা দিতে হবে না। যাকে ব্লক করবেন তার সাথে আর কখনো মিলবে না।')], ['অ্যাপ হিসেবে ইনস্টল করুন', P(
      'Stranger একটি ওয়েব অ্যাপ (PWA)। অ্যান্ড্রয়েডে Chrome-এর মেনু থেকে "অ্যাপ ইনস্টল" চাপলে হোম স্ক্রিনে চলে আসবে, পুরো স্ক্রিনে খুলবে। আইফোনে Share → Add to Home Screen। বন্ধুর নতুন মেসেজ এলে নোটিফিকেশনে শুধু "নতুন মেসেজ" লেখা থাকে — কে পাঠিয়েছে বা কী লিখেছে, কখনো না।')]],
    faq: [['শুধু বাংলাদেশের মানুষের সাথে চ্যাট করা যাবে?', 'হ্যাঁ, শুরুতে "শুধু বাংলাদেশ" বেছে নিন। যাঁরা এটি বেছে নিয়েছেন তাঁদের সাথেই মেলানো হবে।'],
      ['ছবি বা ভয়েস পাঠানো যায়?', 'না। Stranger শুধু টেক্সট চ্যাট — ছবি, ভয়েস, ভিডিও বা ফাইল পাঠানো যায় না। বদলে আছে নিজস্ব স্টিকার আর ইমোজি রিঅ্যাকশন।']],
  },
};

// one more section for the pages that needed more depth
const MORE = {
  'random-chat-bangladesh': ['Students welcome — but adults only', P(
    'A lot of Stranger\'s users are university students and young professionals. Stranger is strictly 18+, though: if you meet someone who says they are under 18, end the chat and report it with the reason "Seems to be under 18". Those reports are reviewed first.')],
  'bangla-chat-room': ['Private Bangla groups for classmates', P(
    'A private group is handy for a batch, a coaching class or a group project when you don\'t want to share phone numbers. Create it, invite your classmates from the app, and everyone joins with their Mask ID. Slow mode keeps it calm, and when the project is over the creator can close the group for everyone.')],
  'free-chat-rooms': ['Free group chats that stay free', P(
    'There are no paid groups, no VIP badges and no coins. Stranger is part of ParaFree, which is funded by voluntary donations and runs on free hosting plans. The one cost of that is a daily limit: on the busiest days new group chat joins can pause for a while, and the app says so plainly instead of slowing everyone down.')],
  'group-chat-with-strangers': ['Anonymous group chat, honest limits', P(
    'A private group is anonymous to its members, not invisible to moderation. Messages still pass through the filters, and a report includes the group\'s recent messages so it can be reviewed. That balance — anonymous to each other, accountable for abuse — is what keeps an anonymous group chat worth joining.')],
  'make-friends-online': ['Meet new people by interest', P(
    'The easiest way to make friends online is to start with something you already love. Add two or three interests before you start a chat — a sport, a series, a subject you are studying — and Stranger tries to match you with someone who picked the same. You will see what you have in common the moment the chat opens, which makes the first message easy.')],
  'chat-without-registration': ['Online chat with no sign-up, step by step', UL(
    'Open stranger.parafree.app (or tap Start chatting on parafree.app).',
    'Read the five rules and tick "I am 18 or older and agree to the rules".',
    'Choose Worldwide or Only Bangladesh, add interests if you like, and tap Start chatting.',
    'That\'s it — no forms, no inbox to check, no password to remember.')],
  'omegle-alternative': ['What Omegle fans ask us most', P(
    'People who used Omegle often ask whether Stranger has "interests" (yes, up to five), whether it is anonymous (no account, and nicknames instead of names — see the anonymous chat page for the honest details), and whether it will stay free (yes; it runs on free plans and voluntary donations to ParaFree, with no paid features).')],
};
for (const [slug, sec] of Object.entries(MORE)) module.exports[slug].sections.push(sec);
module.exports['group-chat-with-strangers'].faq.push(['Can I find a group to join without an invite?', 'Private groups need their invite link. To meet people first, join one of the public topic group chats — Study, Tech, Music, Movies, Gaming, Bangladesh, Random or Everyone — and start a group from there with the people you click with.']);
module.exports['chat-without-registration'].faq.push(['Is there a limit on how much I can chat without an account?', 'No daily message quota for you personally. There are only anti-spam limits (for example, no flooding and no repeating the same message), and the service as a whole can be full on its busiest days.']);
module.exports['omegle-alternative'].faq.push(['Is Stranger only for people in Bangladesh?', 'No. Anyone 18 or older can use it, from anywhere. Choose Worldwide to meet people from every country, or Only Bangladesh to stay in the Bangladesh pool.']);
