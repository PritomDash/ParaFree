// Stranger — one page per interest that has a REAL public group chat (stranger-core/protocol.js TOPIC_ROOMS). Each page's
// button opens that group directly (?start=rooms&room=<id>). Honest: the groups are new, nothing about activity is claimed.
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const OL = (...a) => '<ol>' + a.map((x) => `<li>${x}</li>`).join('') + '</ol>';
const BN = (...a) => a.map((x) => `<p lang="bn">${x}</p>`).join('\n');
const TABLE = (head, rows) => `<div class="tbl-wrap"><table class="cmp"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const UPDATED = '2026-12-26';
const topic = (id, name) => ({ updated: UPDATED, group: id, groupName: name });

module.exports = [
  {
    slug: 'chat/cricket', ...topic('cricket', 'Cricket'),
    title: 'Cricket chat group — talk about the match live, free',
    description: 'A free cricket group chat with no sign-up: ball-by-ball talk, selection arguments and old matches, in Bangla or English. Open it in one tap. Adults 18+.',
    h1: 'Cricket chat group',
    intro: P(
      '<strong>The Cricket group on Stranger is a free public group chat about cricket. Tap “Join this group”, confirm you are 18+, and you can read the last 24 hours and start typing.</strong> No sign-up, no phone number. We do not show scores or streams; bring your own, and bring opinions.'),
    sections: [
      ['Made for watching together', P(
        'Cricket is slow enough to talk through. A group chat fits the gap between two balls: a groan at a dropped catch, a theory about the field, a prayer in the last over. Keep the match on one screen and the group on your phone. If your stream runs behind, say so, and people may be kind enough to hold back on the wicket you have not seen yet.')],
      ['How to post on match day', TABLE(['Moment', 'A message people can answer'], [
        ['Before the toss', '“Bat or bowl first on this pitch, and why?”'],
        ['Powerplay', '“Is this a good start or just a fast one?”'],
        ['A review', '“Umpire’s call: fair rule or not?”'],
        ['Rain', '“Name the longest rain delay you ever sat through.”'],
        ['Last over', 'One line at a time. Slow mode gives you three seconds between messages.'],
        ['After the match', '“Who was the real player of the match?”'],
      ])],
      ['On days without a match', UL(
        'Pick an all-time eleven from one district, one decade or one family of left-handers.',
        'Argue about formats: does a five-day draw still have a place?',
        'Ask bowlers how they grip the slower ball, or batters what they hear before they swing.',
        'Swap stories of street cricket: tape-tennis rules, the neighbour’s window, one-tip-one-hand.',
        'Share how you first followed the game: a radio, a shop television or a cousin who would not stop explaining.')],
      ['বাংলায়', BN(
        'খেলা দেখতে দেখতে একা চিৎকার করার চেয়ে কয়েকজন মিলে করা ভালো। একাদশে কে থাকা উচিত ছিল, রিভিউটা নেওয়া ঠিক হলো কি না, শেষ ওভারে কাকে বল দিতেন — বাংলা বা বাংলিশে লিখে ফেলুন। পাড়ার টেপ-টেনিসের গল্পও চলবে।',
        'শুধু একটা অনুরোধ: খেলোয়াড় বা অন্য দলের সমর্থককে গালি নয়। হারলে মন খারাপ হয়, কিন্তু আড্ডাটা যেন থাকে।')],
      ['House rules for rivals', P(
        'Teasing a rival team is part of the sport. Insulting a country, a religion or a player’s family is not, and it gets reported. The filter knows a lot of swear words in English, Bangla and Banglish and will simply not post them, so a rant may need a second draft.',
        'Betting talk is not welcome. Anyone offering tips, “fixed” results or a betting account is running a scam. Report the message and move on. Links are refused anyway, so streams cannot be posted.')],
      ['New to cricket? Ask', P(
        'You do not need to know what a doosra is. Women’s cricket, club cricket and gully cricket belong here just as much as the big tournaments, and so do questions from people who have only seen one match. Someone in the group will be delighted to explain leg before wicket for the hundredth time. Start with one question, such as why the bowlers change ends, or why a match can last five days. People who love a game usually love a beginner too.')],
    ['Take a good argument one-to-one', P(
        'If one person keeps making sense, tap their name and send a friend request. If they accept, you can keep talking in a private chat, which is end-to-end encrypted, unlike the group. You can also add <em>cricket</em> as an interest and press Find a stranger: people who typed the same word are matched first.')],
    ],
    faq: [
      ['Does the Cricket group show live scores?', 'No. It is a chat, not a score service. People usually have the match open next to it.'],
      ['Is it only about Bangladesh cricket?', 'No. Any team, league or format is fine, and visitors come from different countries.'],
      ['Can I make a private group for my fantasy league?', 'Yes. Create a private group for up to 20 people, choose the 🏏 icon and share the invite link.'],
      ['What if nobody is there?', 'The group is new and quiet at times. Your message stays for 24 hours, and match evenings are the time to try.'],
    ],
    related: ['chat-rooms-without-registration', 'chat/gaming', 'chat-with-strangers-india', 'chat-with-strangers-pakistan'],
  },
  {
    slug: 'chat/movies', ...topic('movies', 'Movies'),
    title: 'Movie chat group — discuss films and series, no sign-up',
    description: 'Talk about films and series in a free movie group chat. No sign-up, spoiler manners, ideas for what to watch tonight, and Bangla cinema welcome. 18+ only.',
    h1: 'Movies chat group',
    intro: P(
      '<strong>The Movies group is a free group chat about films, series and dramas. Open it with one tap, read what was said in the last day and add your own view, with no account.</strong> It is a good place to ask “what should I watch tonight?” when the menu has beaten you again.'),
    sections: [
      ['Ask for a recommendation people can use', P(
        '“Suggest a good movie” gets silence, because it could mean anything. Give three clues: your mood, the time you have, and one film you loved. “Tired, ninety minutes, liked <em>Aynabaji</em>” is easy to answer. Later, come back and say whether it worked. That second message is what turns strangers into regulars.')],
      ['Spoilers: a simple code', TABLE(['Age of the film or episode', 'What we ask'], [
        ['Out this week', 'No plot at all. Say “seen it, loved it” and offer to talk one-to-one.'],
        ['Out this year', 'Write “spoiler for” and the title first, then leave a line before the detail.'],
        ['Older', 'Fair game, but check if somebody has just said they are about to watch it.'],
        ['The ending of anything', 'Always warn. Someone, somewhere, has avoided it for years.'],
      ])],
      ['Bangla cinema has a seat here', P(
        'Dhaka and Kolkata films, television dramas, web series and the old black-and-white classics all belong in this group. People abroad often ask which recent Bangladeshi titles are worth finding, and people in Bangladesh ask what is showing elsewhere. Subtitles, dubbing, and whether the book was better are permanent topics.'),],
      ['বাংলায় আড্ডা', BN(
        'ছোটবেলায় শুক্রবার বিকেলে টিভির সামনে সবাই মিলে যে সিনেমা দেখতেন, সেটার নাম মনে আছে? সেখান থেকেই শুরু করতে পারেন। নতুন ওয়েব সিরিজ, পুরোনো নাটক, হল-এ বসে দেখার অভিজ্ঞতা, কোন সংলাপ এখনো মুখস্থ — সব চলবে।',
        'শেষটা বলে দেওয়ার আগে “স্পয়লার” লিখে দিন। কেউ হয়তো আজ রাতেই দেখতে বসবেন।')],
      ['Small games for a slow evening', UL(
        'Describe a plot badly and let others guess the title.',
        'Name an actor; the next person names a film; the next names another actor from it.',
        'Choose a song that would ruin a serious scene.',
        'Defend a film that everybody else dislikes, in three sentences.',
        'Pick the one prop you would steal from a set.')],
      ['How to disagree about a film', P(
        '“Overrated” ends a conversation. “The second half forgot the brother” starts one. Point to a scene, a line or a performance, and say what you wanted instead. If ten people disagree with you, enjoy it: you have found ten people who watched closely.')],
    ['Watching from abroad', P(
        'If you live outside Bangladesh, ask what people at home are watching this week. The answers are usually more honest than a ratings page, and you will hear about small films that never get a subtitle. Tell them in return what a cinema ticket costs in your city; that one always gets a reaction.')],
    ['What you cannot do here', P(
        'You cannot post links, so please do not ask for download sites or pirated streams. Posters and screenshots cannot be sent because the chat is text only. Sexual talk about actors is filtered and can be reported. Everything else, including strong opinions about remakes, is fine as long as you argue with the film and not with the person.')],
      ['Find one person with your taste', P(
        'Groups are good for lists. For a long talk about one director, try a random chat with <em>movies</em> or the director’s name as an interest. You can add up to five, and the chat tells you which one you share.')],
    ],
    faq: [
      ['Can I share trailers or streaming links?', 'No. Links are blocked in public groups. Write the title and people can look it up.'],
      ['Are series and dramas allowed, or only films?', 'All of them: films, web series, television dramas, anime and documentaries.'],
      ['Is there a watch party feature?', 'No video is played inside Stranger. You can agree on a start time and chat in the group while each of you watches your own copy.'],
      ['How long do messages stay?', '24 hours. You arrive at the latest messages and can scroll up through the rest of that day.'],
    ],
    related: ['chat/music', 'chat/late-night', 'chat-rooms-without-registration', 'text-chat-with-strangers'],
  },
  {
    slug: 'chat/music', ...topic('music', 'Music'),
    title: 'Music chat group — share songs, bands and lyrics free',
    description: 'A free music group chat for songs, bands, lyrics and instruments. No sign-up, Bangla or English, one tap to join. Swap a song a day with strangers. 18+.',
    h1: 'Music chat group',
    intro: P(
      '<strong>Stranger’s Music group is a free public chat for people who want to talk about songs: what you are playing now, a band nobody around you knows, a lyric you cannot shake off.</strong> Join in one tap without signing up. It is text only, so you name the song and others go and listen.'),
    sections: [
      ['One song a day', P(
        'The simplest way to use this group is a small habit. Once a day, post one title with one honest reason. “Because the bass comes in late.” “Because my father hums it while shaving.” The reason is what people reply to. Then try somebody else’s pick before you post again. Within a week you will have a playlist no algorithm would have made.')],
      ['How to describe music without a link', TABLE(['Instead of', 'Try'], [
        ['“This is fire”', '“Listen from the second minute, when the drums stop”'],
        ['“Sad song”', '“For a bus ride home after an argument”'],
        ['“Old is gold”', '“Recorded in one take, and you can hear the chair”'],
        ['“Any good bands?”', '“I like slow guitars and Bangla lyrics. Who should I try?”'],
        ['“What is this song called?”', 'Type the line you remember, the language and roughly the year'],
      ]) + P('Please do not paste whole lyrics. A line or two is enough to make the point, and it is easier to read.')],
      ['From Lalon to loud guitars', P(
        'Bangladesh gives a music chat plenty of material: Baul songs, Rabindra and Nazrul Sangeet, the band era of the eighties and nineties, film songs, rap in regional accents and bedroom producers uploading their first track. Visitors from elsewhere bring qawwali, K-pop, metal, Afrobeats and playlists for studying. Ask a stranger what is played at weddings where they live. It rarely fails.')],
      ['বাংলায়', BN(
        'ব্যান্ডের ক্যাসেট কিনতে টাকা জমিয়েছেন কখনো? প্রথম কনসার্টের কথা মনে আছে? নাকি এখন হেডফোনে একা শোনেন? কোন গানটা শুনলে নির্দিষ্ট একটা মানুষের কথা মনে পড়ে — নাম বলতে হবে না, গানটার নাম বললেই হবে।',
        'যাঁরা গান করেন বা গিটার শিখছেন, তাঁরাও আসুন। কোন কর্ডে আটকে আছেন লিখুন, কেউ না কেউ ওই জায়গাটা পার হয়ে এসেছেন।')],
      ['If you make music', UL(
        'Ask about practice, tuning, cheap microphones or stage fright. Beginners’ questions are welcome.',
        'Describe your track and what you are unsure of. Good feedback starts with a specific question.',
        'You cannot post a link or a file. To work with someone, become friends first and take your time before you share an identity.',
        'Never pay a stranger for “promotion”, streams or followers.')],
      ['Find a song from half a memory', P(
        'Everyone carries a tune they cannot name. Write down what you have: where you heard it, a man’s or a woman’s voice, fast or slow, the one word you are sure of. Somebody who grew up with the same radio programme may know it at once. If nobody does, post it again the next evening, when other people are around.')],
    ['Manners in a taste war', P(
        'Nobody has ever been insulted into liking a genre. If a song is not for you, ask what they hear in it. Leave comments about a singer’s body or faith out of it; the filter catches some of that, and reports catch the rest.')],
      ['Quiet group? Try this', P(
        'Post your song anyway. It remains visible for 24 hours, so someone on a night shift may answer while you sleep. Meanwhile, start a random chat with <em>music</em>, <em>guitar</em> or a band name as an interest.')],
    ],
    faq: [
      ['Can I send an audio clip or a voice note?', 'No. Public groups and chats with strangers are text only. Friends can make a voice call if both allow it.'],
      ['Can I promote my own channel?', 'No advertising, and links are blocked. You can talk about what you make and ask for advice.'],
      ['Which language should I write in?', 'Bangla, English or Banglish are all common. Song titles are fine in any script.'],
      ['Is the group moderated?', 'Yes, by automatic filters, slow mode and member reports. It is not end-to-end encrypted, unlike one-to-one chats.'],
    ],
    related: ['chat/movies', 'chat/late-night', 'chat-with-bangladeshi-abroad', 'chat-rooms-without-registration'],
  },
  {
    slug: 'chat/study', ...topic('study', 'Study'),
    title: 'Study chat group — find a study partner, no sign-up',
    description: 'A free study group chat for adult students: find a study partner, run focus sessions, ask for explanations and beat exam nerves. No sign-up, no number needed.',
    h1: 'Study chat group',
    intro: P(
      '<strong>The Study group is a free group chat where adult students keep each other going: focus sessions, quick explanations and company before an exam.</strong> You join in one tap with a mask name, so no classmate has to know which chapter you have not opened. It is for people aged 18 and over, so university, professional and job exams rather than school.'),
    sections: [
      ['Run a focus session with strangers', OL(
        'Post your plan with a finish time: “Accounting, two chapters, until 9:30.”',
        'Mute the group from the ⋮ menu and put the phone face down. Yes, really.',
        'Work for 25 or 50 minutes.',
        'Come back and report honestly: done, half done, or stared at the wall.',
        'Take five minutes to chat, then announce the next round.')
        + P('It works because you told somebody. It does not matter that you will never meet them.')],
      ['Ask so that you get an answer', TABLE(['Hard to answer', 'Easy to answer'], [
        ['“Can anyone help with statistics?”', '“Why do we divide by n − 1 in a sample variance?”'],
        ['“Explain this chapter”', '“I understand supply. I don’t see why this curve shifts instead of moving along.”'],
        ['“Is this right?”', '“I got 42 with this method: … Where could it go wrong?”'],
        ['“How do I pass IELTS?”', '“My speaking is stuck because I pause too long. What helped you?”'],
      ]) + P('Long formulas are awkward in text. Write them in words or break them into steps. Photos of a page cannot be sent.')],
      ['Which exams come up', P(
        'Anyone’s: admission tests, semester finals, BCS and bank recruitment, IELTS, professional accounting papers, nursing licences, a first coding interview. The person preparing for something quite different is often the more useful partner, because you have to explain your topic in plain words, and that is when you notice what you do not yet understand.')],
      ['বাংলায়', BN(
        'পরীক্ষার আগের রাতে সবাই একটু একা হয়ে যায়। এখানে লিখুন কী পড়ছেন, কতক্ষণ পড়বেন — শেষে এসে জানান কতটা হলো। কেউ বকবে না, তুলনাও করবে না।',
        'গ্রুপে প্রশ্ন ফাঁস, নকল বা টাকার বিনিময়ে অ্যাসাইনমেন্ট — এসব নয়। কেউ এমন কিছু দিতে চাইলে রিপোর্ট করুন; বেশিরভাগই প্রতারণা।')],
      ['Keep it honest', P(
        'Ask for explanations, not for someone to sit your test. Offers of leaked questions, paid assignments or certificates are scams, and in many places a crime. If a “tutor” wants an advance payment through a mobile wallet, leave and report.')],
      ['From the group to a study partner', P(
        'When you find someone with the same goal, tap their name and send a friend request. Agree on a small promise, such as one message each evening. For three or more people, create a private group with the 📚 icon. It holds up to 20 members and stays as long as you use it.',
        'ParaFree, which makes Stranger, also has free <a href="https://parafree.app/?from=stranger">writing and study tools</a> such as flashcards and a summarizer, if you need them.')],
      ['Two rules for a useful evening', P(
        'First, one subject at a time: people can only help with what they can see. Second, give before you take. Answer one question, however small, before you post your own. The group becomes what its visitors do in it, and a thank-you costs nothing.')],
    ['Take care of the person studying', P(
        'Sleep does more for memory than a fourth coffee. If exam pressure stops you from eating or sleeping for days, speak to someone near you or a counsellor at your institution. A chat group is company, not treatment.')],
    ],
    faq: [
      ['Is the Study group for school students?', 'No. Stranger is for adults, so you must be 18 or older. School pupils under 18 should not join.'],
      ['Can I share notes or PDFs?', 'Files and links cannot be sent. You can name a book or chapter and discuss it.'],
      ['Can I mute the group while I study?', 'Yes. Open the ⋮ menu in the group and choose Mute notifications.'],
      ['Can my university see that I use it?', 'Other people see only your mask name and avatar. A campus network may see that you visited the site, as with any website, but not your messages.'],
    ],
    related: ['chat-rooms-without-registration', 'chat/late-night', 'chat/gaming', 'anonymous-chat-no-signup'],
  },
  {
    slug: 'chat/gaming', ...topic('gaming', 'Gaming'),
    title: 'Gaming chat group — find players and talk games, free',
    description: 'A free gaming group chat for mobile, PC and console players: find people for a session, compare settings, vent after a loss. No sign-up, text only, 18+.',
    h1: 'Gaming chat group',
    intro: P(
      '<strong>The Gaming group is a free chat for people who play on phone, PC or console. Join in one tap with no account to find company for tonight’s session, ask about a level, or complain about your teammates.</strong> It is text only and for adults, which keeps it calmer than most in-game voice chat.'),
    sections: [
      ['Looking for players? Post these five things', TABLE(['Detail', 'Example'], [
        ['Game and mode', '“Battle royale, squads”'],
        ['Platform', '“Android, mid-range phone”'],
        ['Server or region', '“Asia, usually 60–80 ms”'],
        ['Level and mood', '“Average, playing for fun”'],
        ['When', '“9 to 11 pm Dhaka time”'],
      ]) + P('One line with all five beats ten lines of “anyone here?”. Time zones matter: write the city, since 9 pm in Dhaka is 11 pm in Kuala Lumpur.')],
      ['About player IDs and friend codes', P(
        'This part surprises people. The filter refuses anything that looks like a phone number, and a long numeric player ID looks exactly like one. Social and voice-app names are refused as well. The way around it is the way we intended: agree in the group, tap the person’s name, send a friend request, and swap the ID in your friend chat. It takes a minute longer and keeps number collectors out of the group.')],
      ['Things worth talking about', UL(
        'Settings that made an old phone playable, and which ones made it hot.',
        'Single-player stories you finished and could not stop thinking about.',
        'Whether you play with sound on, and what you listen to if you do not.',
        'Cyber-café memories: the smell, the lag, the friend who always took the good chair.',
        'Games you can play with a partner or parent who does not play games.',
        'What a fair price for a cosmetic item would be. Expect no agreement.')],
      ['বাংলায়', BN(
        'র‍্যাংক পড়ে গেছে? টিমমেট মাঝপথে চলে গেছে? লোডশেডিংয়ে শেষ সার্কেলে নেট চলে গেছে? এখানে লিখে হালকা হয়ে যান। নতুন ফোনে কোন গেম কেমন চলে, কম দামে কোন হেডফোন ভালো — এসবও জিজ্ঞেস করুন।',
        'আইডি বা ইউসি/ডায়মন্ড কেনাবেচা এখানে নয়। “আগে টাকা পাঠান” শুনলেই বুঝবেন প্রতারণা।')],
      ['Account traders and “free currency”', P(
        'Nobody gives away in-game currency in a chat. Messages about cheap accounts, top-ups, boosting or generators are attempts to get your login or your money. Never share a login code, and never let a stranger “check” your account. Report the message so that others do not fall for it.')],
      ['Losing well', P(
        'Slurs and threats that pass for normal in some lobbies are not normal here. The filter stops many of them, and three reports from different people pause a player’s access for a day. Bad play is fair to discuss. The bad player is a person having a bad night, and tomorrow it may be you.')],
      ['Asking for a recommendation', P(
        'Say what your phone or computer can handle, how long a session you like and whether you mind paying. “Short, offline, not a card game, two gigabytes at most” will get you three good answers. “Any good game?” will get you the one that everybody already has. Afterwards, report back on what you tried, how it ran and whether you would play it again tomorrow.')],
    ['A squad of your own', P(
        'Once you have four or five regulars, create a private group with the 🎮 icon. Messages there are not shown to the public, though they are not end-to-end encrypted either. If two of you want to talk while you play, friends can switch on voice calls. Calls are for two people, so a full squad will still need the game’s own voice chat.')],
    ],
    faq: [
      ['Why can’t I post my player ID in the group?', 'Long numbers are blocked because they look like phone numbers. Add the person as a friend first and share it in your private chat.'],
      ['Which games is the group for?', 'All of them: mobile, PC, console, board and retro games.'],
      ['Can I stream or share clips?', 'No. Links, images and video cannot be sent. Describe the moment instead.'],
      ['Is there group voice chat?', 'No. Voice calls exist only between two friends who both allowed them.'],
    ],
    related: ['chat/cricket', 'chat/study', 'chat-rooms-without-registration', 'make-friends-online'],
  },
  {
    slug: 'chat/late-night', ...topic('latenight', 'Late Night'),
    title: 'Late night chat group — for people who can’t sleep',
    description: 'Awake at 2 am? Join a free late night group chat: no sign-up, quiet text, Bangla or English. Night-shift workers, travellers and overthinkers welcome. 18+.',
    h1: 'Late Night chat group',
    intro: P(
      '<strong>If you are awake when everyone around you is asleep, the Late Night group is a free, quiet text chat for exactly that. Tap “Join this group” and see who else is up.</strong> No sign-up and no sound needed. It is for adults, and late night here means tired and talkative, not sexual.'),
    sections: [
      ['Who is awake at this hour', UL(
        'Nurses, guards, drivers, call-centre staff and anyone on a night shift.',
        'New parents holding a baby with one arm and a phone with the other hand.',
        'Students who promised themselves an early night.',
        'People abroad, for whom it is not late at all.',
        'Those who simply lie there and replay a sentence from 2014.')],
      ['It is always night somewhere', TABLE(['When it is 1 am in Dhaka', 'It is'], [
        ['Karachi', 'midnight'],
        ['Dubai', '11 pm'],
        ['Riyadh', '10 pm'],
        ['Kuala Lumpur', '3 am'],
        ['London', '7 pm in winter, 8 pm in summer'],
        ['New York', '2 pm in winter, 3 pm in summer'],
      ]) + P('So the group has no opening hours. It keeps the last 24 hours of messages, and a thought you leave at 3 am can have an answer by breakfast.')],
      ['Gentle topics for tired minds', UL(
        'What can you hear right now, if you stop and listen?',
        'The meal you would like someone to cook for you.',
        'A place that felt peaceful, and what made it so.',
        'Something small that went well today.',
        'The book or programme that reliably sends you to sleep.')
        + P('Heavy topics are allowed, but ask first: “Can I say something a bit sad?” It gives people the choice, and you will get kinder replies.')],
      ['বাংলায়', BN(
        'ঘুম আসছে না? বাইরে কুকুর ডাকছে, ফ্যান ঘুরছে, আর মাথার ভেতর হাজারটা কথা? এখানে এসে একটা লাইন লিখুন। কেউ হয়তো নাইট ডিউটিতে, কেউ সেহরির অপেক্ষায়, কেউ দূরদেশে সন্ধ্যার চা হাতে।',
        'রাতের আড্ডা মানে অশালীন কিছু নয়। শান্ত গল্প, পুরোনো গান, কালকের চিন্তা — এই পর্যন্তই। কেউ সীমা পেরোলে রিপোর্ট করুন।')],
      ['Your judgement is asleep too', P(
        'At 3 am people overshare. They also send money, photos and phone numbers they would never send at noon. Use one rule: nothing that you cannot take back is decided before morning. The group blocks numbers and links, and images do not exist here, but one-to-one chats still need your own common sense.',
        'If you would like to talk to one person rather than a group, a random chat is a tap away. Tap Next if the tone is wrong for the hour.')],
      ['Company without conversation', P(
        'You do not have to talk. Some people open the group, read a few lines about somebody else’s night, and feel less alone. If you do write, one plain sentence is enough. Nobody expects wit at this hour, and nobody minds if you fall asleep in the middle of a conversation. It happens here, and it is the nicest outcome.')],
    ['Then let the screen go', P(
        'We would like you to come back, but not to stay until sunrise. Set a limit before you join: twenty minutes, or three good messages. Dark theme is under Me. Quiet hours there also stop friends’ calls from ringing during the times you choose.')],
      ['If the night feels too heavy', P(
        'Strangers in a chat can keep you company, but they are not trained to keep you safe. If you are thinking about hurting yourself, please call your local emergency number (999 in Bangladesh, 112 in India and Europe, 911 in the USA) or a crisis line in your country, or wake someone you trust. They would rather be woken.')],
    ],
    faq: [
      ['Is the Late Night group open during the day?', 'Yes, it never closes. It is night for someone, and messages stay for 24 hours.'],
      ['Is it an adult or sexual chat?', 'No. Members must be 18 or older, but sexual messages are against the rules, filtered and reported.'],
      ['Will notifications wake me up?', 'The group does not send push alerts to your phone. Friend messages do if you turned alerts on.'],
      ['Can I talk to one person instead?', 'Yes. Use Find a stranger, and add “night shift” or “insomnia” as an interest if you like.'],
    ],
    related: ['chat/music', 'chat/movies', 'chat-with-bangladeshi-abroad', 'text-chat-with-strangers'],
  },
];
