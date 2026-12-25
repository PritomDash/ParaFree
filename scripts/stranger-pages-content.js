// Stranger — keyword landing pages (stranger.parafree.app/<slug>). Each page has its own angle, copy and FAQ; the
// build (scripts/build-stranger-pages.js) adds the header, breadcrumbs, CTA, schema and footer.
// Honest copy only: no "best / #1 / safest / 100% anonymous / unlimited" claims.
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';

module.exports = [
  {
    slug: 'talk-to-strangers',
    title: 'Talk to Strangers Online — Free Text Chat, No Sign-Up | Stranger',
    description: 'Talk to strangers online in a free text chat. Random 1-to-1 chats, group chats and anonymous friends — no account, 18+, random chats are never stored.',
    h1: 'Talk to Strangers Online, Free',
    intro: P(
      'Sometimes you want to talk to someone who doesn\'t already know you — someone new, with no history and no pressure. Stranger is a free text chat where you can <strong>talk to strangers</strong> one at a time, join a group chat, or keep the people you click with as anonymous friends.',
      'There is nothing to install and no account to create. Tick that you are 18 or older, agree to the rules, and you are matched with a random stranger in a few seconds.'),
    sections: [
      ['Why talk to strangers at all?', P(
        'Talking with a stranger is low-stakes in a way most conversations aren\'t. You can practise your English, share an opinion you\'d never post publicly, get a fresh view on a problem, or just pass a late night with someone in another time zone. Because nobody knows who you are, it is easier to be honest — and easier to leave if the conversation isn\'t for you.',
        'Many people use Stranger to <a href="make-friends-online">make friends online</a>, others to kill ten minutes between classes. Both are fine.')],
      ['How a chat works', UL(
        'Choose <strong>Worldwide</strong> or <strong>Only Bangladesh</strong>, and add a few interests if you like (music, cricket, coding…).',
        'Stranger looks for someone who shares an interest first. If nobody does, you meet any stranger after a few seconds.',
        'Type, send a sticker, react with an emoji, or tap <em>Icebreaker</em> for a question to start with.',
        'Not a good match? Tap <em>Next</em> twice and you are looking again. When you leave, the chat is gone.')],
      ['Text only, on purpose', P(
        'Stranger has no camera, no microphone and no file uploads. That is a deliberate choice: a text chat with strangers is calmer, works on slow mobile data, and leaves no room for unwanted images. You can still say plenty — with our own stickers (including dancing cats) and emoji reactions.')],
      ['Keeping it safe', P(
        'Links, phone numbers, emails and social-media handles are blocked before they reach the other person, so nobody can push you off to another app. Rude, sexual and hateful words are filtered in English, Bangla and Banglish. Every chat has <em>Report</em> and <em>Block</em>, and someone reported by three different people within a day is paused automatically. Read the full <a href="safety">safety guide</a> before your first chat.')],
    ],
    faq: [
      ['Is it really free to talk to strangers here?', 'Yes. Stranger is free with no sign-up and no card. It runs on free hosting plans, so on a very busy day you may briefly see "Stranger is full right now — try again in a few minutes."'],
      ['Can strangers see who I am?', 'In a random chat they see “Stranger” and an avatar; in group chats, your Mask ID (like SilentTiger#4821) and avatar. Your device ID, network address and anything else stay on the server. What you type can identify you, so keep personal details to yourself.'],
      ['Can I talk to strangers from my own country only?', 'Yes — pick "Only Bangladesh" to meet people who chose the Bangladesh pool, or "Worldwide" for everyone.'],
    ],
    related: ['chat-with-strangers', 'random-chat', 'anonymous-chat', 'make-friends-online'],
  },
  {
    slug: 'chat-with-strangers',
    title: 'Chat With Strangers — Random Text Chat Online Free | Stranger',
    description: 'Chat with strangers in a free random text chat: interest matching, typing indicator, stickers and reactions. No account needed, 18+, text only.',
    h1: 'Chat With Strangers — Random Text Chat',
    intro: P(
      'Want a quick conversation with someone new? Stranger lets you <strong>chat with strangers</strong> in a simple text chat that opens in your browser. You are matched one-to-one, you can see when the other person is typing, and you can move on whenever you like.',
      'It is built for phones first — the whole app is light enough for 3G — and it works just as well on a laptop.'),
    sections: [
      ['What makes a good stranger chat', P(
        'Good conversations with strangers usually start with something specific. That is why Stranger lets you add <strong>interests</strong>: say you like football and anime, and you will be matched with someone who picked one of those first. If the pool is quiet, Stranger widens the search after a few seconds so you are never stuck waiting.',
        'Stuck for an opener? The <em>Icebreaker</em> button suggests a light question ("What song is stuck in your head right now?") in English or Bangla. You can edit it before sending.')],
      ['Features you get in every chat', UL(
        'A live typing indicator, so you know the other person is still there.',
        'Our own sticker pack — cats waving, laughing, studying, and two that dance.',
        'Emoji reactions on any message (👍 ❤️ 😂 😮 😢 🙏 🔥).',
        'Optional read receipts you can switch off in Settings.',
        '<em>Add friend</em> — if you both tap it, you can keep chatting later without giving out any contact details.')],
      ['When to tap Next', P(
        'You owe nobody a conversation. If the chat is boring, pushy or rude, tap <em>Next</em> (it asks "Sure?" so you don\'t skip by accident) and you are matched with someone else. You won\'t be matched with the person you just skipped straight away, and anyone you <em>Block</em> is never matched with you again.')],
      ['What stays private', P(
        'Random chats are relayed through our server so they can be filtered, but they are not stored in a database. When either of you leaves, the conversation is gone. If you want to keep a nice chat, you can turn on "Save random chats on this device for 72 hours" — it is saved only in your browser. More in our <a href="privacy">privacy page</a>.')],
    ],
    faq: [
      ['How long does it take to find someone to chat with?', 'Usually a few seconds. With interests set, Stranger first looks for someone who shares one, then matches you with anyone after about eight seconds.'],
      ['Can I send photos when I chat with strangers?', 'Not with strangers — random and group chats are text only, with stickers and emoji reactions. Photo sharing is planned for friends only and isn’t available yet.'],
      ['What if someone is rude?', 'Tap Report or Block. A report saves only that chat\'s messages for review. Three reports from different people within 24 hours pause that person automatically.'],
    ],
    related: ['talk-to-strangers', 'stranger-chat', 'free-chat-rooms', 'chat-without-registration'],
  },
  {
    slug: 'stranger-chat',
    title: 'Stranger Chat — Free Random Stranger Chat in Your Browser | Stranger',
    description: 'A stranger chat that opens in your browser: random stranger chat 1-to-1, group chats and anonymous friends. Free, no sign-up, text only, 18+.',
    h1: 'Stranger Chat in Your Browser',
    intro: P(
      '"Stranger chat" means one thing: a conversation with someone you have never met. Stranger is our take on it — a <strong>random stranger chat</strong> that runs in any modern browser, with nothing to download and no account to make.',
      'It is part of ParaFree, the free writing and study toolkit, and it follows the same idea: useful, free, and honest about its limits.'),
    sections: [
      ['Three ways to chat', UL(
        '<strong>Random 1-to-1:</strong> one stranger at a time, matched by region and interests.',
        '<strong>Group chats:</strong> Everyone, Study, Bangladesh, Cricket, Tech, Music, Movies, Gaming, Late Night and Random — see <a href="group-chat-with-strangers">group chat with strangers</a>.',
        '<strong>Anonymous friends:</strong> keep the strangers you click with, without swapping numbers or socials.')],
      ['A stranger chat that respects your time', P(
        'There are no pop-up games, no paid "boosts" and no gender filters behind a paywall. You open the page, accept the rules, and you are talking. When a big group fills up, a second copy opens automatically ("Everyone #2") so it never becomes an unreadable wall of messages.')],
      ['Install it like an app', P(
        'Stranger is a Progressive Web App. On Android, Chrome offers "Install app"; on iPhone, use Share → Add to Home Screen. It then opens full-screen like a native app, loads fast on slow connections and can alert you when a friend sends a message. The alert only ever says "New message" — never who or what.')],
      ['Built with safety in mind', P(
        'Our filters block contact details and abuse in three languages, new devices have to wait a few seconds before their first message (which slows down spam bots), and there is a Report button in every chat, group chat and friend chat. Nothing is perfect, so please also read the <a href="safety">safety tips</a>.')],
    ],
    faq: [
      ['Is Stranger an app or a website?', 'Both: it is a website that you can install as an app (a Progressive Web App). There is nothing to download from an app store.'],
      ['Does the stranger chat work in Bangla?', 'Yes. The whole interface switches to Bangla, the Icebreaker questions come in Bangla, and you can type in Bangla, English or Banglish.'],
      ['Do I need to be 18?', 'Yes. Stranger is for adults only, and everyone confirms they are 18 or older before their first chat.'],
    ],
    related: ['talk-to-strangers', 'random-chat', 'anonymous-chat', 'alternatives'],
  },
  {
    slug: 'random-chat',
    title: 'Random Chat — Free Random Text Chat & Group Chats | Stranger',
    description: 'Free random chat online: get matched 1-to-1 with a random stranger in seconds, or drop into a random group chat. Text only, no sign-up, 18+.',
    h1: 'Random Chat, One Tap Away',
    intro: P(
      'A <strong>random chat</strong> is the fastest way to meet someone new: you press a button and a stranger appears. Stranger keeps that simplicity and adds just enough control — interests, region, and an easy way to move on.'),
    sections: [
      ['How random is random?', P(
        'Completely random if you want it: leave the interests empty and you are paired with whoever is waiting longest in your region. Add interests and Stranger becomes a little less random — it tries to pair people who share something, then falls back to anyone after about eight seconds. Either way you never see a queue or a "premium" fast lane.')],
      ['Random 1-to-1 or a random group chat?', UL(
        '<strong>1-to-1</strong> is better for real conversation — you get each other\'s full attention.',
        '<strong>The Random group</strong> (one of our <a href="free-chat-rooms">free group chats</a>) is better when you just want to see what people are talking about. The messages of the past 24 hours are shown when you join; older ones are deleted.')],
      ['Moving on without awkwardness', P(
        'Random chat only works if leaving is easy. <em>Next</em> asks once ("Sure?") and then finds someone new; the other person simply sees "Stranger left". If you want to stay in touch instead, tap <em>Add friend</em> — when you both tap it, you become anonymous friends.')],
      ['Fair limits for everyone', P(
        'To keep random chat usable, there are a few guard rails: you can\'t paste links or contact details, flooding the chat mutes you for 30 seconds, and the same message three times in a minute is blocked. It sounds strict, but it is what keeps a free random chat from filling up with spam.')],
    ],
    faq: [
      ['Is random chat free?', 'Yes — free with no account. If our free hosting plan is full for the day, you will see a clear message asking you to try again in a few minutes.'],
      ['Can I choose who I get in random chat?', 'Only loosely: by region (Worldwide or Only Bangladesh) and by shared interests. There are no filters by gender, age or looks.'],
      ['Will I get the same person again after skipping?', 'Not straight away — Stranger never re-matches you with the stranger you just skipped, and never with anyone you blocked.'],
    ],
    related: ['chat-with-strangers', 'random-chat-bangladesh', 'free-chat-rooms', 'talk-to-strangers'],
  },
  {
    slug: 'anonymous-chat',
    title: 'Anonymous Chat — Text Chat Without Your Name or Number | Stranger',
    description: 'An anonymous chat with no account, no phone number and no email. A Mask ID and avatar instead of your name, contact details blocked, random chats not stored. Free, 18+.',
    h1: 'Anonymous Chat Without an Account',
    intro: P(
      'An <strong>anonymous chat</strong> should not ask who you are. Stranger never asks for your name, email or phone number. You get a Mask ID such as <em>BravePanda#4821</em> and an avatar, and you can start talking straight away.'),
    sections: [
      ['How Stranger keeps you anonymous', UL(
        '<strong>No account:</strong> your browser makes a random device ID, kept on your device. Nobody else ever sees it.',
        '<strong>Derived keys:</strong> other people only see keys our server derives from that ID with a secret, so they can block or report you without learning anything about you.',
        '<strong>No contact details:</strong> phone numbers, emails, links and social handles are blocked in messages — for your protection as much as anyone\'s.',
        '<strong>Little kept, briefly:</strong> random 1-to-1 chats are never written to a database; group chat messages are kept for 24 hours so new members can catch up, then deleted. Friend chats are kept only on your devices.')],
      ['What anonymity can\'t do', P(
        'We want to be straight with you: no chat can make you completely anonymous. Our hosting providers see network data in order to deliver the service, reports keep one chat\'s messages for 30 days, and — most of all — what you type can give you away. Don\'t share your full name, school, workplace or address, and be wary of anyone who asks.')],
      ['Anonymous, but not lawless', P(
        'Anonymity only works well when there are still consequences for abuse. That is why every chat has Report and Block, why three reports from different people pause an account for 24 hours, and why the team can ban a device. Reports never tell the other person who reported them.')],
      ['Anonymous friends', P(
        'If a chat goes well, you can both tap <em>Add friend</em>. You see each other’s Mask ID and can message any time from the Friends tab — still no phone numbers or real names. More on <a href="make-friends-online">making friends online</a>.')],
    ],
    faq: [
      ['Is Stranger completely anonymous?', 'No service can promise that. Stranger asks for nothing about you and stores very little — see the privacy page — but what you type can identify you, so keep personal details private.'],
      ['Can I change my Mask name?', 'Yes, up to three times a day in Me → Edit mask; your 4-digit number stays the same.'],
      ['How do I delete everything?', 'Settings → "Delete my chats on this device" removes friend chats and saved chats from your browser. Clearing the site data also gives you a fresh device ID.'],
    ],
    related: ['chat-without-registration', 'talk-to-strangers', 'stranger-chat', 'make-friends-online'],
  },
];
