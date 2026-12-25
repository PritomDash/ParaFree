// Stranger — Bangladesh keyword pages (SEO §4). Each page has its own angle and FAQ; the build adds the header,
// breadcrumbs, CTA, "How it works (৩ ধাপে)", the safety block, schema and footer.
// Honest copy only: no "best / #1 / safest / 100% anonymous / unlimited" claims, no other services named (that is the
// /alternatives page only), no sexualised keywords. Facts must match the app (see stranger/privacy.html).
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';

const en = [
  {
    slug: 'stranger-bd',
    title: 'Stranger BD — Free Stranger Chat in Bangladesh | Stranger',
    description: 'Stranger BD: a free text chat to meet strangers from Bangladesh. Random 1-to-1 chats, Bangla group chats and friends — no sign-up, no app to install, 18+.',
    h1: 'Stranger BD — Chat With Strangers in Bangladesh',
    intro: P(
      'Looking for a <strong>stranger chat in Bangladesh</strong> that just works on your phone? Stranger is a free text chat at <strong>stranger.parafree.app</strong>: tap Start, and in a few seconds you are talking to someone new — from Dhaka, Chattogram, Sylhet, Rajshahi or anywhere else in Bangladesh, or from around the world if you prefer.',
      'There is no app to download from a store and no account to create. Stranger runs in the browser on any phone (Android or iPhone) or computer, and you can add it to your home screen in one tap so it opens like an app.'),
    sections: [
      ['What “Stranger BD” means here', P(
        'People search for “stranger bd”, “stranger app”, “stranger chat bd” or simply “stranger” when they want to talk with someone they don’t know, in Bangla or English, without giving out a phone number. That is exactly what Stranger is built for. When you open it from Bangladesh, the region is set to <strong>Only Bangladesh</strong>, so you meet people who chose the Bangladesh pool. One tap switches to <strong>Worldwide</strong>.',
        'Everything is text: messages, our own stickers and emoji reactions. No camera, no microphone and no file uploads, so a chat works even on slow mobile data and nobody can send you unwanted pictures.')],
      ['Why people in Bangladesh use it', UL(
        '<strong>Bangla first:</strong> the whole app is in Bangla and English, and you can type in Bangla, English or Banglish.',
        '<strong>Light on data:</strong> the app is small and text-only, so it opens fast on 3G and 4G.',
        '<strong>No phone number:</strong> you get a Mask ID (like <em>SilentTiger#4821</em>) instead — your number, email and social accounts stay private.',
        '<strong>Group chats by topic:</strong> Bangladesh, Study, Tech, Music, Gaming, Movies and more, plus private groups for your friends.',
        '<strong>Friends when both agree:</strong> if a chat goes well, both of you tap <em>Add friend</em> and you can talk again later.')],
      ['What it costs', P(
        'Nothing. Stranger is free, with no premium plan and no card. It runs on free hosting plans, so on a very busy evening you might briefly see “Stranger is full right now — try again in a few minutes.” That is the honest trade-off for a free service.')],
      ['Who it is for', P(
        'Stranger is for adults: you must be 18 or older and agree to the rules before your first chat. It is a place for conversation — practising English, talking about cricket or exams, sharing music, or simply passing a late night with someone new. Sexual messages, harassment, scams and asking for money are against the rules and can get you banned.')],
    ],
    faq: [
      ['Is Stranger BD an app I have to install?', 'No. Open stranger.parafree.app in your phone’s browser and start. If you like, tap “Install app” (Android) or Share → “Add to Home Screen” (iPhone) to get an icon; it is the same web app.'],
      ['Can I chat only with people from Bangladesh?', 'Yes. Visitors who come straight to Stranger start with “Only Bangladesh”. You can switch to “Worldwide” at any time from the chat list.'],
      ['Do I need a phone number or Facebook account?', 'No. There is no sign-up of any kind. Your identity in the app is a Mask ID and an avatar.'],
      ['Is it really free?', 'Yes, free with no premium tier. On very busy moments the free servers can be full for a few minutes.'],
      ['Is Stranger connected to other stranger-chat apps with similar names?', 'No. Stranger is made by ParaFree and is not affiliated with any other chat app or website.'],
    ],
    related: ['stranger-chat-bd', 'talk-to-stranger-bangladesh', 'random-chat-bd', 'bd-chat-room'],
  },
  {
    slug: 'stranger-chat-bd',
    title: 'Stranger Chat BD — Random Bangla Chat, No Sign-Up | Stranger',
    description: 'Stranger chat for Bangladesh: meet a random person in seconds, chat in Bangla, English or Banglish, add friends if you both want. Free, text only, 18+.',
    h1: 'Stranger Chat BD: Random Chat in Bangla',
    intro: P(
      'A <strong>stranger chat</strong> is simple: you press one button and you are connected to a random person you have never met. Stranger does that for Bangladesh — with Bangla in the interface, a Bangladesh-only option, and rules that keep it friendly.',
      'You don’t register, you don’t pay, and you don’t share your number. You get a Mask ID and an avatar, and the conversation is just text.'),
    sections: [
      ['How a stranger chat goes', UL(
        'You choose <strong>Only Bangladesh</strong> or <strong>Worldwide</strong> and, if you like, a few interests (cricket, music, study…).',
        'Stranger looks for someone who shares an interest first; if nobody does, you meet any stranger after a few seconds.',
        'You chat. Reply to a message, react with an emoji, send a sticker, or use the 💡 icebreaker for a first question.',
        'Not a good match? Tap <em>Next</em> and you are searching again straight away, in the same region.',
        'A good match? Both tap <em>Add friend</em>, and the chat moves to your Friends.')],
      ['Bangla, English and Banglish all work', P(
        'Write the way you talk. Bangla script, English and Banglish (“kemon acho?”) are all fine, and the filters that block abuse understand all three. The app itself switches between বাংলা and English with one button, and it starts in Bangla for visitors from Bangladesh.')],
      ['When the other person leaves', P(
        'If someone closes the app or loses signal, you see “Stranger is reconnecting…” for up to 30 seconds. If they come back, the chat simply continues. If not, you see “Stranger left the chat” with <em>Find new stranger</em>, <em>Talk again</em> (only if you both tap it within a minute) and a 👍/👎 rating that helps keep rude users out.')],
      ['What is never shared', P(
        'Links, phone numbers, emails and social-media handles are blocked before they reach the other person, so nobody can push you to another app or harvest your contacts. A random 1-to-1 chat is not stored on our servers; when it ends, it is gone from your chat list too.')],
    ],
    faq: [
      ['How fast do I get matched?', 'Usually within seconds. If very few people are online, it can take longer; the search never times out, and after 10 seconds you can also meet the last person you talked to again.'],
      ['Can I see the other person’s name?', 'A random stranger stays “Stranger” with an avatar. Only if you both tap Add friend do you see each other’s Mask ID.'],
      ['Can I save a stranger chat?', 'Yes, on your own device only, for 72 hours (⋮ → Save chat). A saved chat is read-only — it never lets anyone contact the other person again.'],
      ['What if someone is rude?', 'Tap ⋮ → Report or Block. Reports go to a review queue; three reports from different people within 24 hours pause an account automatically.'],
    ],
    related: ['stranger-bd', 'random-chat-bd', 'anonymous-chat-bangladesh', 'chat-without-login'],
  },
  {
    slug: 'talk-to-stranger-bangladesh',
    title: 'Talk to a Stranger in Bangladesh — Free Text Chat | Stranger',
    description: 'Want to talk to a stranger in Bangladesh? Free text chat with people across BD in Bangla or English — no number, no sign-up, safe filters, 18+.',
    h1: 'Talk to a Stranger in Bangladesh',
    intro: P(
      'Sometimes the easiest person to talk to is someone who doesn’t know you. Stranger lets you <strong>talk with a stranger</strong> from Bangladesh in a calm, text-only chat — no profile pictures, no follower counts, no pressure.',
      'Open the page, confirm you are 18+, and press <em>Start chatting</em>. You will be matched with someone new in a few seconds.'),
    sections: [
      ['Good reasons to talk to someone new', UL(
        'Practise your spoken-style English with someone patient.',
        'Talk about the match, the exam or the drama you are watching with someone who is into it too.',
        'Get an outside opinion on something you can’t ask friends about.',
        'Pass a late night when everyone you know is asleep.')],
      ['Starting the conversation', P(
        'Not sure what to say? Tap 💡 for an icebreaker question in Bangla or English, or add interests before you search so you meet someone who likes the same things. Keep the first message short and friendly — “Hi! কেমন আছেন?” works better than a long introduction.')],
      ['Talking safely', P(
        'Stranger is designed so you never have to give away personal details: there is no field for a phone number or Facebook profile, and the chat itself blocks numbers, links and handles. Still, think before you share where you study or work. If anything feels wrong, <em>Next</em>, <em>Block</em> and <em>Report</em> are one tap away.')],
      ['If you want to keep talking', P(
        'When both of you tap <em>Add friend</em>, you become friends and can chat again later — your friend chats are kept on your own device, not on our servers. You can also invite friends to a private group of up to 20 people.')],
    ],
    faq: [
      ['Is it OK to talk to strangers online?', 'It can be a good experience with sensible precautions: don’t share contact details, leave chats that feel wrong, and report abuse. Stranger blocks contact details in messages to help.'],
      ['Can I talk to strangers from Dhaka only?', 'Not by city — the choices are “Only Bangladesh” and “Worldwide”. Interests help you meet people with the same hobbies.'],
      ['Is voice or video available?', 'No video, and chats with strangers are text only on purpose: lighter on data, no unwanted images. Friends can make voice calls if both turn calls on.'],
      ['Do I need to be 18?', 'Yes. Stranger is for adults 18 and older only.'],
    ],
    related: ['stranger-bd', 'online-friends-bangladesh', 'anonymous-chat-bangladesh', 'ochena-chat'],
  },
  {
    slug: 'random-chat-bd',
    title: 'Random Chat BD — Meet a Random Person in Seconds | Stranger',
    description: 'Random chat in Bangladesh: one tap matches you with a random person. Next to skip, Add friend to keep. Free, Bangla + English, text only, 18+.',
    h1: 'Random Chat BD: One Tap, Someone New',
    intro: P(
      '<strong>Random chat</strong> is the purest version of meeting someone new online: you don’t choose who, the app does. On Stranger, a random chat takes one tap, and if it isn’t a good match, <em>Next</em> finds someone else immediately.',
      'Stranger works in your browser, on any phone, with nothing to install. It is free and text-only.'),
    sections: [
      ['Random, but not chaotic', P(
        'Random doesn’t mean anything goes. You still have a little control: pick <strong>Only Bangladesh</strong> or <strong>Worldwide</strong>, add interests to be matched with people who share them, and you won’t meet someone you blocked. If you just met someone and skipped them, you won’t be matched with them again while anyone else is waiting.')],
      ['Next, Talk again and ratings', UL(
        '<strong>Next</strong> ends the chat and searches again in the same region. It asks “Skip to the next stranger?” once (you can turn that off).',
        '<strong>Talk again</strong> appears after a chat ends; you reconnect only if you both tap it within 60 seconds.',
        '<strong>👍 / 👎</strong> after a chat: three thumbs-down from different people in 24 hours sends an account for review.')],
      ['Built for mobile data', P(
        'A random chat on Stranger is just text and tiny sticker codes, so it uses very little data and stays responsive on a weak 4G signal. If your connection drops for a moment, the chat resumes on its own when you are back.')],
      ['After a random chat', P(
        'When a random chat ends, it disappears from your chat list. Strangers stay strangers unless you both chose to become friends. If you met someone nice but forgot to add them, they appear under <em>People you met today</em> for 24 hours, where you can send one friend request.')],
    ],
    faq: [
      ['Is random chat free?', 'Yes, completely free, with no sign-up.'],
      ['Can I filter by gender or age?', 'No. Stranger doesn’t ask for gender or age (beyond confirming you are 18+), and doesn’t match by them.'],
      ['Why do I meet the same person again?', 'Only when the two of you are the only people waiting for more than 10 seconds; otherwise someone else is chosen.'],
      ['Are random chats stored?', 'No. Random 1-to-1 chats are not written to our database. You can save one on your own device for 72 hours, read-only.'],
    ],
    related: ['stranger-chat-bd', 'stranger-bd', 'chat-without-login', 'bangladeshi-chat-site'],
  },
  {
    slug: 'bd-chat-room',
    title: 'BD Chat Room — Free Bangladesh Group Chat Online | Stranger',
    description: 'BD chat room: join Bangladesh, Study, Tech, Music or Gaming group chats in one tap, see the last 24 hours, or make a private group. Free, 18+.',
    h1: 'BD Chat Room: Bangladesh Group Chats',
    intro: P(
      'A <strong>BD chat room</strong> is where you go when you want a crowd rather than one person. Stranger’s group chats are open groups by topic — the <strong>Bangladesh group</strong> is the busiest — where anyone can join in one tap and talk with everyone who is there.',
      'No account, no phone number, no app to install. Your Mask ID (like <em>LazyLotus#5094</em>) and avatar are all others see.'),
    sections: [
      ['The groups', UL(
        '<strong>Everyone</strong> — the general group.',
        '<strong>Bangladesh</strong> — for chatting about life, news and culture in Bangladesh, in Bangla or English.',
        '<strong>Study</strong> — exams, admission tests, university life and homework help.',
        '<strong>Tech</strong>, <strong>Music</strong>, <strong>Movies</strong>, <strong>Gaming</strong> and <strong>Random</strong>.')],
      ['What you see when you join', P(
        'You see the messages of the past 24 hours (up to 100 at a time — scroll up for more), how many people are in the group and who is typing, then “— You joined —”. Messages older than 24 hours are deleted for good. You can reply to a message, react with an emoji, or tap someone’s avatar to see their mask card (Add friend, Block, Report).')],
      ['Private groups for your friends', P(
        'Want a group just for your group? Tap <em>Create a group</em>, give it a name and an icon, and pick friends or people you met today to invite — no links needed. Up to 20 members. Invites arrive in the 🔔 bell with <em>Join</em> / <em>No thanks</em>. A private group that has been quiet for 30 days is deleted automatically (members get a warning at day 25).')],
      ['Keeping groups pleasant', P(
        'Group chats have a short slow mode (one message every few seconds), the same filters as 1-to-1 chats, and a <em>Report group</em> option. Owners of private groups can remove members. A banned person’s group messages are removed at once.')],
    ],
    faq: [
      ['Are BD chat room messages saved?', 'For 24 hours, inside that group only, so newcomers can catch up — then they are deleted.'],
      ['Can I make my own chat room?', 'Yes — a private group of up to 20 people that you invite without sharing links.'],
      ['Is there a Bangla chat room?', 'Yes, the Bangladesh group is mostly Bangla, and every group accepts Bangla, English and Banglish.'],
      ['Can I mute a busy group?', 'Yes, ⋮ → Mute notifications.'],
    ],
    related: ['group-chat-bd', 'bangla-chat-room', 'stranger-bd', 'online-friends-bangladesh'],
  },
  {
    slug: 'bangladeshi-chat-site',
    title: 'Bangladeshi Chat Site — Free, Bangla + English | Stranger',
    description: 'A Bangladeshi chat site that works in the browser: random chats, group chats and friends, Bangla and English, no sign-up, text only, made by ParaFree.',
    h1: 'A Free Bangladeshi Chat Site',
    intro: P(
      'Stranger is a <strong>Bangladeshi chat site</strong> in the simplest sense: it is made with Bangladesh in mind — Bangla interface, a Bangladesh-only option, filters that understand Bangla and Banglish — and it runs in any browser at stranger.parafree.app.',
      'It comes from <a href="https://parafree.app/">ParaFree</a>, the free writing-tools site (paraphraser, grammar checker, CV builder) many students in Bangladesh already use.'),
    sections: [
      ['Three ways to chat', UL(
        '<strong>Random 1-to-1</strong>: meet one new person at a time.',
        '<strong>Group chats</strong>: open topic groups and private groups of up to 20.',
        '<strong>Friends</strong>: when you both tap Add friend, you can chat again any time.')],
      ['Why a chat site and not an app?', P(
        'A website needs no download, no store account and almost no storage. It updates itself, it works on old phones, and you can still install it to your home screen if you want an icon. For a text chat, that is all you need.')],
      ['How we keep it honest', P(
        'Stranger is free with no premium tier and no ads inside chats. It shows a real count of people online — never an invented number. We don’t claim to be the biggest or the safest; we describe exactly what the app does on our <a href="safety">Safety</a> and <a href="privacy">Privacy</a> pages.')],
      ['What is stored', P(
        'Random 1-to-1 chats: nothing on our servers. Group chats: 24 hours, inside the group. Friend chats: only on your own device. Reports keep that chat’s messages for 30 days for review. You can delete everything on your device from Me → Your data.')],
    ],
    faq: [
      ['Who runs Stranger?', 'ParaFree, which also makes free writing tools at parafree.app.'],
      ['Is the site in Bangla?', 'Yes — Bangla and English, switchable at any time; it starts in Bangla for visitors from Bangladesh.'],
      ['Does it work on iPhone?', 'Yes, in Safari or any browser; you can add it to the Home Screen.'],
      ['Is there an age limit?', 'Yes, 18+.'],
    ],
    related: ['stranger-bd', 'bd-chat-room', 'chat-without-login', 'anonymous-chat-bangladesh'],
  },
  {
    slug: 'anonymous-chat-bangladesh',
    title: 'Anonymous Chat Bangladesh — No Number, No Sign-Up | Stranger',
    description: 'Anonymous chat for Bangladesh: talk without a phone number, email or Facebook. A Mask ID instead of your name, contact details blocked in chats. Free, 18+.',
    h1: 'Anonymous Chat in Bangladesh',
    intro: P(
      'In an <strong>anonymous chat</strong>, the other person knows nothing about you that you didn’t type. On Stranger, you never give us a phone number, email or social account — you get a Mask ID like <em>CleverMaple#6205</em> and an avatar, and that is what others see.',
      'We avoid the phrase “100% anonymous”, because what you write can always reveal who you are. What we can say is exactly what is and isn’t shared.'),
    sections: [
      ['What the other person sees', UL(
        'In a random chat: “Stranger” and an avatar — not even your Mask ID, unless you both add each other as friends.',
        'In a group chat: your Mask ID and avatar.',
        'Never: your phone number, email, IP address, device or location.')],
      ['What the app blocks for you', P(
        'Phone numbers, links, emails and social-media handles are blocked in messages before they are delivered, in any language. That stops people from pushing you to another app — and stops you from oversharing by accident.')],
      ['What we keep, and for how long', P(
        'To keep the service working and safe, the server sees a device ID and a hashed network address (used for bans and rate limits). Random chats aren’t stored. Group messages are kept 24 hours. If someone reports a chat, only that chat’s messages are kept for 30 days for review. Full details are on the <a href="privacy">Privacy</a> page.')],
      ['Staying anonymous yourself', UL(
        'Don’t share your full name, school, workplace or neighbourhood.',
        'Use a Mask name that isn’t your real name (the filters stop names that look like contact details).',
        'Turn off “Show friends when I’m online” in Me → Privacy if you prefer.')],
    ],
    faq: [
      ['Is Stranger completely anonymous?', 'No service can promise that, because your own words can identify you. Stranger asks for no personal details and blocks contact details in chats.'],
      ['Can I change my Mask name?', 'Yes, up to three times a day in Me → Edit mask. Your 4-digit number stays the same.'],
      ['Can people find me by my Mask ID?', 'They can see it on your mask card in group chats. Friendship always needs both people to agree.'],
      ['Can I hide when I’m online?', 'Yes. And if you hide yourself, you don’t see others’ online status either.'],
    ],
    related: ['stranger-chat-bd', 'chat-without-login', 'talk-to-stranger-bangladesh', 'stranger-bd'],
  },
  {
    slug: 'online-friends-bangladesh',
    title: 'Make Online Friends in Bangladesh — Free Chat | Stranger',
    description: 'Make online friends in Bangladesh: chat with strangers, and when you both tap Add friend, keep talking. Friend chats stay on your device. Free, 18+.',
    h1: 'Make Online Friends in Bangladesh',
    intro: P(
      'Most <strong>online friends</strong> start as strangers. Stranger is built around that moment: you chat with someone new, the conversation clicks, and you both tap <em>Add friend</em>. From then on you see each other’s Mask ID and can chat whenever you are both around.',
      'There is no friend request spam: friendship always needs both people to agree.'),
    sections: [
      ['Three ways to become friends', UL(
        'In a random chat: both tap <strong>Add friend</strong> (the button with the person-plus icon).',
        'From <strong>People you met today</strong>: send one friend request; they decide.',
        'From a group chat: tap someone’s avatar → <strong>Add friend</strong>; they decide.')],
      ['What friends get', UL(
        'A friend chat with replies, reactions, stickers and “Seen” (if you both allow it).',
        'Online status: “Active now” or “Active 2h ago” — unless someone hides it.',
        'Private groups: invite friends to a group of up to 20 without sharing any link.')],
      ['Your friend chats stay with you', P(
        'Friend messages are relayed live and stored only on your own device — not on our servers. If you clear your browser data, they are gone. That is a deliberate privacy choice.')],
      ['Friendly, not pushy', P(
        'You can mute a friend, invite them to a group, or <em>Unfriend & block</em> at any time (long-press their row in Friends). You can also turn off friend requests from people you met in Me → Privacy.')],
    ],
    faq: [
      ['Can I add a friend by phone number?', 'No — Stranger never uses phone numbers. Friends are made in the app, by mutual agreement.'],
      ['How many friend requests can I send?', 'One per person; if they don’t answer, you can try again after 7 days.'],
      ['Where are my friend chats stored?', 'Only on your device.'],
      ['Can friends see when I’m online?', 'Yes, unless you turn it off in Me → Privacy.'],
    ],
    related: ['talk-to-stranger-bangladesh', 'group-chat-bd', 'stranger-bd', 'make-friends-online'],
  },
  {
    slug: 'group-chat-bd',
    title: 'Group Chat BD — Topic Groups and Private Groups | Stranger',
    description: 'Group chat in Bangladesh: join open topic groups or create a private group of up to 20 and invite friends without links. 24-hour history, free, 18+.',
    h1: 'Group Chat BD',
    intro: P(
      'Sometimes one-to-one is too quiet. <strong>Group chat</strong> on Stranger gives you two options: open topic groups anyone can join, and private groups you create for the people you choose.',
      'Both are free and work in the browser, in Bangla and English.'),
    sections: [
      ['Open groups', P(
        'Bangladesh, Study, Cricket, Tech, Music, Movies, Gaming, Late Night, Random and Everyone. Join in one tap and see the last 24 hours of messages so you can catch up. Switching tabs never “leaves” a group — come back and the history is still there.')],
      ['Private groups', UL(
        '<strong>Create a group</strong> at the top of Group Chat: a name, an icon, and people to invite.',
        'Invite friends or people you met today — they get an invite in 🔔 with Join / No thanks.',
        'Up to 20 members; the owner decides whether members can invite too.',
        'Owners can remove members, reset the link and hand over ownership.')],
      ['Group menu', P(
        'Members (with online dots and a Friend badge), Add member, Mute notifications, Report group and Leave group — all from ⋮. The header shows how many people are online out of how many members.')],
      ['A group’s lifetime', P(
        'Open groups are permanent. A private group lives while people talk: after 25 quiet days members are warned, and after 30 days without messages it is deleted. It is also deleted when the last member leaves.')],
    ],
    faq: [
      ['How many people can join a private group?', '20.'],
      ['Do I need a link to invite someone?', 'No. Invite friends or people you met today from the Add member picker.'],
      ['Are group messages stored?', 'For 24 hours, then deleted.'],
      ['Can I leave a group and come back?', 'Open groups: any time. Private groups: only with a new invite.'],
    ],
    related: ['bd-chat-room', 'bangla-chat-room', 'online-friends-bangladesh', 'stranger-bd'],
  },
  {
    slug: 'chat-without-login',
    title: 'Chat Without Login — Free, No Account, No Number | Stranger',
    description: 'Chat without login or sign-up: open the page, confirm you are 18+, and start. No email, no phone number, no password. Free text chat in Bangla and English.',
    h1: 'Chat Without Login',
    intro: P(
      'Most chat apps want an email, a phone number, a password and a profile before you can say hello. Stranger wants none of them. You can <strong>chat without login</strong>: open the page, tick that you are 18 or older, and you are chatting.',
      'Behind the scenes, your browser gets a random device ID that keeps your Mask ID, friends and settings on this device.'),
    sections: [
      ['How it works without an account', P(
        'Your identity lives in your browser: a random device ID (never your number), your Mask ID, your friends list and your settings. That is why you can use Stranger instantly — and also why there is no “recover my account”: if you clear your browser data, you start fresh with a new Mask.')],
      ['What you can do', UL(
        'Random 1-to-1 chats with Next, reactions, replies and stickers.',
        'Open group chats and private groups.',
        'Friends, notifications in the 🔔 bell, and optional push alerts for friend messages.',
        'Install to your home screen like an app.')],
      ['Why no login is safer for you', P(
        'With no email or number on file, there is nothing personal to leak, sell or spam. Abuse is handled with device bans, hashed-network bans and reports instead of identity checks.')],
      ['Using more than one device', P(
        'Each browser has its own Mask. Friendships are tied to that Mask, so your phone and laptop are two different people in Stranger. That keeps things simple and private.')],
    ],
    faq: [
      ['Do I need an email?', 'No.'],
      ['What happens if I clear my browser?', 'Your Mask, friends and chats on that device are gone; you start fresh.'],
      ['Can I use it on a shared computer?', 'You can, but use a private window and close it when you are done.'],
      ['Is it free?', 'Yes.'],
    ],
    related: ['anonymous-chat-bangladesh', 'stranger-chat-bd', 'chat-without-registration', 'stranger-bd'],
  },
  {
    slug: 'ochena-chat',
    title: 'Ochena Chat — Ochena Manusher Sathe Free Chat | Stranger',
    description: 'Ochena chat: ochena manusher sathe free chat koro, sign-up chara. অচেনা মানুষের সাথে ফ্রি চ্যাট — Bangladesh ba sara bishwer manusher sathe. 18+.',
    h1: 'Ochena Chat — অচেনা মানুষের সাথে চ্যাট',
    intro: P(
      '<strong>Ochena manusher sathe chat</strong> korte chao, kintu phone number dite chao na? Stranger-e tumi ek tap-e notun karo sathe kotha bolte paro — Bangladesh theke ba sara bishwer manusher sathe. Kono sign-up nai, kono app download korte hobe na.',
      'অচেনা মানুষের সাথে ফ্রি চ্যাট করুন — শুধু “চ্যাট শুরু করুন” চাপুন, ১৮+ নিশ্চিত করুন, আর কয়েক সেকেন্ডে নতুন কারও সাথে কথা শুরু।'),
    sections: [
      ['Kivabe kaj kore (৩ ধাপে)', UL(
        '<strong>১.</strong> “Start chatting” chapo — Bangladesh only ba Worldwide bechhe nao.',
        '<strong>২.</strong> Ekjon ochena manush-er sathe match hobe; Bangla, English ba Banglish — je bhabe khushi likho.',
        '<strong>৩.</strong> Bhalo na lagle <em>Next</em>; bhalo lagle duijonei <em>Add friend</em>.')],
      ['Keno Stranger?', UL(
        'Puro app Bangla ar English-e; Banglish-o bujhe.',
        'Phone number, email, Facebook — kichui lage na. Tumi pabe ekta Mask ID (jemon <em>SilentTiger#4821</em>).',
        'Shudhu text — kom data-e chole, kharap chhobi pathano jay na.',
        'Link, phone number ar social ID chat-ei block hoy.')],
      ['Group chat-o ache', P(
        'Ekar chaile random chat, dol bedhe chaile group chat: Bangladesh, Study, Tech, Music, Gaming group. Nijeder group banate paro (20 jon porjonto) — link chara friend-der invite koro.')],
      ['Niyom', P(
        'Shudhu 18+. Gali, hoyrani, sexual message, spam ba taka chaowa nishedh — Report korle review hoy, ar bar bar report hole account bondho hoy. অসুবিধা হলে ⋮ → Block বা Report।')],
    ],
    faq: [
      ['Ochena chat ki free?', 'Haa, puro free — kono premium nai.'],
      ['Phone number lagbe?', 'Na. Kono sign-up nai.'],
      ['Shudhu Bangladesh-er manusher sathe ki chat kora jay?', 'Haa — “Only Bangladesh” bechhe nao. Direct ashle eta-i default.'],
      ['Eta ki onno kono chat app-er sathe juralo?', 'Na. Stranger ParaFree-er toiri, onno kono app-er sathe somporko nai.'],
    ],
    related: ['stranger-bd', 'stranger-chat-bd', 'talk-to-stranger-bangladesh', 'bn/অচেনা-চ্যাট'],
  },
];

const bn = [
  {
    slug: 'bn/অচেনা-চ্যাট',
    lang: 'bn',
    title: 'অচেনা চ্যাট — অচেনা মানুষের সাথে ফ্রি চ্যাট | Stranger',
    description: 'অচেনা চ্যাট: সাইন-আপ ছাড়া অচেনা মানুষের সাথে ফ্রি টেক্সট চ্যাট — বাংলাদেশ বা সারা বিশ্ব। ফোন নম্বর লাগবে না, শুধু ১৮+।',
    h1: 'অচেনা চ্যাট — নতুন মানুষের সাথে কথা বলুন',
    intro: P(
      'কখনো কখনো এমন কারও সাথে কথা বলতে ইচ্ছে করে, যে আপনাকে চেনে না। <strong>অচেনা চ্যাট</strong> ঠিক সেটাই: এক ট্যাপে একজন নতুন মানুষের সাথে সংযোগ, কোনো প্রোফাইল ছবি বা ফলোয়ার ছাড়াই, শুধু কথা।',
      'Stranger ব্রাউজারেই চলে — কোনো অ্যাপ ডাউনলোড করতে হয় না, অ্যাকাউন্টও খুলতে হয় না। ফোন নম্বর বা ইমেইল চাওয়া হয় না।'),
    sections: [
      ['কেন মানুষ অচেনা চ্যাট করে', UL(
        'ইংরেজি বলার অনুশীলন করতে।',
        'খেলা, পরীক্ষা, গান বা সিনেমা নিয়ে একই আগ্রহের কারও সাথে গল্প করতে।',
        'বন্ধুদের বলা যায় না এমন বিষয়ে বাইরের কারও মত জানতে।',
        'রাত জেগে থাকলে সময় কাটাতে।')],
      ['আপনার পরিচয় কীভাবে গোপন থাকে', P(
        'র‍্যান্ডম চ্যাটে অন্যজন শুধু “Stranger” আর একটা অ্যাভাটার দেখেন। দুজনেই “বন্ধু যোগ করুন” চাপলে তবেই একে অপরের মাস্ক আইডি (যেমন <em>SilentTiger#4821</em>) দেখা যায়। ফোন নম্বর, লিংক, ইমেইল আর সোশ্যাল মিডিয়া আইডি চ্যাটেই ব্লক হয়।')],
      ['চ্যাট শেষ হলে', P(
        'কেউ চলে গেলে বা নেট চলে গেলে ৩০ সেকেন্ড পর্যন্ত “অচেনা মানুষটি আবার সংযোগ করছেন…” দেখায়; ফিরে এলে চ্যাট চলতে থাকে। না ফিরলে “নতুন কাউকে খুঁজুন”, “আবার কথা বলুন” আর 👍/👎। শেষ হওয়া র‍্যান্ডম চ্যাট আপনার তালিকা থেকে সঙ্গে সঙ্গে চলে যায় — অচেনা মানুষ অচেনাই থাকেন।')],
      ['খরচ', P(
        'কিছুই না। Stranger ফ্রি, কোনো প্রিমিয়াম নেই। ফ্রি সার্ভারে চলে বলে খুব ব্যস্ত সময়ে কয়েক মিনিটের জন্য “Stranger এখন পূর্ণ” দেখাতে পারে।')],
    ],
    faq: [
      ['অচেনা চ্যাট কি ফ্রি?', 'হ্যাঁ, সম্পূর্ণ ফ্রি, সাইন-আপ ছাড়া।'],
      ['শুধু বাংলাদেশের মানুষের সাথে চ্যাট করা যায়?', 'হ্যাঁ — “শুধু বাংলাদেশ” বেছে নিন। সরাসরি এলে এটাই ডিফল্ট।'],
      ['ছবি বা ভিডিও পাঠানো যায়?', 'না, Stranger শুধু টেক্সট — কম ডেটায় চলে আর অনাকাঙ্ক্ষিত ছবি আসে না।'],
      ['এটা কি অন্য কোনো চ্যাট অ্যাপের সাথে যুক্ত?', 'না। Stranger বানিয়েছে ParaFree; অন্য কোনো অ্যাপের সাথে সম্পর্ক নেই।'],
    ],
    related: ['bn/অচেনা-মানুষের-সাথে-চ্যাট', 'bn/অপরিচিতদের-সাথে-কথা-বলা', 'bn/বাংলা-চ্যাট-রুম', 'stranger-bd'],
  },
  {
    slug: 'bn/বাংলা-চ্যাট-রুম',
    lang: 'bn',
    title: 'বাংলা চ্যাট রুম — ফ্রি গ্রুপ চ্যাট, সাইন-আপ নেই | Stranger',
    description: 'বাংলা চ্যাট রুম: বাংলাদেশ, পড়াশোনা, টেক, গান, গেমিং গ্রুপে এক ট্যাপে যোগ দিন, বা নিজের প্রাইভেট গ্রুপ বানান। ফ্রি, ১৮+।',
    h1: 'বাংলা চ্যাট রুম',
    intro: P(
      'একজনের সাথে নয়, অনেকের সাথে আড্ডা দিতে চাইলে <strong>বাংলা চ্যাট রুম</strong>। Stranger-এর গ্রুপ চ্যাটে বিষয়ভিত্তিক গ্রুপ আছে — সবচেয়ে জমজমাট “বাংলাদেশ গ্রুপ” — যেখানে যে কেউ এক ট্যাপে ঢুকতে পারেন।',
      'বাংলা, ইংরেজি বা বাংলিশ — যেভাবে খুশি লিখুন। অ্যাকাউন্ট বা ফোন নম্বর লাগবে না।'),
    sections: [
      ['গ্রুপগুলো', UL(
        '<strong>বাংলাদেশ</strong> — দেশের খবর, জীবন, সংস্কৃতি নিয়ে আড্ডা।',
        '<strong>পড়াশোনা</strong> — পরীক্ষা, ভর্তি, বিশ্ববিদ্যালয়।',
        '<strong>টেক</strong>, <strong>গান</strong>, <strong>সিনেমা</strong>, <strong>গেমিং</strong>, <strong>র‍্যান্ডম</strong> আর <strong>সবাই</strong>।')],
      ['ঢুকলে কী দেখবেন', P(
        'গত ২৪ ঘণ্টার মেসেজ (একবারে ১০০টি পর্যন্ত — আরও দেখতে ওপরে স্ক্রল করুন), গ্রুপে কতজন আছেন, কে লিখছেন, তারপর “— আপনি যোগ দিলেন —”। ২৪ ঘণ্টার পুরোনো মেসেজ মুছে যায়। কারও অ্যাভাটারে ট্যাপ করলে মাস্ক কার্ড: বন্ধু যোগ, ব্লক, রিপোর্ট।')],
      ['নিজের প্রাইভেট গ্রুপ', P(
        '“গ্রুপ বানান” চাপুন, নাম আর আইকন দিন, তারপর বন্ধু বা আজ যাদের সাথে দেখা হয়েছে তাদের আমন্ত্রণ জানান — কোনো লিংক লাগবে না। সর্বোচ্চ ২০ জন। ৩০ দিন চুপচাপ থাকলে গ্রুপ নিজে থেকে মুছে যায় (২৫ দিনে সতর্কবার্তা)।')],
      ['গ্রুপ ভদ্র রাখতে', P(
        'গ্রুপে অল্প স্লো মোড আছে, ১-টু-১ চ্যাটের মতোই ফিল্টার, আর “গ্রুপ রিপোর্ট করুন”। নিষিদ্ধ কেউ হলে তার গ্রুপ মেসেজ সঙ্গে সঙ্গে মুছে যায়।')],
    ],
    faq: [
      ['বাংলা চ্যাট রুমের মেসেজ কি সেভ থাকে?', '২৪ ঘণ্টা, শুধু সেই গ্রুপে — তারপর মুছে যায়।'],
      ['নিজের গ্রুপ বানানো যায়?', 'হ্যাঁ, ২০ জন পর্যন্ত প্রাইভেট গ্রুপ, লিংক ছাড়াই আমন্ত্রণ।'],
      ['গ্রুপের নোটিফিকেশন বন্ধ করা যায়?', 'হ্যাঁ, ⋮ → নোটিফিকেশন বন্ধ করুন।'],
      ['ফ্রি?', 'হ্যাঁ।'],
    ],
    related: ['bn/অচেনা-চ্যাট', 'bn/অনলাইনে-বন্ধু-বানান', 'bd-chat-room', 'group-chat-bd'],
  },
  {
    slug: 'bn/অপরিচিতদের-সাথে-কথা-বলা',
    lang: 'bn',
    title: 'অপরিচিতদের সাথে কথা বলা — নিরাপদ ফ্রি চ্যাট | Stranger',
    description: 'অপরিচিতদের সাথে কথা বলা নিরাপদে: ফোন নম্বর ছাড়া, যোগাযোগের তথ্য চ্যাটেই ব্লক, রিপোর্ট ও ব্লক এক ট্যাপে। ফ্রি টেক্সট চ্যাট, ১৮+।',
    h1: 'অপরিচিতদের সাথে নিরাপদে কথা বলুন',
    intro: P(
      '<strong>অপরিচিতদের সাথে কথা বলা</strong> মজার হতে পারে — যদি কিছু সাবধানতা মেনে চলেন। Stranger এমনভাবে বানানো যাতে ব্যক্তিগত তথ্য দেওয়ার দরকারই না পড়ে।',
      'এই পাতায় সহজ ভাষায় বলা আছে কী দেখা যায়, কী যায় না, আর খারাপ লাগলে কী করবেন।'),
    sections: [
      ['অন্যজন কী দেখেন', UL(
        'র‍্যান্ডম চ্যাটে: “Stranger” আর একটা অ্যাভাটার।',
        'গ্রুপ চ্যাটে: আপনার মাস্ক আইডি আর অ্যাভাটার।',
        'কখনোই না: ফোন নম্বর, ইমেইল, আইপি ঠিকানা বা অবস্থান।')],
      ['১০টি ছোট টিপস', UL(
        'পুরো নাম, স্কুল, কর্মস্থল বা এলাকা বলবেন না।',
        'কেউ অন্য অ্যাপে যেতে বললে রাজি হবেন না — Stranger-এ লিংক ও আইডি এমনিতেই ব্লক।',
        'টাকা, রিচার্জ বা বিকাশ চাইলে সঙ্গে সঙ্গে রিপোর্ট করুন।',
        'অস্বস্তি লাগলে “পরেরজন” চাপুন — ব্যাখ্যা দিতে হবে না।',
        'ব্যক্তিগত ছবি বা তথ্য চাইলে ব্লক করুন।',
        'নিজের মাস্ক নামে আসল নাম রাখবেন না।',
        'অনলাইন স্ট্যাটাস লুকাতে চাইলে আমি → প্রাইভেসি।',
        'আজ যাদের সাথে দেখা হয়েছে তাদের অনুরোধ নিতে না চাইলে সেটিংস বন্ধ করুন।',
        'রাগের মাথায় কিছু লিখবেন না — মেসেজ রিপোর্ট হতে পারে।',
        'মনে রাখবেন, শুধু ১৮+।')],
      ['খারাপ কিছু হলে', P(
        '⋮ → রিপোর্ট করুন: শুধু সেই চ্যাটের মেসেজ ৩০ দিন রিভিউয়ের জন্য রাখা হয়। ২৪ ঘণ্টায় তিনজন আলাদা মানুষের রিপোর্টে অ্যাকাউন্ট ২৪ ঘণ্টার জন্য বন্ধ হয়ে যায়। ব্লক করলে সেই মানুষটির সাথে আর ম্যাচ হয় না।')],
      ['আরও জানুন', P(
        'বিস্তারিত নিয়ম <a href="../safety">নিরাপত্তা</a> পাতায়, আর কী রাখা হয় তা <a href="../privacy">প্রাইভেসি</a> পাতায়।')],
    ],
    faq: [
      ['অপরিচিতদের সাথে চ্যাট কি নিরাপদ?', 'সাবধান থাকলে ভালো অভিজ্ঞতা হতে পারে। Stranger যোগাযোগের তথ্য ব্লক করে আর রিপোর্ট-ব্লক সহজ রাখে, তবে কোনো সার্ভিসই ঝুঁকি একেবারে শূন্য করতে পারে না।'],
      ['কেউ বিরক্ত করলে কী করব?', '⋮ → ব্লক বা রিপোর্ট।'],
      ['আমার চ্যাট কি সেভ হয়?', 'র‍্যান্ডম চ্যাট সার্ভারে রাখা হয় না; গ্রুপ মেসেজ ২৪ ঘণ্টা থাকে।'],
      ['বয়স কত হতে হবে?', '১৮ বা তার বেশি।'],
    ],
    related: ['bn/অচেনা-চ্যাট', 'bn/অচেনা-মানুষের-সাথে-চ্যাট', 'anonymous-chat-bangladesh', 'talk-to-stranger-bangladesh'],
  },
  {
    slug: 'bn/অনলাইনে-বন্ধু-বানান',
    lang: 'bn',
    title: 'অনলাইনে বন্ধু বানান — ফ্রি চ্যাট, দুজনের সম্মতিতে | Stranger',
    description: 'অনলাইনে বন্ধু বানান: অচেনা কারও সাথে ভালো আলাপ হলে দুজনেই “বন্ধু যোগ করুন” চাপুন। বন্ধুর চ্যাট শুধু আপনার ডিভাইসে থাকে। ফ্রি, ১৮+।',
    h1: 'অনলাইনে বন্ধু বানান',
    intro: P(
      'বেশিরভাগ <strong>অনলাইন বন্ধু</strong> শুরুতে অচেনাই থাকে। Stranger-এ সেই মুহূর্তটাই আসল: আলাপ জমে গেলে দুজনেই “বন্ধু যোগ করুন” চাপেন, আর তখন থেকে যখন খুশি কথা বলতে পারেন।',
      'বন্ধুত্বে সবসময় দুজনের সম্মতি লাগে — অনুরোধের বন্যা নেই।'),
    sections: [
      ['বন্ধু হওয়ার তিন উপায়', UL(
        'র‍্যান্ডম চ্যাটে: দুজনেই <strong>বন্ধু যোগ করুন</strong>।',
        '<strong>আজ যাদের সাথে দেখা হয়েছে</strong>: একবার অনুরোধ পাঠান; উনি সিদ্ধান্ত নেবেন।',
        'গ্রুপ চ্যাটে: অ্যাভাটারে ট্যাপ → <strong>বন্ধু যোগ করুন</strong>।')],
      ['বন্ধুরা কী পান', UL(
        'রিপ্লাই, রিঅ্যাকশন, স্টিকার আর “দেখেছেন” সহ বন্ধুর চ্যাট।',
        'অনলাইন স্ট্যাটাস: “এখন সক্রিয়” বা “২ ঘণ্টা আগে সক্রিয়” — কেউ লুকালে দেখা যায় না।',
        'লিংক ছাড়াই ২০ জনের প্রাইভেট গ্রুপে আমন্ত্রণ।')],
      ['বন্ধুর চ্যাট আপনার কাছেই', P(
        'বন্ধুর মেসেজ লাইভ পৌঁছে দেওয়া হয় আর শুধু আপনার ডিভাইসে রাখা হয় — আমাদের সার্ভারে নয়। ব্রাউজারের ডেটা মুছলে সেগুলোও মুছে যায়।')],
      ['নিয়ন্ত্রণ আপনার হাতে', P(
        'বন্ধুকে মিউট, গ্রুপে আমন্ত্রণ, বা “আনফ্রেন্ড ও ব্লক” — বন্ধুর সারিতে লং-প্রেস করলেই। একজনকে একবারই অনুরোধ পাঠানো যায়; উত্তর না দিলে ৭ দিন পর আবার।')],
    ],
    faq: [
      ['ফোন নম্বর দিয়ে বন্ধু যোগ করা যায়?', 'না, Stranger কখনো ফোন নম্বর ব্যবহার করে না।'],
      ['বন্ধুর চ্যাট কোথায় থাকে?', 'শুধু আপনার ডিভাইসে।'],
      ['অনলাইন থাকলে বন্ধুরা কি দেখতে পায়?', 'হ্যাঁ, যদি না আপনি আমি → প্রাইভেসিতে বন্ধ করেন।'],
      ['ফ্রি?', 'হ্যাঁ।'],
    ],
    related: ['bn/অচেনা-চ্যাট', 'bn/বাংলা-চ্যাট-রুম', 'online-friends-bangladesh', 'make-friends-online'],
  },
];

module.exports = { en, bn };
