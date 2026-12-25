// Stranger — organic growth (Dec 2026): pages that answer one question directly (people and AI assistants), plus
// India / Pakistan / diaspora pages. Rules: a 2–3 sentence answer first, facts that match the app, limits said plainly,
// no made-up numbers, no other chat service named except Omegle (closed) on /omegle-alternative.
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const OL = (...a) => '<ol>' + a.map((x) => `<li>${x}</li>`).join('') + '</ol>';
const TABLE = (head, rows) => `<div class="tbl-wrap"><table class="cmp"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const UPDATED = '2026-12-26';

module.exports = [
  {
    slug: 'omegle-alternative', updated: UPDATED,
    title: 'Free text Omegle alternative — no sign-up, safer',
    description: 'Omegle closed in November 2023. Stranger is a free, text-only Omegle alternative: no sign-up, a bot check, contact details blocked, report and block, 18+.',
    h1: 'Free text Omegle alternative — no sign-up, safer by design',
    intro: P(
      '<strong>Omegle closed in November 2023 and has not come back. Stranger is a free, text-only alternative: you press one button and chat one-to-one with a random person, with no sign-up.</strong> It is for adults (18+), it checks for bots, it stops phone numbers and links from being sent to strangers, and every chat has Report and Block.'),
    sections: [
      ['What happened to Omegle?', P(
        'Omegle started in 2009 and paired random visitors for text and, later, video chat. In November 2023 its founder, Leif K-Brooks, closed it with a public letter that said running the site was no longer sustainable, financially or psychologically, and that some people had misused it for serious crimes. The closure came shortly after a lawsuit about abuse on the site was settled.',
        'If a page today still carries the Omegle name, it is not the original service. Be careful with copies: do not install files from them and do not enter card details.')],
      ['Omegle and Stranger side by side', TABLE(['', 'Omegle (2009–2023)', 'Stranger'], [
        ['Status', 'Closed since November 2023', 'Open; launched 23 December 2026'],
        ['Format', 'Text and video with strangers', 'Text only with strangers; own stickers and emoji reactions'],
        ['Sign-up', 'Not needed', 'Not needed; you get a Mask ID instead of a name'],
        ['Interests', 'Optional tags', 'Optional tags, up to five; anyone after about eight seconds'],
        ['Contact details', 'You could type them', 'Phone numbers, links, emails and social handles are stopped before sending'],
        ['Bots', 'Often reported by its users', 'A human check before the first chat, and “This is a bot” as a report reason'],
        ['Meeting again', 'Chat over, person gone', 'Both tap Add friend, or both tap Talk again within a minute'],
        ['Encryption', 'Not stated', 'One-to-one chats are end-to-end encrypted; group chats are not'],
      ])],
      ['Why we left video out', P(
        'The trouble on random video sites was rarely the conversation. It was what appeared on camera before anyone could look away. A text message can be read, ignored or reported, and nobody has to show a face, a bedroom or a school uniform to say hello.',
        'That is a real trade-off. If seeing the other person is the point for you, Stranger will feel too quiet. Friends who both switch calls on can talk by voice, but a stranger can never ring you.')],
      ['What “safer” means here, and what it does not', UL(
        'You confirm you are 18 or older and accept five short rules before the first chat. This is a declaration, not an ID check.',
        'Sexual and abusive words are filtered in English, Bangla and Banglish. Other languages are covered less well.',
        'Three reports from different people within 24 hours pause someone for 24 hours, without waiting for a moderator.',
        'Because one-to-one chats are encrypted, we cannot read along. A reviewer sees messages only if the person reporting chooses to send them.',
        'No filter catches everything. People can still lie, so keep your surname, workplace and address to yourself.')],
      ['Moving over from Omegle: what to expect', OL(
        'Open Stranger, tap Start chatting and tick the 18+ box.',
        'Choose Worldwide if you want the old “anyone, anywhere” feeling, or Only Bangladesh for people in the Bangladesh queue.',
        'Add a few interests if you used Omegle’s tags. Leave them empty for a completely random match.',
        'Say something specific first. Tap Next whenever a chat goes nowhere.')
        + P('Stranger is young, so at quiet hours a match may take longer than you remember. The home page shows the live number of people online, and the <a href="chat-rooms-without-registration">group chats</a> keep the last 24 hours of messages if you would rather read before you talk.')],
    ],
    faq: [
      ['Is Omegle coming back?', 'We know of no announced plan. The original site closed in November 2023. Stranger is a separate service made by ParaFree and has no connection to Omegle.'],
      ['Is there an Omegle alternative without video?', 'Yes. Stranger is text only with strangers: no camera, no photos and no files.'],
      ['Do I need an account or an email address?', 'No. Your browser gets a random Mask ID such as SilentTiger#4821. Clearing your browser data removes it, and it cannot be recovered.'],
      ['Is it really free?', 'Yes, with no premium plan. It runs on free hosting plans, so at a rare peak it can say it is full and ask you to try again in a few minutes.'],
      ['Can people under 18 use it?', 'No. Stranger is for adults only. If someone seems younger, leave and report the chat.'],
    ],
    related: ['text-chat-with-strangers', 'talk-to-strangers-online', 'how-to-talk-to-strangers-online-safely', 'anonymous-chat-no-signup', 'about'],
  },
  {
    slug: 'text-chat-with-strangers', updated: UPDATED,
    title: 'Text chat with strangers — free, worldwide, no video',
    description: 'Text chat with strangers from around the world: free, in your browser, no camera and no sign-up. How matching works, when to come and what to write first.',
    h1: 'Text chat with strangers, worldwide',
    intro: P(
      '<strong>To text chat with a stranger, open Stranger in any browser, tap Start chatting, confirm you are 18 or older and choose Worldwide.</strong> You are paired one-to-one with someone who is waiting at the same moment. It is free, there is no camera, and you never enter a name, email or phone number.'),
    sections: [
      ['Why people still choose text', UL(
        '<strong>You can do it anywhere.</strong> On a bus, in a shared flat, during a night shift. Nobody around you hears it.',
        '<strong>You have time to think.</strong> That matters if English is your second or third language.',
        '<strong>It is light.</strong> Messages are tiny, so a weak signal or a small data pack is enough.',
        '<strong>It is about what you say.</strong> No one judges a face, an accent or the state of your kitchen.')],
      ['Text, voice or video: which suits you?', TABLE(['', 'Text with strangers', 'Voice', 'Video'], [
        ['What you reveal', 'Only what you type', 'Your voice, accent and background sounds', 'Your face and surroundings'],
        ['Data use', 'Very low', 'Low to medium', 'High'],
        ['Good for shy people', 'Yes', 'Sometimes', 'Rarely'],
        ['Risk of unwanted images', 'None on Stranger: images cannot be sent', 'None', 'High on random video sites'],
        ['On Stranger', 'Everyone', 'Friends only, when both switch it on', 'Not offered'],
      ])],
      ['How the worldwide match works', P(
        'Everyone who picks Worldwide waits in one queue. If you added interests, Stranger first looks for a person who typed one of the same words. After roughly eight seconds it stops being picky and connects you with whoever is there. The person you just left is avoided while anybody else is waiting.',
        'If a phone locks or a train enters a tunnel, the chat is held for about 30 seconds and carries on when the connection returns. You will see “Stranger is reconnecting…” rather than an abrupt goodbye.')],
      ['When to come online', P(
        'The queue is live, so timing matters more than on a forum. Stranger started in Bangladesh, where the evening runs from about 14:00 to 18:00 UTC. That is morning to midday on the US east coast, afternoon in Britain and late night in Malaysia. Outside those hours, check the online number on the home page first, or leave a message in a group chat where it stays readable for a day.')],
      ['Openers that work better than “hi”', UL(
        '“What is the weather doing where you are, and are you hiding from it?”',
        '“I am trying to cook something new this week. What should I attempt?”',
        '“What is a word in your language that English does not have?”',
        '“Which film have you watched more than three times?”')
        + P('Stuck? The 💡 button in the message box suggests a question for you. And if a chat does not click, Next is not rude. Everyone here uses it.')],
      ['What you can send', P(
        'Messages of up to 500 characters, our own stickers, emoji reactions and replies that quote a line. You cannot send photos, voice notes, videos, files or links to a stranger. The browser blocks phone numbers and social handles before they leave your device, which also means nobody can pressure you into “just” sharing one.')],
      ['Rules in one breath', P(
        'Be 18 or older, be kind, no sexual messages, no selling and no begging. A chat that breaks the rules can be reported in two taps. For the longer version, read <a href="how-to-talk-to-strangers-online-safely">how to talk to strangers online safely</a>.')],
    ],
    faq: [
      ['Can I choose which country I chat with?', 'There are two choices: Worldwide and Only Bangladesh. There is no filter for any other single country.'],
      ['Which language do people use?', 'English is the common language in the worldwide queue. Bangla is common too. Add a language as an interest to find someone who listed the same one.'],
      ['Are the messages stored?', 'Random one-to-one chats are not stored on our servers, and they are end-to-end encrypted while you talk. You can choose to keep a copy on your own device for 72 hours.'],
      ['Does it work on an old phone?', 'It needs a reasonably current browser, because encryption runs in the browser itself. If yours is too old, the app tells you to update.'],
    ],
    related: ['talk-to-strangers-online', 'anonymous-chat-no-signup', 'chat-rooms-without-registration', 'chat/late-night', 'omegle-alternative'],
  },
  {
    slug: 'talk-to-strangers-online', updated: UPDATED,
    title: 'Talk to strangers online — free and safety-first',
    description: 'Where and how to talk to strangers online without giving away who you are: what to check on any site, how Stranger handles safety, and its honest limits.',
    h1: 'Talk to strangers online, with safety first',
    intro: P(
      '<strong>You can talk to strangers online for free on Stranger: a text-only site for adults that needs no account and keeps contact details out of chats with people you do not know.</strong> Whichever site you use, check four things before you start: who can join, what others can send you, how you leave, and what happens to a report.'),
    sections: [
      ['Four checks for any stranger-chat site', OL(
        '<strong>Age rule.</strong> Does it say who it is for? A site that welcomes teenagers and adults in the same queue is one to skip.',
        '<strong>What can reach you.</strong> Can a stranger send you images, links or a call without asking? The fewer channels, the fewer bad surprises.',
        '<strong>The exit.</strong> Leaving should take one tap and need no explanation.',
        '<strong>Reports.</strong> Look for a report button inside the chat and a page that explains what a report leads to.')
        + P('A privacy page in plain words is a good sign. A page that promises perfect safety is not: nobody can promise that about strangers.')],
      ['How Stranger answers those four', TABLE(['Question', 'On Stranger'], [
        ['Who can join?', 'Adults who confirm they are 18+ and accept the rules. It is a promise, not an ID check, so stay alert.'],
        ['What can a stranger send?', 'Text, our stickers and emoji reactions. No photos, files, links, numbers or calls.'],
        ['How do I leave?', 'Next or End chat. The other person sees only that you left.'],
        ['What does a report do?', 'It goes to a review queue. Three reports by different people in 24 hours pause the person automatically for a day.'],
        ['Can the site read my chat?', 'Not one-to-one chats: they are end-to-end encrypted. Group chats are filtered on the server and are not end-to-end encrypted.'],
      ])],
      ['Good reasons to do it', P(
        'People come for different things. Some want practice in English before an interview. Some moved cities and miss small talk. Some have a worry they would rather say to a person who does not know their family. A stranger has no history with you, and that can make an ordinary conversation surprisingly easy.',
        'It is not a replacement for help. If you are in crisis, please contact a local helpline or a person you trust. A random chat partner is not trained for that, and may simply tap Next.')],
      ['A calm first five minutes', UL(
        '<strong>Minute one:</strong> greet, then ask about something small and current: food, weather, a match, a song.',
        '<strong>Minute two:</strong> offer something of your own. Questions alone feel like an interview.',
        '<strong>Minute three:</strong> notice the pace. Short answers and no questions back usually mean it is time for Next.',
        '<strong>Minute five:</strong> enjoying it? Both of you can tap Add friend. You stay behind your masks and can find each other again.')],
      ['When to leave at once', P(
        'Leave when somebody asks for a photo, money, a code from your phone, your exact location, or to “continue on another app”. Leave when they say they are under 18. Leave when you feel uneasy, even without being able to say why. You do not owe a stranger a reason, and a report takes a few seconds.')],
      ['Your side of the bargain', P(
        'Being anonymous does not make the other person less real. Do not push after a “no”. Do not copy someone’s private story into a group. If you would be embarrassed to have a sentence read back to you, leave it unsent.')],
    ],
    faq: [
      ['Is it safe to talk to strangers online?', 'It can be reasonably safe if you stay anonymous, share no contact details and leave when something feels wrong. No site removes all risk, and Stranger does not claim to.'],
      ['What is the difference between Next and Block?', 'Next ends this chat and looks for someone new. Block also makes sure this device is not matched with that person again.'],
      ['Can a stranger find out my real name or number?', 'Not from Stranger: they see an avatar, and your Mask ID only if you become friends. They can learn whatever you type, so type with care.'],
      ['Can I talk in a group instead of one-to-one?', 'Yes. There are public topic group chats, and they need no account either.'],
    ],
    related: ['how-to-talk-to-strangers-online-safely', 'text-chat-with-strangers', 'chat-rooms-without-registration', 'anonymous-chat-no-signup'],
  },
  {
    slug: 'anonymous-chat-no-signup', updated: UPDATED,
    title: 'Anonymous chat, no sign-up — what is and isn’t private',
    description: 'Anonymous chat with no sign-up: how a Mask ID replaces an account, exactly what our server knows, what other people see, and how to stay anonymous.',
    h1: 'Anonymous chat with no sign-up',
    intro: P(
      '<strong>Stranger lets you chat anonymously with no sign-up: no name, email, phone number or password.</strong> Your browser gets a random Mask ID such as SilentTiger#4821 and an avatar, and that is all other people can see. This page lists exactly what the server does and does not know, so you can judge for yourself.'),
    sections: [
      ['Who can see what', TABLE(['Information', 'A stranger', 'A friend you added', 'Our server'], [
        ['Your real name, email, number', 'No', 'No', 'No: we never ask'],
        ['Your avatar', 'Yes', 'Yes', 'Yes'],
        ['Your Mask ID', 'Not in a one-to-one chat; yes in a group chat', 'Yes', 'Yes'],
        ['One-to-one messages', 'The person you chat with', 'The person you chat with', 'Only scrambled text it cannot open'],
        ['Group messages', 'Everyone in the group', 'Everyone in the group', 'Yes, for 24 hours'],
        ['Your IP address', 'No', 'Only during a voice call you both allowed', 'Used while you connect; kept as a one-way code for bans'],
      ])],
      ['A Mask instead of an account', P(
        'The first visit creates a name and a four-digit number. You can rename the mask three times a day, pick one of the built-in avatars and add a bio of up to 60 characters. The number stays with you, so friends still recognise you after a rename.',
        'The mask lives in this browser. That is the price of having no account: if you clear the site’s data or switch phones, the mask and its friends are gone, and we have no way to restore them.')],
      ['What anonymity cannot do for you', P(
        'It hides who you are from the person you are chatting with. It does not hide your internet connection from your provider, it does not make you invisible to the law, and it cannot take back something you typed. If you tell a stranger your street and your college, the mask no longer matters.')],
      ['Seven habits that keep you anonymous', OL(
        'Pick a mask name that has nothing to do with your usual usernames.',
        'Say “a city in the north”, not the neighbourhood.',
        'Change small details in stories: the subject you study, a cousin’s name.',
        'Do not mention a live event you are standing at.',
        'Avoid repeating the same unusual fact in many chats.',
        'Use your own device, or delete your chats from Me when you finish on a shared one.',
        'If someone guesses who you are, do not confirm it. Tap Next.')],
      ['An anonymous link for people who do know you', P(
        'There is one more way to use the mask. In the Me tab you can switch on <strong>My anonymous link</strong> and put it in a story or status. Anyone 18 or older who opens it can ask to chat with you without showing who they are; you choose whether to accept. It is off until you turn it on, and you can switch it off at any time.',
        'Remember that it works in one direction: friends who see the link on your profile know that the mask is yours.')],
      ['A shared phone or a public computer', P(
        'Stranger remembers you by the browser, so the next person at the same computer would open your mask and your friend chats. On a borrowed device, use a private window: when you close it, the mask disappears with it.')],
    ['Why there are still rules', P(
        'Anonymous spaces go bad when nothing has consequences. So an anonymous device can still be paused or banned, abusive words are filtered, and automated accounts have to get past a human check. You stay unknown to other people, but not free to harass them.')],
    ],
    faq: [
      ['Is anonymous chat on Stranger completely anonymous?', 'You are anonymous to the people you chat with. Our server still sees a connection and a device ID, as any website must, and uses them for limits and bans.'],
      ['Can I use it without giving a phone number?', 'Yes. There is no field for one anywhere in the app.'],
      ['How do I delete everything?', 'Open Me, then “Delete my chats on this device”. Clearing the site data in your browser removes the mask as well.'],
      ['Do you sell chats or use them for AI training?', 'No. One-to-one chats cannot be read by us at all, and nothing is sold or used for training.'],
    ],
    related: ['talk-to-strangers-online', 'chat-rooms-without-registration', 'how-to-talk-to-strangers-online-safely', 'stranger-chat-without-login'],
  },
  {
    slug: 'chat-rooms-without-registration', updated: UPDATED,
    title: 'Chat rooms without registration — free group chats',
    description: 'Free chat rooms without registration: ten topic group chats you can open in one tap, what each is for, how they are moderated, and private groups of up to 20.',
    h1: 'Chat rooms without registration',
    intro: P(
      '<strong>Stranger has ten public group chats you can join without registering: tap a topic and you are in.</strong> You see the last 24 hours of messages, so you can follow the talk before you say anything. They are free, text only and for adults (18+).'),
    sections: [
      ['Pick a group', TABLE(['Group', 'Made for', 'Open'], [
        ['🌍 Everyone', 'Anything, any country', '<a href="./?start=rooms&amp;room=everyone">Join Everyone</a>'],
        ['🇧🇩 Bangladesh', 'Bangla and Banglish adda', '<a href="./?start=rooms&amp;room=bangladesh">Join Bangladesh</a>'],
        ['🏏 Cricket', 'Match talk and arguments about selection', '<a href="chat/cricket">About the Cricket group</a>'],
        ['📚 Study', 'Exams, motivation, study partners', '<a href="chat/study">About the Study group</a>'],
        ['🎬 Movies', 'Films, series, what to watch tonight', '<a href="chat/movies">About the Movies group</a>'],
        ['🎵 Music', 'Songs, bands, lyrics', '<a href="chat/music">About the Music group</a>'],
        ['🎮 Gaming', 'Mobile, PC and console', '<a href="chat/gaming">About the Gaming group</a>'],
        ['🌙 Late Night', 'People who cannot sleep', '<a href="chat/late-night">About the Late Night group</a>'],
        ['💻 Tech', 'Phones, code, careers in IT', '<a href="./?start=rooms&amp;room=tech">Join Tech</a>'],
        ['🎲 Random', 'Whatever does not fit elsewhere', '<a href="./?start=rooms&amp;room=random">Join Random</a>'],
      ])],
      ['Your first visit to a group', P(
        'You arrive as your mask name, so nobody has to register and nobody appears as “Guest4417”. Scroll up to see what people were discussing. To answer someone, use Reply: it quotes the line, which keeps a busy group readable.',
        'Tap a name or avatar to see that person’s mask card. From there you can send a friend request, block them, or report them. Leaving the tab does not remove you from anything; come back later and catch up.')],
      ['How the groups stay usable', UL(
        'Slow mode allows one message every three seconds for each person.',
        'Links, phone numbers, emails and social handles are refused by the server.',
        'Swearing, sexual words and hate are filtered in English, Bangla and Banglish.',
        'The third copy of the same message is refused, and flooding mutes you for 30 seconds.',
        'You arrive at the latest 100 messages and can scroll up for older ones. Everything older than a day is deleted.')],
      ['Group chats are not private', P(
        'A public group is closer to a tea stall than a phone call. Anyone who joins can read it, and it is <strong>not</strong> end-to-end encrypted, because the server has to filter what is posted. Say things there that you would say in front of people. For something personal, use a one-to-one chat, which is encrypted.')],
      ['Old chat sites, servers, apps: what is different here', P(
        'Classic web chat sites asked for a username that somebody else already had. Messaging apps ask for a phone number, and then every member of a group can see it. Here a group is just a page: no list of your contacts is read, no number appears, and nobody can message you privately from a group unless you accept a friend request.')],
    ['Make your own group', P(
        'Under Group Chat, tap Create a group chat, name it and choose an icon. It holds up to 20 people. You can invite friends inside the app or copy an invite link. The person who created it can remove members, reset the link or hand the group to someone else.',
        'A private group with no messages is deleted after 30 days, with a warning on day 25. These groups suit a class project, a fantasy league or cousins planning a wedding who do not all want to swap numbers.')],
      ['When a group is quiet', P(
        'Stranger is new and some groups will be empty at some hours. The list shows how many people are in each one right now. If it says zero, post anyway: your message stays there for the next person for 24 hours. Or start a random chat while you wait.')],
    ],
    faq: [
      ['Do I need to register to join a chat room?', 'No. Confirm you are 18 or older, accept the rules and tap a group. There is no form.'],
      ['How many people can be in one group?', 'Public groups are large; if one ever passes 1,500 people a second copy opens. Private groups hold up to 20.'],
      ['Can I suggest a new topic?', 'Yes. Email parafree.tool@gmail.com. Cricket and Late Night were added in December 2026.'],
      ['Can I read a group without posting?', 'Yes, reading is fine. Others see that someone is there, as they see you in the member list.'],
    ],
    related: ['chat/cricket', 'chat/study', 'chat/late-night', 'anonymous-chat-no-signup', 'free-chat-rooms'],
  },
  {
    slug: 'how-to-talk-to-strangers-online-safely', updated: UPDATED,
    title: 'How to talk to strangers online safely: a practical guide',
    description: 'A practical safety guide to talking to strangers online: what never to share, common scams word for word, how to leave, and what to do if it goes wrong.',
    h1: 'How to talk to strangers online safely',
    intro: P(
      '<strong>To talk to strangers online safely, stay anonymous, keep the chat on the site where it started, never send money, photos or codes, and leave the moment something feels wrong.</strong> The rest of this guide explains how to do that in practice. It applies to any chat site, not only ours.'),
    sections: [
      ['Never share these, even with someone nice', TABLE(['Do not share', 'Why it matters', 'Say this instead'], [
        ['Phone number or social profile', 'It links to your name, photos and family', '“I only chat here.”'],
        ['A code sent to your phone (OTP)', 'It lets them take over your account', 'Nothing. Leave the chat.'],
        ['Home, office, campus or usual café', 'It tells someone where to find you', '“I live in a noisy city.”'],
        ['Photos, above all intimate ones', 'They can be used for blackmail', '“I don’t send pictures.”'],
        ['Bank, card or mobile-wallet details', 'They exist to be stolen', 'Nothing. Report the chat.'],
        ['When you are home alone', 'It is useful only to the wrong person', 'Change the subject.'],
      ])],
      ['Five scripts scammers use', UL(
        '<strong>“This app is slow, message me on another one.”</strong> Moving you takes you away from filters and report buttons.',
        '<strong>“I sent a code to your phone by mistake.”</strong> The code is for your account, not theirs.',
        '<strong>“My mother is in hospital.”</strong> A sad story in the first hour, followed by an amount, is a sales technique.',
        '<strong>“I make good money with this, let me show you.”</strong> Investment groups that begin in a chat end with an empty wallet.',
        '<strong>“You first, then I will send mine.”</strong> This is how sextortion starts. The pictures you receive are often stolen.')],
      ['A thirty-second check before you trust a chat', OL(
        'Do they answer what you wrote, or what a script expects?',
        'Have they asked where you live before asking anything normal?',
        'Is the friendship moving much faster than you are?',
        'Would you be comfortable if a friend read this over your shoulder?')
        + P('Two uneasy answers are enough. End it. If you were wrong about a decent person, they lost one chat. If you were right, you avoided something worse.')],
      ['How to leave without a scene', P(
        'You do not need an excuse. “Have a good night” and Next is polite enough, and leaving without a word is fine if you feel threatened. Do not argue with someone who is trying to provoke you; a reaction is what they want. Block first, breathe second, report third.')],
      ['If you already shared too much', OL(
        '<strong>Stop replying</strong>, but do not delete the conversation yet.',
        '<strong>Take screenshots</strong> that show the messages, the name used and the time.',
        '<strong>Do not pay.</strong> Paying a blackmailer usually brings another demand.',
        '<strong>Secure your accounts:</strong> change passwords, sign out other devices and turn on two-step login.',
        '<strong>Tell a person you trust.</strong> Shame is what the other side is counting on.',
        '<strong>Report it</strong> on the site and to the police if there is a threat. In Bangladesh call 999; in India the cybercrime helpline is 1930; in Pakistan it is 1799. Elsewhere, use your local emergency number.')],
      ['Meeting someone from the internet', P(
        'Our advice is not to meet a stranger from a chat alone. If you decide to meet anyway, choose a busy public place in daytime, travel there and back by yourself, tell a friend where you are and when to expect a message, and keep your drink in sight. Someone who objects to those precautions has given you a good reason not to go.')],
      ['Under 18? Please do not use stranger chat', P(
        'Stranger is for adults only. If you are younger and an adult online has asked you for pictures or secrets, you are not in trouble. Tell a parent, teacher or another adult you trust, and keep the messages as evidence.')],
      ['What the site should do for you', P(
        'Safety should not rest only on you. On Stranger, contact details cannot be sent to strangers, images cannot be sent at all, strangers cannot call, and Report and Block are inside every chat. Those limits remove the easiest tricks. They do not replace your own judgement. Our own rules are on the <a href="safety">Safety</a> page.')],
    ],
    faq: [
      ['What is the most important rule when talking to strangers online?', 'Keep the chat where it started. Most scams need you to move to another app or to share a phone number.'],
      ['How do I know if a stranger is a bot?', 'Ask something that depends on your last message. Bots tend to ignore it, answer instantly at any length, or push a link.'],
      ['Should I use my real first name?', 'It is better not to. A nickname costs nothing, and a first name plus a city and a college can be enough to find you.'],
      ['Is it rude to leave a chat without explaining?', 'No. Leaving is a normal part of random chat, and your comfort comes first.'],
    ],
    related: ['talk-to-strangers-online', 'anonymous-chat-no-signup', 'text-chat-with-strangers', 'about'],
  },
  {
    slug: 'chat-with-strangers-india', updated: UPDATED,
    title: 'Chat with strangers in India — free text chat, no login',
    description: 'Chat with strangers from India on Stranger: free text chat, no login. How the worldwide queue works in IST, which languages to use, and the honest limits.',
    h1: 'Chat with strangers in India',
    intro: P(
      '<strong>You can use Stranger from anywhere in India: choose Worldwide, confirm you are 18+, and you are matched one-to-one by text with no login or OTP.</strong> Two things to know first: there is no India-only queue, and the menus are in English and Bangla, not Hindi. You can type in any language.'),
    sections: [
      ['Choose Worldwide, not the default', P(
        'If you open the site directly, the region is set to Only Bangladesh, because that is where Stranger started. Change it to Worldwide on the start screen; the same switch is above the interests box in the Chat tab. Everyone who picks Worldwide is in one queue, wherever they live.')],
      ['The busiest hours, in IST', P(
        'India is half an hour behind Bangladesh. When it is 10:00 pm in Dhaka it is 9:30 pm in Kolkata, Delhi and Chennai. South Asian evenings overlap almost completely, so 8:30 pm to 12:30 am IST is a sensible time to try. Early mornings are quiet.')],
      ['Finding someone who speaks your language', TABLE(['You want to chat in', 'Add this interest', 'What to expect'], [
        ['Hindi or Hinglish', 'hindi', 'Works when another person adds the same word'],
        ['Bangla', 'bangla', 'Stranger began in Bangladesh and the app itself is in Bangla'],
        ['Tamil, Telugu, Malayalam, Kannada', 'the language name', 'Fewer people, so patience helps'],
        ['English practice', 'english practice', 'Good with people from any country'],
      ]) + P('Matching compares the exact words, so spell the interest simply. After about eight seconds with no shared interest you are connected to anyone who is free.')],
      ['A shared language across the border', P(
        'For Bengali speakers in West Bengal, Tripura and Assam this is probably the most interesting part. You can talk with people in Dhaka, Sylhet or Chattogram in the same language and spend the first ten minutes on the differences. Ask whether they say <em>jol</em> or <em>pani</em>, what they call their aunt, and how they cook hilsa. Banglish typing is understood on both sides.')],
      ['Cricket, films and other easy starts', UL(
        'Ask who should open the batting, then disagree politely. The <a href="chat/cricket">Cricket group</a> exists for this.',
        'Swap one film from your state that outsiders never hear about.',
        'Compare exam seasons: board results, entrance tests, the relatives who ask about marks.',
        'Trade street food: phuchka, puchka, golgappa or pani puri?')
        + P('Leave politics and religion until you both clearly want that conversation. With a stranger, they turn sour quickly.')],
      ['Staying safe from India', P(
        'Never share an OTP, a UPI PIN or a QR code to “receive” money; you do not need a PIN to receive anything. If you have been cheated online, call the national cybercrime helpline <strong>1930</strong> quickly or file a complaint at cybercrime.gov.in. In an emergency, dial 112.',
        'Our word filters are tuned for English, Bangla and Banglish. Abuse in Hindi or other Indian languages may slip through, so use Report and Block. In group chats, reports from different people pause the person automatically.')],
      ['Shared flats, hostels and family phones', P(
        'Many people in India share a flat or a device. Text makes no sound, and a private browser window forgets the chat when you close it. If you keep friends on Stranger, use your own phone, because the mask and its chats stay in that browser.')],
    ['Data and phones', P(
        'Because it is text only, a chat uses very little of a daily data pack and works on a patchy train connection. You can add the site to your home screen from Chrome’s menu; there is nothing to download from an app store.')],
    ],
    faq: [
      ['Is there a chat with only people from India?', 'No. India shares the Worldwide queue. Adding a language as an interest is the closest thing to a filter.'],
      ['Is Stranger available in Hindi?', 'Not yet. The interface is in English and Bangla, but you can write messages in Hindi or any other language.'],
      ['Do I need an Indian mobile number or an OTP?', 'No. Stranger never asks for a number and never sends codes. If someone asks for an OTP, it is a scam.'],
      ['Is it free in India?', 'Yes. There is no paid plan and no coins to buy.'],
    ],
    related: ['text-chat-with-strangers', 'chat/cricket', 'chat-with-strangers-pakistan', 'how-to-talk-to-strangers-online-safely'],
  },
  {
    slug: 'chat-with-strangers-pakistan', updated: UPDATED,
    title: 'Chat with strangers in Pakistan — free, anonymous text',
    description: 'Free anonymous text chat you can use from Pakistan: no login, no number, one-to-one encrypted. PKT evening times, Urdu and Roman Urdu tips, and safety.',
    h1: 'Chat with strangers in Pakistan',
    intro: P(
      '<strong>From Pakistan, open Stranger, switch the region to Worldwide and tap Start chatting: you get a one-to-one text chat with a random adult, without a login or a phone number.</strong> The app’s menus are in English and Bangla only, but you can write in Urdu, Roman Urdu, Punjabi, Pashto or Sindhi.'),
    sections: [
      ['What to set before the first chat', OL(
        'Tick the 18+ box and read the five rules. They take half a minute.',
        'Tap <strong>Worldwide</strong>. A direct visit starts on Only Bangladesh, and that queue is meant for people looking for Bangladesh.',
        'Tap English if the page opened in Bangla. The button is at the top.',
        'Add an interest or two, for example <em>urdu</em>, <em>cricket</em> or <em>coke studio</em>.')],
      ['Evenings in Pakistan time', P(
        'Pakistan is one hour behind Bangladesh and half an hour behind India. Stranger’s South Asian evening falls at around 7 pm to 11 pm PKT. In Ramadan, or in the hot months, people everywhere in the region stay up later, and the <a href="chat/late-night">Late Night group</a> is a natural place to look after midnight.')],
      ['Urdu script or Roman Urdu?', P(
        'Both display correctly. Roman Urdu is the safer first message, because you do not know who will read it: “Assalam o alaikum, kahan se?” makes sense to many people in India and even to some in Bangladesh. If the other person answers in English, simply switch. If they reply in Bangla, they probably expected a neighbour from Dhaka, so tell them where you are.',
        'A small warning about filters: they know English, Bangla and Banglish swear words. A harmless Roman Urdu word might very occasionally look like something else to them. Rephrase it and carry on.')],
      ['Topics that open doors', TABLE(['Topic', 'A question to try'], [
        ['Cricket', 'Which bowler from the nineties would you bring back?'],
        ['Food', 'Karachi or Lahore biryani, and why is the other side wrong?'],
        ['Music', 'Which qawwali would you play for someone who has never heard one?'],
        ['Dramas', 'Which serial should a foreigner watch first?'],
        ['Travel', 'If I had three days in the northern areas, where would you send me?'],
      ]) + P('People from Bangladesh, India and further away will often know a little about these and be curious about the rest. History and politics between our countries can hurt; let the other person decide whether to go there.')],
      ['Privacy for people who need it', P(
        'Some visitors would rather their family did not read their chats, and that is a fair wish. Random chats vanish from the list when they end. Friend chats stay on your device until you delete them under Me. Notifications for friends show a mask name, never the message. On a shared phone, delete your chats before you hand it over.')],
      ['If someone threatens or blackmails you', P(
        'Do not pay and do not delete the messages. Take screenshots, block the person, and tell somebody you trust. In Pakistan the National Cyber Crime Investigation Agency takes reports on its helpline <strong>1799</strong>. For immediate danger call the police on 15.',
        'Within Stranger, use Report too. You decide whether recent messages are included, because one-to-one chats are encrypted and we cannot open them ourselves.')],
      ['What we do not have', P(
        'There is no Pakistan-only queue, no Urdu interface and no Pakistan group at the moment. We would rather write that here than let you search for a button. If you would use one of them, tell us at parafree.tool@gmail.com.')],
    ],
    faq: [
      ['Can I use Stranger in Pakistan without a VPN?', 'It is an ordinary website that needs no special access. If a network blocks it, that is a decision by that network, not by us.'],
      ['Will I only meet people from Pakistan?', 'No. The Worldwide queue mixes all countries. Use “urdu” as an interest to look for Urdu speakers first.'],
      ['Can someone see my number or location?', 'No. Strangers see an avatar. Do not tell them your city together with your workplace or university.'],
      ['Can I voice chat?', 'Only with a friend you have added, and only after both of you switch calls on.'],
    ],
    related: ['chat-with-strangers-india', 'chat/cricket', 'chat/music', 'talk-to-strangers-online'],
  },
  {
    slug: 'chat-with-bangladeshi-abroad', updated: UPDATED,
    title: 'Chat with Bangladeshis abroad — UAE, Saudi, Malaysia, UK, USA',
    description: 'প্রবাসে বসে বাংলায় আড্ডা। Free Bangla chat for Bangladeshis abroad: time-zone table for UAE, Saudi Arabia, Malaysia, UK and USA, and which setting to use.',
    h1: 'Chat with Bangladeshis abroad, and with home',
    intro: P(
      '<strong>If you live outside Bangladesh and miss talking in Bangla, set Stranger to “Only Bangladesh”: it works from any country, and matches you by text with others who chose the same.</strong> Pick Worldwide when you want anyone at all. It is free, needs no phone number and uses little data.',
      '<span lang="bn">প্রবাসে সারাদিন অন্য ভাষায় কথা বলে রাতে একটু বাংলায় আড্ডা দিতে ইচ্ছে করে? নাম-নম্বর ছাড়াই দেশের কারও সাথে, বা আপনার মতোই প্রবাসী কারও সাথে লিখে কথা বলুন।</span>'),
    sections: [
      ['“Only Bangladesh” from Dubai? Yes', P(
        'The setting is a choice, not a location check. We do not look up where you are to decide which queue you may join. A nurse in Leeds, a student in Penang and a shopkeeper in Bogura can all pick it. That also means we cannot promise that a person is in Bangladesh. Ask them.')],
      ['When is it evening at home?', TABLE(['You live in', 'Behind or ahead of Dhaka', '10 pm in Dhaka is'], [
        ['UAE (Dubai, Abu Dhabi, Sharjah)', '2 hours behind', '8 pm'],
        ['Saudi Arabia (Riyadh, Jeddah, Dammam)', '3 hours behind', '7 pm'],
        ['Malaysia (Kuala Lumpur, Johor, Penang)', '2 hours ahead', 'midnight'],
        ['United Kingdom', '6 hours behind in winter, 5 in summer', '4 pm in winter, 5 pm in summer'],
        ['USA, east coast (New York, New Jersey)', '11 hours behind in winter, 10 in summer', '11 am in winter, noon in summer'],
        ['USA, west coast (Los Angeles)', '14 hours behind in winter, 13 in summer', '8 am in winter, 9 am in summer'],
      ]) + P('From the Gulf, your evening and theirs line up well. From Britain, try the late afternoon. From America, the lunch break or the weekend morning is when people at home have finished dinner.')],
      ['Different lives, different chats', UL(
        '<strong>Gulf:</strong> long shifts, shared accommodation and Friday as the day off. Text is quiet enough for a bunk bed and works on a small data pack.',
        '<strong>Malaysia:</strong> your evening ends as Dhaka’s gets going. A message in the Bangladesh group is still there the next morning.',
        '<strong>UK:</strong> many people grew up with Sylheti at home and English everywhere else. Say so early; Sylheti speakers are pleased to hear it, and others will be patient.',
        '<strong>USA:</strong> second-generation Bangla is welcome, mistakes included. Type in Banglish if the keyboard slows you down.')],
      ['Bangla, Banglish or English', P(
        'All three are fine and you can mix them in one sentence. The menus switch between Bangla and English with one tap. On a phone without a Bangla keyboard, “kemon achen, kothay thaken?” is perfectly normal here. If you want to practise with your children in mind, add <em>bangla practice</em> as an interest and say that you are learning.')],
      ['Good first questions from far away', UL(
        '“Ekhon desh e ki weather? Brishti namse?”',
        '“What does a plate of kacchi cost where you are now?”',
        '“Which song makes you think of home at once?”',
        '“If you could be on any road in Bangladesh for ten minutes, which one?”')],
      ['Be careful with visa, job and remittance offers', P(
        'People abroad are a favourite target. Treat every offer of a visa, a job transfer, a better exchange rate or a “cheap ticket” from a stranger as false. Do not send your passport page, residence permit, Iqama or Emirates ID to anyone you met in a chat. Real employers and money services do not recruit in anonymous chats. Stranger blocks numbers and links in chats with strangers partly for this reason.',
        'If a conversation about loneliness becomes heavy, talk to someone close as well. An anonymous chat can lighten an evening, but it cannot look after you.')],
      ['Keep in touch without an account', P(
        'When a chat goes well, both tap Add friend. You will see each other’s mask name, and the chat is kept on your two devices rather than on our server. Friends can also call by voice over the internet if both allow it. Friends belong to this phone, so if you change phones, you will need to find each other again by Mask ID.')],
    ],
    faq: [
      ['Can I use the Only Bangladesh option from another country?', 'Yes. It is your choice of queue and is not tied to your location.'],
      ['Is there a separate group for expats?', 'Not a public one. You can create a private group for up to 20 people, for example for Bangladeshis in one city, and invite them with a link.'],
      ['Is it blocked in the Gulf countries?', 'Stranger sends text through an ordinary website. Voice calls between friends use internet calling, which some networks in the region restrict, so calls may not connect there.'],
      ['How much data does it use?', 'Very little: messages are plain text and there are no photos or videos to load.'],
    ],
    related: ['bangladeshi-chat-site', 'chat/late-night', 'chat/music', 'how-to-talk-to-strangers-online-safely'],
  },
];
