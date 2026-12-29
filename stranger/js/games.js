// 🎮 Games inside a chat (G1–G3): the Games sheet, the Game Card in the chat, the split view (game on top, the chat
// underneath; desktop: game left, chat right), কী আঁকলাম? (canvas, word pick, hints, guesses), the end screen with
// the podium + Play again + a 1080×1350 share card, and the first-time "কীভাবে খেলবে". The server decides everything
// (stranger-core/games.js); this only shows what this person may see. Real people only, points only.
import { LOGO } from './story.js';

export const GAME_LIST = [
  { id: 'draw', sec: 'new', icon: '🎨', where: ['g', 'p'] },
  { id: 'chor', sec: 'new', icon: '🚨', where: ['g'] },
  { id: 'spy', sec: 'more', icon: '🕵️', where: ['g'] },
  { id: 'ludo', sec: 'classic', icon: '🎲', where: ['g', 'p'] },
  { id: 'callbreak', sec: 'classic', icon: '🃏', where: ['g'] },
];
const S = {
  bn: {
    games: 'গেম', newSec: '⭐ নতুন', moreSec: '🧩 আরও মজা', classicSec: '🎲 চেনা খেলা', NEW: 'NEW', start: 'শুরু', soon: 'শীঘ্রই', topic: '💬 Random topic', topicSub: 'কথা শুরুর একটা প্রশ্ন',
    board: '🏆 লিডারবোর্ড', boardSub: 'এই সপ্তাহের সেরা খেলোয়াড় · তোমার র‍্যাংক', week: 'এই সপ্তাহ', allTime: 'সব সময়', you: 'তুমি',
    myPts: (w, t) => `এই সপ্তাহে ${w} পয়েন্ট · মোট ${t}`, myPlace: (p) => `এই সপ্তাহে #${p}`, toNext: (n, r) => `আর ${n} পয়েন্ট হলে ${r}`, boardEmpty: 'এখনো কেউ পয়েন্ট পায়নি — প্রথম হও!', boardErr: 'লিডারবোর্ড লোড হয়নি — আবার চেষ্টা করো',
    boardRules: 'পয়েন্ট শুধু আসল খেলায়: ১ মিনিটের বেশি, অন্তত ২ জন আলাদা মানুষ। প্রথম ৩০ · দ্বিতীয় ২০ · তৃতীয় ১০ · খেলা শেষ করলে ৫। দিনে সর্বোচ্চ ৩০০। শুধু পয়েন্ট — কোনো টাকা বা পুরস্কার না।',
    nightOn: (m) => `🌙 Game Night চলছে — দ্বিগুণ পয়েন্ট! আর ${m} মিনিট`, nightOff: '🌙 Game Night প্রতি রাত ১০–১১টা — দ্বিগুণ পয়েন্ট',
    ranks: { new: '🌱 নতুন খেলোয়াড়', player: '🎯 খেলোয়াড়', pro: '⚡ ওস্তাদ', champ: '🏆 চ্যাম্পিয়ন', legend: '👑 কিংবদন্তি' },
    friendSoon: 'ফ্রেন্ড চ্যাটে গেম শীঘ্রই আসছে। এখন গ্রুপ বা র‍্যান্ডম চ্যাটে খেলো।',
    name: { draw: 'কী আঁকলাম?', chor: 'চোর পুলিশ', spy: 'কে স্পাই?', ludo: 'লুডু', callbreak: 'কল ব্রিজ' },
    desc: { draw: 'একজন আঁকে, বাকিরা অনুমান করে', chor: 'চিরকুট তোলো, চোর ধরো', spy: 'কার শব্দটা আলাদা?', ludo: 'ছক্কা দিয়ে ঘর থেকে বের হও', callbreak: 'ডাক দাও, পিঠ জেতো' },
    players: { draw: { g: '২–১০ জন', p: '২ জন' }, chor: '৪–৮ জন', spy: '৪–৮ জন', ludo: { g: '২–৪ জন', p: '২ জন' }, callbreak: '৪ জন' },
    started: (n, g) => `${n} শুরু করেছে ${g}`, joinedN: (a, b) => `${a}/${b} জন যোগ দিয়েছে`, join: 'যোগ দাও', startNow: 'এখনই শুরু', waitMore: (k) => `আরও ${k} জন লাগবে`, youIn: 'তুমি আছো ✓',
    notEnough: 'যথেষ্ট খেলোয়াড় হয়নি', running: (n) => `খেলা চলছে · ${n} জন`, over: 'খেলা শেষ', watch: 'দেখো',
    sys: { started: (p) => `🎮 ${p.nick} ${p.g} শুরু করেছে`, joined: (p) => `${p.nick} খেলায় যোগ দিয়েছে`, begin: (p) => `🎮 খেলা শুরু! ${p.n} জন খেলছে`, left: (p) => `${p.nick} খেলা ছেড়ে দিয়েছে`,
      cancelled: () => 'যথেষ্ট খেলোয়াড় হয়নি — খেলা বন্ধ', won: (p) => `🏆 ${p.nick} জিতেছে ${p.g}-এ!`,
      draw_turn: (p) => `✏️ ${p.nick} আঁকছে · রাউন্ড ${p.round}/${p.of}`, draw_guessed: (p) => `🎉 ${p.nick} ঠিক ধরেছে!`, draw_word: (p) => `শব্দটা ছিল: ${p.word}`,
      chor_round: (p) => `🚨 চোর পুলিশ · রাউন্ড ${p.round}/${p.of} — চিরকুট তোলা হলো`, chor_police: (p) => `👮 ${p.nick} পুলিশ — চোর খুঁজছে!`,
      chor_caught: (p) => `🎉 ${p.police} চোর ধরেছে — চোর ছিল ${p.thief}`, chor_escaped: (p) => `🦹 চোর পালিয়েছে! চোর ছিল ${p.thief}`,
      spy_round: (p) => `🕵️ কে স্পাই? · রাউন্ড ${p.round}/${p.of}`, spy_vote: () => '🗳️ ভোট দাও — কে স্পাই?',
      spy_caught: (p) => `🎉 স্পাই ধরা পড়েছে: ${p.nick} (শব্দ: ${p.word} · স্পাইয়ের: ${p.spyWord})`, spy_escaped: (p) => `🕵️ স্পাই পালিয়েছে: ${p.nick} (শব্দ: ${p.word} · স্পাইয়ের: ${p.spyWord})`,
      ludo_three6: (p) => `🎲 ${p.nick} পরপর তিনটা ছক্কা — পালা শেষ`, ludo_cut: (p) => `✂️ ${p.nick} কেটে দিয়েছে ${p.them}-এর গুটি!`, ludo_home: (p) => `🏠 ${p.nick} সব গুটি ঘরে তুলেছে (${p.place} নম্বর)`,
      cb_round: (p) => `🃏 কল ব্রিজ · রাউন্ড ${p.round}/${p.of} — কার্ড বাটা হলো`,
      pts: (p) => p.capped === 'group' ? '🏆 একই দলের সাথে আজ অনেক খেলা হয়েছে — এই খেলার পয়েন্ট যোগ হয়নি' : `🏆 +${p.pts} পয়েন্ট লিডারবোর্ডে${p.night ? ' (🌙 Game Night ×২)' : ''} · মোট ${p.total}${p.capped === 'day' ? ' · আজকের সীমা পূর্ণ' : ''}` },
    pickTitle: 'একটা শব্দ বেছে নাও', diff: { e: 'সহজ', m: 'মাঝারি', h: 'কঠিন' }, picking: (n) => `${n} শব্দ বাছছে…`, drawing: (n) => `${n} আঁকছে`, youDraw: 'তুমি আঁকছো',
    letters: (n) => `${n} অক্ষর`, round: (a, b) => `রাউন্ড ${a}/${b}`, wasWord: 'শব্দটা ছিল', guessHere: 'নিচের চ্যাটে অনুমান লেখো 👇', team: (a, b) => `টিম স্কোর ${a} / ${b}`,
    gotIt: (w, p) => `🎉 ঠিক! “${w}” · +${p}`, close: (x) => `প্রায় হয়েছে! 🔥 “${x}”`, noWord: 'শব্দটা চ্যাটে লেখা যাবে না 🙊',
    watching: 'দেখছো 👀', joinNext: 'পরের রাউন্ডে যোগ দাও', minimise: 'ছোট করো', expand: 'বড় করো', leave: 'খেলা ছাড়ো', leaveQ: 'খেলা ছেড়ে দেবে? তোমার পয়েন্ট বাদ যাবে।',
    podium: 'ফলাফল', yourPts: (p) => `তুমি পেয়েছো ${p} পয়েন্ট`, again: '🔁 আবার খেলো', share: '📤 ফল শেয়ার করো', close2: 'বন্ধ', pts: 'পয়েন্ট',
    howto: 'কীভাবে খেলবে', skip: 'বাদ দাও', go: 'খেলি!',
    steps: { chor: [['📜', 'সবাই একটা করে চিরকুট পাবে: রাজা ১০০, মন্ত্রী ৮০, পুলিশ ৫০, চোর ০'], ['👮', 'পুলিশ ৩০ সেকেন্ডে চোর ধরবে — ঠিক ধরলে পুলিশ ৫০, ভুল হলে চোর ৫০'], ['🏆', '৫ রাউন্ড — সবচেয়ে বেশি পয়েন্ট যার, সে জিতবে']],
      spy: [['🔤', 'সবাই একই শব্দ পাবে — শুধু স্পাইয়ের শব্দটা একটু আলাদা'], ['💬', 'পালা করে শব্দটা না বলে একটা ক্লু দাও'], ['🗳️', 'ভোট দিয়ে স্পাই ধরো — স্পাই পালালে স্পাই পয়েন্ট পাবে']],
      ludo: [['🎲', 'ছক্কা পড়লে গুটি বের হবে, ছক্কায় আবার চাল'], ['✂️', 'অন্যের গুটির ঘরে পড়লে কেটে দাও — ⭐ ঘরগুলো নিরাপদ'], ['🏠', 'চারটা গুটি আগে ঘরে তুললে জিত']],
      callbreak: [['🃏', '৪ জন, সবাই ১৩টা কার্ড — ইস্কাপন (♠) হলো রং'], ['📣', 'কয়টা হাত জিতবে ডাক দাও; একই রঙের কার্ড থাকলে দিতেই হবে'], ['🏆', 'ডাক পূরণ হলে +ডাক, না হলে −ডাক — ৩ রাউন্ড']],
      draw: [['✏️', 'পালা করে একজন আঁকবে — ৩টা শব্দ থেকে একটা বেছে নিয়ে ৬০ সেকেন্ডে'], ['💬', 'বাকিরা নিচের চ্যাটে অনুমান লেখো — ঠিক উত্তর কেউ দেখবে না, শুধু “ঠিক ধরেছে!”'], ['⚡', 'যত তাড়াতাড়ি ধরবে তত বেশি পয়েন্ট। ছবিতে শব্দ লিখে দেওয়া চলবে না — রিপোর্ট করা যাবে']] },
    role: { king: '👑 রাজা', minister: '🎩 মন্ত্রী', police: '👮 পুলিশ', thief: '🦹 চোর', praja: '🧑‍🌾 প্রজা' }, chitVal: { king: 100, minister: 80, police: 50, thief: 0, praja: 30 },
    yourChit: 'তোমার চিরকুট', chitsOpen: 'চিরকুট দেখো… কাউকে বলবে না!', catchThief: 'চোর কে? একজনকে ধরো 👇', policeLooking: (n) => `👮 ${n} চোর খুঁজছে…`, caught: '🎉 চোর ধরা পড়েছে!', escaped: '🦹 চোর পালিয়েছে!',
    yourWord: 'তোমার শব্দ', spyNote: 'একজনের শব্দটা একটু আলাদা — সে-ই স্পাই। তুমিও হতে পারো!', clueTurn: 'তোমার পালা: শব্দটা না বলে একটা ক্লু লেখো — নিচের চ্যাট বক্সে 👇', cluing: (n) => `${n} ক্লু দিচ্ছে…`,
    clues: 'ক্লু', voteTitle: 'কে স্পাই? ভোট দাও', voted: (a, b) => `${a}/${b} জন ভোট দিয়েছে`, spyWas: (n) => `স্পাই ছিল ${n}`, words: (w, s) => `শব্দ: ${w} · স্পাইয়ের: ${s}`, noOut: 'কেউ বাদ পড়েনি',
    roll: '🎲 চালো', yourTurn: 'তোমার পালা', theirTurn: (n) => `${n}-এর পালা`, tapToken: 'একটা গুটি বেছে নাও', noMove: 'চাল নেই — পালা যাচ্ছে',
    bidTitle: 'কয়টা হাত জিতবে? ডাক দাও', bidding: (n) => `${n} ডাকছে…`, bidWon: (b, w) => `ডাক ${b} · জিত ${w}`, playCard: 'তোমার পালা — একটা কার্ড দাও', playing: (n) => `${n}-এর পালা`, trickTo: (n) => `${n} হাতটা জিতেছে`, roundScores: 'এই রাউন্ডের ফল',
    err: { busy: 'এই চ্যাটে একটা খেলা আগে থেকেই চলছে', full: 'খেলায় আর জায়গা নেই', running: 'খেলা চলছে — পরেরটায় যোগ দাও', unavailable: 'এই খেলাটা এখানে নেই' },
    tools: { color: 'রং', small: 'চিকন', big: 'মোটা', eraser: 'রাবার', undo: 'আগের অবস্থা', clear: 'সব মুছো' }, report: 'ছবি রিপোর্ট করো', reported: 'রিপোর্ট পাঠানো হয়েছে',
    shareText: (g, p) => `Stranger-এ ${g} খেললাম — ${p} পয়েন্ট! 🎮 তুমিও খেলো, নাম বা সাইন-আপ লাগে না: twostrangerbd.parafree.app`, resultLine: (n, g) => `🏆 ${n} জিতেছে ${g}-এ!`,
  },
  en: {
    games: 'Games', newSec: '⭐ New', moreSec: '🧩 More fun', classicSec: '🎲 Classics', NEW: 'NEW', start: 'Start', soon: 'Soon', topic: '💬 Random topic', topicSub: 'A question to start talking',
    board: '🏆 Leaderboard', boardSub: "This week's top players · your rank", week: 'This week', allTime: 'All time', you: 'You',
    myPts: (w, t) => `${w} points this week · ${t} total`, myPlace: (p) => `#${p} this week`, toNext: (n, r) => `${n} more points to ${r}`, boardEmpty: 'Nobody has points yet — be the first!', boardErr: "The leaderboard didn't load — try again",
    boardRules: 'Points only count in real games: over 1 minute, at least 2 different people. 1st 30 · 2nd 20 · 3rd 10 · finishing 5. Up to 300 a day. Points only — no money, no prizes.',
    nightOn: (m) => `🌙 Game Night is on — double points! ${m} min left`, nightOff: '🌙 Game Night every night 10–11 PM — double points',
    ranks: { new: '🌱 New player', player: '🎯 Player', pro: '⚡ Pro', champ: '🏆 Champion', legend: '👑 Legend' },
    friendSoon: 'Games in friend chats are coming soon. Play in a group or a random chat for now.',
    name: { draw: 'Ki Aklam? (Draw & guess)', chor: 'Chor Police', spy: 'Who is the spy?', ludo: 'Ludo', callbreak: 'Call Break' },
    desc: { draw: 'One draws, everyone guesses', chor: 'Pick a chit, catch the thief', spy: 'Whose word is different?', ludo: 'Roll a six to get out', callbreak: 'Bid and win tricks' },
    players: { draw: { g: '2–10 people', p: '2 people' }, chor: '4–8 people', spy: '4–8 people', ludo: { g: '2–4 people', p: '2 people' }, callbreak: '4 people' },
    started: (n, g) => `${n} started ${g}`, joinedN: (a, b) => `${a}/${b} joined`, join: 'Join', startNow: 'Start now', waitMore: (k) => `${k} more needed`, youIn: "You're in ✓",
    notEnough: 'Not enough players', running: (n) => `Game on · ${n} playing`, over: 'Game over', watch: 'Watch',
    sys: { started: (p) => `🎮 ${p.nick} started ${p.g}`, joined: (p) => `${p.nick} joined the game`, begin: (p) => `🎮 Game on! ${p.n} playing`, left: (p) => `${p.nick} left the game`,
      cancelled: () => 'Not enough players — game closed', won: (p) => `🏆 ${p.nick} won ${p.g}!`,
      draw_turn: (p) => `✏️ ${p.nick} is drawing · round ${p.round}/${p.of}`, draw_guessed: (p) => `🎉 ${p.nick} guessed it!`, draw_word: (p) => `The word was: ${p.word}`,
      chor_round: (p) => `🚨 Chor Police · round ${p.round}/${p.of} — chits drawn`, chor_police: (p) => `👮 ${p.nick} is the police — finding the thief!`,
      chor_caught: (p) => `🎉 ${p.police} caught the thief — it was ${p.thief}`, chor_escaped: (p) => `🦹 The thief got away! It was ${p.thief}`,
      spy_round: (p) => `🕵️ Who is the spy? · round ${p.round}/${p.of}`, spy_vote: () => '🗳️ Vote — who is the spy?',
      spy_caught: (p) => `🎉 Spy caught: ${p.nick} (word: ${p.word} · spy's: ${p.spyWord})`, spy_escaped: (p) => `🕵️ The spy got away: ${p.nick} (word: ${p.word} · spy's: ${p.spyWord})`,
      ludo_three6: (p) => `🎲 ${p.nick} rolled three sixes — turn over`, ludo_cut: (p) => `✂️ ${p.nick} cut ${p.them}'s token!`, ludo_home: (p) => `🏠 ${p.nick} got every token home (#${p.place})`,
      cb_round: (p) => `🃏 Call Break · round ${p.round}/${p.of} — cards dealt`,
      pts: (p) => p.capped === 'group' ? '🏆 Lots of games with the same people today — no points for this one' : `🏆 +${p.pts} points on the leaderboard${p.night ? ' (🌙 Game Night ×2)' : ''} · ${p.total} total${p.capped === 'day' ? " · today's limit reached" : ''}` },
    pickTitle: 'Pick a word', diff: { e: 'Easy', m: 'Medium', h: 'Hard' }, picking: (n) => `${n} is picking a word…`, drawing: (n) => `${n} is drawing`, youDraw: "You're drawing",
    letters: (n) => `${n} letters`, round: (a, b) => `Round ${a}/${b}`, wasWord: 'The word was', guessHere: 'Type your guess in the chat below 👇', team: (a, b) => `Team score ${a} / ${b}`,
    gotIt: (w, p) => `🎉 Correct! “${w}” · +${p}`, close: (x) => `So close! 🔥 “${x}”`, noWord: "You can't type the word in the chat 🙊",
    watching: 'Watching 👀', joinNext: 'Join next round', minimise: 'Minimise', expand: 'Expand', leave: 'Leave game', leaveQ: 'Leave the game? Your points are dropped.',
    podium: 'Results', yourPts: (p) => `You got ${p} points`, again: '🔁 Play again', share: '📤 Share result', close2: 'Close', pts: 'pts',
    howto: 'How to play', skip: 'Skip', go: "Let's play!",
    steps: { chor: [['📜', 'Everyone gets a chit: King 100, Minister 80, Police 50, Thief 0'], ['👮', 'The police has 30 seconds to catch the thief — right: police 50, wrong: thief 50'], ['🏆', '5 rounds — most points wins']],
      spy: [['🔤', 'Everyone gets the same word — the spy gets a slightly different one'], ['💬', 'Take turns giving one clue without saying the word'], ['🗳️', 'Vote out the spy — if the spy gets away, the spy scores']],
      ludo: [['🎲', 'Roll a six to bring a token out; a six rolls again'], ['✂️', "Land on someone's token to cut it — ⭐ squares are safe"], ['🏠', 'First to get all four tokens home wins']],
      callbreak: [['🃏', '4 players, 13 cards each — spades (♠) are trump'], ['📣', 'Bid how many tricks you will win; follow the suit led if you can'], ['🏆', 'Make your bid: +bid, miss it: −bid — 3 rounds']],
      draw: [['✏️', 'Take turns drawing — pick 1 of 3 words, 60 seconds to draw'], ['💬', 'Everyone else guesses in the chat below — right answers stay hidden, others only see “guessed it!”'], ['⚡', 'Faster guesses score more. Writing the word on the canvas is not allowed — it can be reported']] },
    role: { king: '👑 King', minister: '🎩 Minister', police: '👮 Police', thief: '🦹 Thief', praja: '🧑‍🌾 Citizen' }, chitVal: { king: 100, minister: 80, police: 50, thief: 0, praja: 30 },
    yourChit: 'Your chit', chitsOpen: "Look at your chit… don't tell anyone!", catchThief: 'Who is the thief? Catch one 👇', policeLooking: (n) => `👮 ${n} is finding the thief…`, caught: '🎉 Thief caught!', escaped: '🦹 The thief got away!',
    yourWord: 'Your word', spyNote: "One person's word is a bit different — that's the spy. It could be you!", clueTurn: 'Your turn: type a clue without saying the word — in the chat box 👇', cluing: (n) => `${n} is giving a clue…`,
    clues: 'Clues', voteTitle: 'Who is the spy? Vote', voted: (a, b) => `${a}/${b} voted`, spyWas: (n) => `The spy was ${n}`, words: (w, s) => `Word: ${w} · spy's: ${s}`, noOut: 'Nobody was voted out',
    roll: '🎲 Roll', yourTurn: 'Your turn', theirTurn: (n) => `${n}'s turn`, tapToken: 'Pick a token', noMove: 'No move — turn passes',
    bidTitle: 'How many tricks will you win? Bid', bidding: (n) => `${n} is bidding…`, bidWon: (b, w) => `bid ${b} · won ${w}`, playCard: 'Your turn — play a card', playing: (n) => `${n}'s turn`, trickTo: (n) => `${n} won the trick`, roundScores: 'This round',
    err: { busy: 'A game is already running in this chat', full: 'The game is full', running: 'The game is on — join the next one', unavailable: "This game isn't available here" },
    tools: { color: 'Colour', small: 'Thin', big: 'Thick', eraser: 'Eraser', undo: 'Undo', clear: 'Clear all' }, report: 'Report drawing', reported: 'Report sent',
    shareText: (g, p) => `I played ${g} on Stranger — ${p} points! 🎮 Play too, no name or sign-up: twostrangerbd.parafree.app`, resultLine: (n, g) => `🏆 ${n} won ${g}!`,
  },
};
export const COLORS = ['#111827', '#ef4444', '#2563eb', '#16a34a', '#facc15', '#f97316', '#9333ea', '#92400e'];
const WIDTH = [7, 18], ERASER = 34;
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const bnNum = (x, lang) => (lang === 'bn' ? String(x).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]) : String(x));
const clock = (ms, lang) => { const s = Math.max(0, Math.ceil(ms / 1000)); return bnNum(Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), lang); };

/** 🎮 → the Games sheet. kind: 'g' group · 'p' random 1-to-1 · 'f' friend 1-to-1 */
const BD = 6 * 3600 * 1000;
const nightMin = (now = Date.now()) => { const d = new Date(now + BD); return d.getUTCHours() === 22 ? 60 - d.getUTCMinutes() : 0; };
const RANK_AT = { new: 0, player: 100, pro: 500, champ: 1500, legend: 5000 };
/** G7: 🏆 the leaderboards — this week / all time, my points, rank and place */
export async function openBoard({ h, modal, lang, board, avatar = null, ga = () => {} }) {
  const L = S[lang()] || S.bn, lg = lang();
  ga('leaderboard_opened', {});
  return modal((box, close) => {
    const body = h('div', { class: 'lb-body' }, h('div', { class: 'lb-skel' }), h('div', { class: 'lb-skel' }), h('div', { class: 'lb-skel' }));
    box.append(h('div', { class: 'gm-head' }, h('h3', { text: L.board }), h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': L.close2, text: '✕', onclick: () => close() })), body);
    (async () => {
      const d = await board();
      body.innerHTML = '';
      if (!d || !d.ok) { body.append(h('p', { class: 'muted', text: L.boardErr })); return; }
      const me = d.me || {}, nx = me.next ? me.next.id || Object.keys(RANK_AT).find((k) => RANK_AT[k] === me.next.min) : null;
      const pct = nx ? Math.max(4, Math.min(100, Math.round(((me.total || 0) - RANK_AT[me.rank || 'new']) / (RANK_AT[nx] - RANK_AT[me.rank || 'new']) * 100))) : 100;
      body.append(h('div', { class: 'lb-me' },
        h('b', { class: 'lb-rank', text: L.ranks[me.rank || 'new'] }),
        h('span', { class: 'small', text: L.myPts(bnNum(me.wpts || 0, lg), bnNum(me.total || 0, lg)) + (me.wplace ? ' · ' + L.myPlace(bnNum(me.wplace, lg)) : '') }),
        nx ? h('div', { class: 'lb-prog', title: L.toNext(bnNum(RANK_AT[nx] - (me.total || 0), lg), L.ranks[nx]) }, h('span', { style: 'width:' + pct + '%' })) : '',
        nx ? h('span', { class: 'small muted', text: L.toNext(bnNum(RANK_AT[nx] - (me.total || 0), lg), L.ranks[nx]) }) : ''));
      if (d.night) body.append(h('div', { class: 'gm-night on', text: L.nightOn(bnNum(Math.ceil((d.nightLeft || 0) / 60000), lg)) }));
      const list = h('div', { class: 'lb-list', role: 'list' });
      const tabs = h('div', { class: 'lb-tabs', role: 'tablist' });
      const show = (which) => {
        [...tabs.children].forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === which)));
        list.innerHTML = ''; const rows = d[which] || [];
        if (!rows.length) { list.append(h('p', { class: 'muted lb-empty', text: L.boardEmpty })); return; }
        const medal = ['🥇', '🥈', '🥉'];
        for (const r of rows) list.append(h('div', { class: 'lb-row' + (r.me ? ' me' : ''), role: 'listitem' },
          h('span', { class: 'lb-place', text: medal[r.place - 1] || bnNum(r.place, lg) }),
          avatar ? avatar({ emoji: r.avatar, hue: r.color, nick: r.name }, 30) : '',
          h('span', { class: 'lb-name' }, h('b', { text: r.name + (r.me ? ' (' + L.you + ')' : '') }), h('span', { class: 'small muted', text: (r.num != null ? '#' + r.num + ' · ' : '') + L.ranks[r.rank] })),
          h('b', { class: 'lb-pts', text: bnNum(r.pts, lg) })));
      };
      tabs.append(...[['week', L.week], ['all', L.allTime]].map(([t, label]) => h('button', { type: 'button', role: 'tab', class: 'lb-tab', 'data-t': t, text: label, onclick: () => show(t) })));
      body.append(tabs, list, h('p', { class: 'small muted lb-rules', text: L.boardRules }));
      show('week');
    })();
  }, 'sheet board-sheet');
}

export function openGamesSheet({ h, modal, lang, kind, onStart, onTopic, ga = () => {}, board = null, avatar = null }) {
  const L = S[lang()] || S.bn;
  ga('game_menu_opened', { chat_type: kind === 'g' ? 'group' : kind === 'p' ? 'random' : 'friend' });
  const here = GAME_LIST.filter((g) => g.where.includes(kind === 'f' ? 'p' : kind));   // games not available in this chat are hidden (not greyed); friends = the 2-player games
  const plays = (g) => { const p = L.players[g.id]; return typeof p === 'string' ? p : p[kind === 'g' ? 'g' : 'p']; };
  const row = (g, close) => h('div', { class: 'gm-row' + (g.soon ? ' soon' : ''), 'data-game': g.id },
    h('span', { class: 'gm-ic', 'aria-hidden': 'true', text: g.icon }),
    h('span', { class: 'gm-tx' }, h('b', { class: 'gm-name' }, L.name[g.id], g.sec === 'new' ? h('span', { class: 'gm-new', text: L.NEW }) : null), h('span', { class: 'gm-desc', text: L.desc[g.id] }), h('span', { class: 'gm-pl', text: '👥 ' + plays(g) })),
    g.soon ? h('span', { class: 'gm-soon', text: L.soon }) : h('button', { type: 'button', class: 'btn btn-primary btn-sm gm-start', text: L.start, onclick: () => { close(); onStart(g.id); } }));
  const sec = (id, title, close) => { const list = here.filter((g) => g.sec === id); return list.length ? [h('div', { class: 'gm-sec', text: title }), ...list.map((g) => row(g, close))] : []; };
  return modal((box, close) => box.append(
    h('div', { class: 'gm-head' }, h('h3', { text: '🎮 ' + L.games }), h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': L.close2, text: '✕', onclick: () => close() })),
    (() => { const m = nightMin(); return h('div', { class: 'gm-night' + (m ? ' on' : ''), text: m ? L.nightOn(bnNum(m, lang())) : L.nightOff }); })(),
    ...sec('new', L.newSec, close), ...sec('more', L.moreSec, close), ...sec('classic', L.classicSec, close),
    board ? h('button', { type: 'button', class: 'gm-board', onclick: () => { close(); openBoard({ h, modal, lang, board, avatar, ga }); } }, h('span', { text: L.board }), h('span', { class: 'gm-desc', text: L.boardSub })) : '',
    h('button', { type: 'button', class: 'gm-topic', onclick: () => { close(); onTopic(); } }, h('span', { text: L.topic }), h('span', { class: 'gm-desc', text: L.topicSub }))), 'sheet games-sheet');
}

/**
 * The game in one chat. kind 'g' | 'p'. send(frame) to the chat socket; list = the chat's message list;
 * me() = my { pub, nick }; sendChat(body) = send a normal chat line (1-to-1: encrypted by the chat).
 */
export function createGameUI({ h, lang, kind, send, list, me, toast, ga = () => {}, sendChat, confirm, view, avatar = null }) {
  const L = () => S[lang()] || S.bn;
  let g = null, skew = 0, card = null, cardFor = '', strokes = [], lastTurn = -1, minimised = false, tm = null, ended = '', howtoShown = false;
  const pending = new Map();
  const name = (k) => L().name[k] || k;
  // ── the pane ──
  const top = h('div', { class: 'gp-top' }), stage = h('div', { class: 'gp-stage' }), bar = h('div', { class: 'gp-players' }), tools = h('div', { class: 'gp-tools', hidden: true }), watch = h('div', { class: 'gp-watch', hidden: true });
  const handle = h('div', { class: 'gp-handle', role: 'separator', 'aria-orientation': 'horizontal', title: L().minimise }, h('span'));
  const pane = h('section', { class: 'gp', hidden: true, 'aria-label': L().games }, top, stage, tools, bar, watch, handle);
  const canvas = h('canvas', { class: 'gp-canvas', width: '1000', height: '750', 'aria-label': name('draw') });
  const cx = canvas.getContext('2d');
  const wrap = h('div', { class: 'gp-cwrap' }, canvas);
  const overlay = h('div', { class: 'gp-over', hidden: true });
  wrap.append(overlay);
  let color = 0, width = 0, eraser = false;
  // drag handle: resize the split (25–75 %), pull it up past the top → minimised to a slim bar
  handle.addEventListener('pointerdown', (e) => {
    const host = pane.parentNode; if (!host || matchMedia('(min-width: 900px)').matches) return;
    e.preventDefault(); handle.setPointerCapture(e.pointerId);
    const r0 = host.getBoundingClientRect(), top0 = pane.getBoundingClientRect().top;
    const move = (ev) => { const hgt = ev.clientY - top0, frac = hgt / r0.height; if (frac < 0.18) { setMin(true); return; } setMin(false); pane.style.flexBasis = Math.round(Math.min(0.75, Math.max(0.25, frac)) * 100) + '%'; fit(); };
    const up = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); };
    handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
  });
  const setMin = (on) => { minimised = on; pane.classList.toggle('min', on); if (!on) requestAnimationFrame(fit); };
  // ── drawing ──
  function seg(s) {
    const p = s.p; if (!p || p.length < 2) return;
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    cx.strokeStyle = s.e ? '#ffffff' : COLORS[s.c] || COLORS[0]; cx.lineWidth = s.e ? ERASER : WIDTH[s.w] || WIDTH[0];
    cx.beginPath(); cx.moveTo(p[0] * 1, p[1] * 0.75);
    if (p.length === 2) cx.lineTo(p[0] + 0.1, p[1] * 0.75);
    for (let i = 2; i < p.length; i += 2) { const mx = (p[i - 2] + p[i]) / 2, my = (p[i - 1] + p[i + 1]) / 2 * 0.75; cx.quadraticCurveTo(p[i - 2], p[i - 1] * 0.75, mx, my); }
    cx.lineTo(p[p.length - 2], p[p.length - 1] * 0.75); cx.stroke();
  }
  function redraw() { cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, 1000, 750); for (const s of strokes) seg(s); }
  // logical coordinates: x 0–1000, y 0–1000 (drawn at 0.75 → a 4:3 canvas)
  const pt = (e) => { const r = canvas.getBoundingClientRect(); return [Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 1000), Math.round(Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * 1000)]; };
  let cur = null, sid = 1, flushT = null;
  const flush = () => { flushT = null; if (!cur || cur.buf.length < 2) return; const s = { i: cur.i, c: color, w: width, e: eraser ? 1 : 0, p: cur.buf }; send({ t: 'game', a: 'stroke', s }); strokes.push(s); cur.buf = cur.buf.slice(-2); };
  canvas.addEventListener('pointerdown', (e) => {
    if (!iDraw()) return; e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    cur = { i: sid++, buf: pt(e) }; const s = { c: color, w: width, e: eraser ? 1 : 0, p: cur.buf.slice() }; seg(s);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!cur) return; const p = pt(e), b = cur.buf;
    if (b.length >= 2 && Math.abs(b[b.length - 2] - p[0]) + Math.abs(b[b.length - 1] - p[1]) < 4) return;
    seg({ c: color, w: width, e: eraser ? 1 : 0, p: [b[b.length - 2], b[b.length - 1], ...p] });
    b.push(...p); if (b.length >= 140) flush(); else if (!flushT) flushT = setTimeout(flush, 60);
  });
  const endStroke = () => { if (!cur) return; clearTimeout(flushT); flush(); cur = null; };
  canvas.addEventListener('pointerup', endStroke); canvas.addEventListener('pointercancel', endStroke); canvas.addEventListener('pointerleave', endStroke);
  canvas.style.touchAction = 'none';
  const toolBtn = (label, inner, onclick, cls = '') => h('button', { type: 'button', class: 'gt ' + cls, 'aria-label': label, title: label, onclick }, inner);
  function drawTools() {
    tools.innerHTML = '';
    const T = L().tools;
    tools.append(...COLORS.map((c, i) => toolBtn(T.color + ' ' + (i + 1), h('span', { class: 'gt-dot', style: 'background:' + c }), () => { color = i; eraser = false; drawTools(); }, 'gt-c' + (!eraser && color === i ? ' on' : ''))),
      toolBtn(T.small, h('span', { class: 'gt-w gt-w0' }), () => { width = 0; eraser = false; drawTools(); }, !eraser && width === 0 ? 'on' : ''),
      toolBtn(T.big, h('span', { class: 'gt-w gt-w1' }), () => { width = 1; eraser = false; drawTools(); }, !eraser && width === 1 ? 'on' : ''),
      toolBtn(T.eraser, '🧽', () => { eraser = true; drawTools(); }, eraser ? 'on' : ''),
      toolBtn(T.undo, '↶', () => send({ t: 'game', a: 'undo' })),
      toolBtn(T.clear, '🗑️', () => send({ t: 'game', a: 'clear' })));
  }
  function fit() {   // the canvas keeps 4:3 inside whatever room the stage has
    if (!wrap.isConnected) return;
    const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return;
    const hint = stage.querySelector('.gp-hint'), room = r.height - (hint ? hint.offsetHeight + 6 : 0) - 2;   // the word line sits above the canvas
    const w = Math.max(120, Math.min(r.width - 4, room * 4 / 3)); wrap.style.width = Math.floor(w) + 'px'; wrap.style.height = Math.floor(w * 0.75) + 'px';
  }
  window.addEventListener('resize', () => requestAnimationFrame(() => { fit(); fitBoard(); }));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => requestAnimationFrame(fit));
  // ── who am I in this game ──
  const myPub = () => (g && g.self) || (me() || {}).pub;
  const mine = () => g && g.players.find((p) => p.pub === myPub());
  const iDraw = () => g && g.kind === 'draw' && g.phase === 'draw' && g.drawer === myPub();
  const nick = (pub) => ((g && g.players.find((p) => p.pub === pub)) || {}).nick || '';
  const left = () => (g ? g.deadline - (Date.now() + skew) : 0);
  // ── the Game Card in the chat ──
  function drawCard() {
    if (!g || !list) return;
    if (!card || cardFor !== g.id) {
      card = h('div', { class: 'game-card', 'data-game': g.kind }); cardFor = g.id;
      list.el.append(card); list.scroll && list.scroll();
    }
    const def = GAME_LIST.find((x) => x.id === g.kind) || { icon: '🎮' };
    const amIn = !!mine(), isStarter = g.starter && g.starter.pub === myPub();
    card.innerHTML = '';
    card.classList.toggle('done', g.phase === 'cancelled' || g.phase === 'end');
    const head = h('div', { class: 'gc-head' }, h('span', { class: 'gc-ic', 'aria-hidden': 'true', text: def.icon }), h('div', { class: 'gc-t' }, h('b', { text: L().started(g.starter.nick, name(g.kind)) }), h('span', { class: 'gc-sub' })));
    const sub = head.querySelector('.gc-sub');
    const btns = h('div', { class: 'gc-btns' });
    if (g.phase === 'lobby') {
      sub.textContent = L().joinedN(bnNum(g.players.length, lang()), bnNum(g.max, lang())) + ' · ' + clock(g.lobbyEnd - (Date.now() + skew), lang());
      if (!amIn) btns.append(h('button', { type: 'button', class: 'btn btn-primary btn-sm gc-join', text: L().join, onclick: () => { send({ t: 'game', a: 'join' }); ga('game_joined', { game: g.kind }); } }));
      else btns.append(h('span', { class: 'gc-in', text: L().youIn }));
      if (isStarter) btns.append(g.players.length >= g.min ? h('button', { type: 'button', class: 'btn btn-sm gc-start', text: L().startNow, onclick: () => send({ t: 'game', a: 'start' }) }) : h('span', { class: 'gc-wait small muted', text: L().waitMore(bnNum(g.min - g.players.length, lang())) }));
    } else if (g.phase === 'cancelled') sub.textContent = L().notEnough;
    else if (g.phase === 'end') sub.textContent = L().over;
    else { sub.textContent = L().running(bnNum(g.players.length, lang())); if (pane.hidden) btns.append(h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: L().watch, onclick: () => showPane() })); }
    card.append(head, btns);
  }
  // ── the pane ──
  function showPane() {
    if (pane.hidden) { pane.hidden = false; const v = view(); if (v) v.classList.add('has-game'); requestAnimationFrame(fit); }
  }
  function hidePane() { pane.hidden = true; const v = view(); if (v) v.classList.remove('has-game'); }
  function render() {
    clearInterval(tm); tm = null;
    if (!g || g.phase === 'lobby' || g.phase === 'cancelled') { if (g && g.phase === 'cancelled') hidePane(); drawCard(); if (g && g.phase === 'lobby') tm = setInterval(drawCard, 1000); return; }
    drawCard(); showPane();
    pane.dataset.phase = g.phase;
    const lg = lang(), def = GAME_LIST.find((x) => x.id === g.kind) || {};
    // top bar
    top.innerHTML = '';
    const timer = h('span', { class: 'gp-timer', role: 'timer' });
    const title = h('b', { class: 'gp-title', text: def.icon + ' ' + name(g.kind) });
    const round = g.turns ? h('span', { class: 'gp-round', text: L().round(bnNum(g.turn, lg), bnNum(g.turns, lg)) }) : null;
    const minBtn = h('button', { type: 'button', class: 'icon-btn ghost gp-minbtn', 'aria-label': minimised ? L().expand : L().minimise, text: minimised ? '▾' : '▴', onclick: () => { setMin(!minimised); render(); } });
    const report = g.phase === 'draw' && !iDraw() ? h('button', { type: 'button', class: 'icon-btn ghost gp-report', 'aria-label': L().report, title: L().report, text: '⚑', onclick: () => { send({ t: 'game', a: 'report' }); toast(L().reported); } }) : null;
    const leaveBtn = mine() && g.phase !== 'end' ? h('button', { type: 'button', class: 'icon-btn ghost gp-leave', 'aria-label': L().leave, title: L().leave, text: '✕', onclick: async () => { if (await confirm(L().leave, L().leaveQ)) { send({ t: 'game', a: 'leave' }); ga('game_abandoned', { game: g.kind }); } } }) : null;
    top.append(...[title, round, timer, h('span', { class: 'gp-sp' }), report, minBtn, leaveBtn].filter(Boolean));
    const tick = () => { if (!g) return; const ms = left(); timer.textContent = g.deadline ? '⏱ ' + clock(ms, lg) : ''; timer.classList.toggle('low', ms < 10000 && g.phase === 'draw'); };
    tick(); if (g.deadline) tm = setInterval(tick, 500);
    // players
    bar.innerHTML = '';
    for (const p of [...g.players].sort((a, b) => b.pts - a.pts)) bar.append(h('span', { class: 'gp-pl' + (p.pub === g.drawer ? ' drawer' : '') + (p.guessed ? ' got' : '') + (p.away ? ' away' : '') + (p.pub === myPub() ? ' me' : '') },
      p.pub === g.drawer || p.guessed || !avatar ? h('span', { class: 'gp-pe', text: p.pub === g.drawer ? '✏️' : p.guessed ? '✅' : '🙂' }) : avatar(p, 18), h('span', { class: 'gp-pn', text: p.nick }), h('b', { class: 'gp-pp', text: bnNum(p.pts, lg) })));
    // spectators
    watch.hidden = !!mine() || g.phase === 'end';
    watch.innerHTML = '';
    if (!watch.hidden) watch.append(h('span', { text: L().watching }), g.mode !== 'group' || g.players.length >= g.max ? '' : h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: L().joinNext, onclick: () => send({ t: 'game', a: 'join' }) }));
    // stage
    if (g.kind === 'draw') renderDraw(lg); else renderOther(lg);
    tools.hidden = !iDraw() || minimised;
    if (iDraw() && !tools.childNodes.length) drawTools();
    fit();
    if (!howtoShown && mine() && g.phase !== 'end') howto(g.kind);
    requestAnimationFrame(() => { fit(); fitBoard(); });
  }
  // ── G4–G6: চোর পুলিশ, কে স্পাই?, লুডু, কল ব্রিজ ──
  const board = h('div', { class: 'gp-board' });
  const mount = () => { if (board.parentNode !== stage) { stage.innerHTML = ''; stage.append(board); } board.innerHTML = ''; board.dataset.kind = g.kind; overlay.hidden = true; overlay.className = 'gp-over'; overlay.innerHTML = ''; };
  const pill = (pub, extra = '') => h('span', { class: 'gb-pl ' + extra }, avatar ? avatar(g.players.find((p) => p.pub === pub) || { nick: nick(pub) }, 18) : '', h('span', { class: 'gp-pn', text: nick(pub) || '—' }));
  const msg = (t, cls = '') => h('p', { class: 'gb-msg ' + cls, text: t });
  function renderOther(lg) {
    mount();
    if (g.phase === 'end') { board.append(overlay); renderEnd(lg); return; }
    if (g.kind === 'chor') renderChor(lg); else if (g.kind === 'spy') renderSpy(lg); else if (g.kind === 'ludo') renderLudo(lg); else if (g.kind === 'callbreak') renderCB(lg);
  }
  function renderChor(lg) {
    const R = L().role, V = L().chitVal;
    const chit = (role, open, who) => h('div', { class: 'ch-chit' + (open ? ' open r-' + role : '') }, h('b', { text: open ? R[role] : '📜' }), open ? h('span', { class: 'small', text: bnNum(V[role], lg) }) : '', who ? h('span', { class: 'ch-who', text: who }) : '');
    if (g.my && g.phase !== 'reveal') board.append(h('div', { class: 'ch-mine' }, h('span', { class: 'small muted', text: L().yourChit }), chit(g.my, true)));
    if (g.phase === 'chits') board.append(msg(L().chitsOpen));
    if (g.phase === 'guess') {
      if (g.suspects) {
        board.append(msg(L().catchThief, 'strong'), h('div', { class: 'ch-sus' }, ...g.suspects.map((pub) => h('button', { type: 'button', class: 'btn btn-sm ch-accuse', onclick: () => send({ t: 'game', a: 'accuse', v: pub }) }, pill(pub)))));
      } else board.append(msg(L().policeLooking(nick(g.police))));
      board.append(h('div', { class: 'ch-row' }, ...g.players.map((p) => chit(p.pub === g.king ? 'king' : p.pub === g.police ? 'police' : 'x', p.pub === g.king || p.pub === g.police, p.nick))));
    }
    if (g.phase === 'reveal' && g.roles) {
      board.append(msg(g.caught ? L().caught : L().escaped, 'strong'),
        h('div', { class: 'ch-row' }, ...g.players.map((p) => { const c = chit(g.roles[p.pub], true, p.nick); c.append(h('span', { class: 'ch-gain', text: '+' + bnNum(Math.round((g.gain || {})[p.pub] / 10 || 0), lg) })); if (p.pub === g.accused) c.classList.add('accused'); return c; })));
    }
  }
  function renderSpy(lg) {
    if (g.myWord && g.phase !== 'reveal') board.append(h('div', { class: 'sp-word' }, h('span', { class: 'small muted', text: L().yourWord }), h('b', { class: 'sp-w', text: g.myWord })));
    if (g.phase === 'word') board.append(msg(L().spyNote));
    if (g.phase === 'clue') board.append(msg(g.cluer === myPub() ? L().clueTurn : L().cluing(nick(g.cluer)), g.cluer === myPub() ? 'strong' : ''));
    if (g.phase === 'vote') {
      board.append(msg(L().voteTitle + ' · ' + L().voted(bnNum(g.voted.length, lg), bnNum(g.players.length, lg)), 'strong'));
      if (mine()) board.append(h('div', { class: 'ch-sus' }, ...g.players.filter((p) => p.pub !== myPub()).map((p) => h('button', { type: 'button', class: 'btn btn-sm sp-vote' + (g.myVote === p.pub ? ' on' : ''), onclick: () => send({ t: 'game', a: 'vote', v: p.pub }) }, pill(p.pub)))));
    }
    if (g.phase === 'reveal') board.append(msg((g.caught ? '🎉 ' : '🕵️ ') + L().spyWas(nick(g.spy)), 'strong'), msg(L().words(g.word, g.spyWord)), g.out ? '' : msg(L().noOut, 'muted'));
    if (g.clues && g.clues.length) board.append(h('div', { class: 'sp-clues' }, h('span', { class: 'small muted', text: L().clues }), ...g.clues.map((c) => h('div', { class: 'sp-clue' + (g.phase === 'reveal' && c.pub === g.spy ? ' spy' : '') }, h('b', { text: nick(c.pub) + ': ' }), h('span', { text: c.text })))));
  }
  // লুডু board: a 15×15 grid. Track cell i (0–51) starts at seat 0's start square; seat s starts at 13·s.
  const TRACK = (() => { const t = []; const run = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) t.push([x + dx * i, y + dy * i]); };
    run(1, 6, 1, 0, 5); run(6, 5, 0, -1, 6); run(7, 0, 1, 0, 2); run(8, 1, 0, 1, 5); run(9, 6, 1, 0, 6); run(14, 7, 0, 1, 2);
    run(13, 8, -1, 0, 5); run(8, 9, 0, 1, 6); run(7, 14, -1, 0, 2); run(6, 13, 0, -1, 5); run(5, 8, -1, 0, 6); run(0, 7, 0, -1, 2); return t; })();
  const HOMECOL = [[1, 7, 1, 0], [7, 1, 0, 1], [13, 7, -1, 0], [7, 13, 0, -1]];
  const YARD = [[0, 0], [9, 0], [9, 9], [0, 9]], SEATC = ['#16a34a', '#eab308', '#2563eb', '#dc2626'], SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
  const ldPos = (seat, pos, i) => {
    if (pos < 0) { const [bx, by] = YARD[seat]; return [bx + 1.5 + (i % 2) * 2, by + 1.5 + Math.floor(i / 2) * 2]; }
    if (pos <= 50) { const c = TRACK[(seat * 13 + pos) % 52]; return [c[0] + 0.5, c[1] + 0.5]; }
    if (pos < 56) { const [x, y, dx, dy] = HOMECOL[seat], k = pos - 51; return [x + dx * k + 0.5, y + dy * k + 0.5]; }
    return [7.5 + (seat % 2 ? 0.25 : -0.25) * (seat > 1 ? -1 : 1), 7.5 + (i - 1.5) * 0.18];
  };
  const DICE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  function renderLudo(lg) {
    const u = 100 / 15, sq = (x, y, w, hh, cls, style = '') => h('div', { class: 'ld-c ' + cls, style: `left:${x * u}%;top:${y * u}%;width:${w * u}%;height:${hh * u}%;${style}` });
    const el = h('div', { class: 'ld-board' });
    YARD.forEach(([x, y], s) => el.append(sq(x, y, 6, 6, 'ld-yard', 'background:' + SEATC[s])));
    TRACK.forEach(([x, y], i) => { const startOf = [0, 13, 26, 39].indexOf(i); el.append(sq(x, y, 1, 1, 'ld-cell' + (SAFE.includes(i) && startOf < 0 ? ' safe' : ''), startOf >= 0 ? 'background:' + SEATC[startOf] : '')); });
    HOMECOL.forEach(([x, y, dx, dy], s) => { for (let k = 0; k < 5; k++) el.append(sq(x + dx * k, y + dy * k, 1, 1, 'ld-cell', 'background:' + SEATC[s] + ';opacity:.75')); });
    el.append(sq(6, 6, 3, 3, 'ld-home'));
    const myTurn = g.cur === myPub(), can = myTurn && g.phase === 'move' ? g.moves : [];
    const seen = {};
    for (const p of g.players) {
      const seat = (g.seat || {})[p.pub]; const tk = (g.tok || {})[p.pub]; if (seat === undefined || !tk) continue;
      tk.forEach((pos, i) => {
        let [x, y] = ldPos(seat, pos, i); const key = pos >= 0 && pos < 56 ? x + ',' + y : ''; if (key) { seen[key] = (seen[key] || 0) + 1; if (seen[key] > 1) { x += 0.18 * (seen[key] - 1); y -= 0.12 * (seen[key] - 1); } }
        const mineT = p.pub === myPub() && can.includes(i);
        el.append(h('button', { type: 'button', class: 'ld-tok' + (mineT ? ' can' : '') + (g.last && g.last.pub === p.pub && g.last.i === i ? ' last' : ''), disabled: !mineT, 'aria-label': p.nick + ' ' + (i + 1), 'data-seat': seat, 'data-i': i, style: `left:${x * u}%;top:${y * u}%;background:${SEATC[seat]}`, onclick: () => send({ t: 'game', a: 'move', i }) }));
      });
    }
    const side = h('div', { class: 'ld-side' },
      h('div', { class: 'ld-turn', style: 'border-color:' + SEATC[(g.seat || {})[g.cur] || 0] }, myTurn ? L().yourTurn : L().theirTurn(nick(g.cur))),
      h('button', { type: 'button', class: 'ld-dice' + (myTurn && g.phase === 'roll' ? ' can' : ''), disabled: !(myTurn && g.phase === 'roll'), 'aria-label': L().roll, onclick: () => send({ t: 'game', a: 'roll' }) }, h('span', { class: 'ld-face', text: g.dice ? DICE[g.dice] : '🎲' }), h('span', { class: 'small', text: myTurn && g.phase === 'roll' ? L().roll : g.dice ? bnNum(g.dice, lg) : '' })),
      myTurn && g.phase === 'move' ? h('span', { class: 'small ld-tip', text: L().tapToken }) : g.phase === 'pass' ? h('span', { class: 'small muted', text: L().noMove }) : '');
    board.append(h('div', { class: 'ld-wrap' }, el, side));
    fitBoard();
  }
  function fitBoard() {
    const el = board.querySelector('.ld-board'); if (!el || !stage.isConnected) return;
    const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return;
    const s = Math.floor(Math.max(150, Math.min(r.width - 96, r.height - 6))); el.style.width = s + 'px'; el.style.height = s + 'px';
  }
  const SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' };
  const cardEl = (c, attrs = {}) => h(attrs.btn ? 'button' : 'span', { type: attrs.btn ? 'button' : undefined, class: 'cb-card' + (/[HD]/.test(c[1]) ? ' red' : '') + (attrs.cls ? ' ' + attrs.cls : ''), disabled: attrs.disabled, onclick: attrs.onclick, 'data-card': c, 'aria-label': c }, h('b', { text: c[0] === 'T' ? '10' : c[0] }), h('span', { text: SUIT[c[1]] }));
  function renderCB(lg) {
    const myTurn = g.cur === myPub();
    const seats = h('div', { class: 'cb-seats' }, ...(g.order || []).map((pub) => h('div', { class: 'cb-seat' + (pub === g.cur && ['bid', 'play'].includes(g.phase) ? ' cur' : '') }, pill(pub), h('span', { class: 'small', text: g.bids[pub] !== undefined ? L().bidWon(bnNum(g.bids[pub], lg), bnNum(g.won[pub] || 0, lg)) : '…' }))));
    board.append(seats);
    const shown = g.phase === 'trick' && g.lastTrick ? g.lastTrick.cards : g.trick;
    const table = h('div', { class: 'cb-table' }, ...(shown || []).map((t) => h('div', { class: 'cb-played' + (g.phase === 'trick' && g.lastTrick && g.lastTrick.win === t.pub ? ' win' : '') }, cardEl(t.c), h('span', { class: 'small gp-pn', text: nick(t.pub) }))));
    if (g.phase === 'bid') board.append(myTurn && g.bids[myPub()] === undefined ? h('div', { class: 'cb-bids' }, msg(L().bidTitle, 'strong'), h('div', { class: 'cb-bidrow' }, ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => h('button', { type: 'button', class: 'btn btn-sm cb-bid', text: bnNum(n, lg), onclick: () => send({ t: 'game', a: 'bid', v: n }) })))) : msg(L().bidding(nick(g.cur))));
    else if (g.phase === 'reveal') board.append(msg(L().roundScores, 'strong'), h('div', { class: 'cb-scores' }, ...(g.order || []).map((pub) => h('div', { class: 'cb-sc' }, h('span', { class: 'gp-pn', text: nick(pub) }), h('b', { class: (g.roundScore || {})[pub] < 0 ? 'neg' : '', text: bnNum((g.roundScore || {})[pub], lg) }), h('span', { class: 'small muted', text: '∑ ' + bnNum((g.total || {})[pub], lg) })))));
    else board.append(table, msg(g.phase === 'trick' && g.lastTrick ? L().trickTo(nick(g.lastTrick.win)) : myTurn ? L().playCard : L().playing(nick(g.cur)), myTurn && g.phase === 'play' ? 'strong' : ''));
    if (g.hand) board.append(h('div', { class: 'cb-hand' }, ...g.hand.map((c) => { const ok = (g.legal || []).includes(c); return cardEl(c, myTurn && g.phase === 'play' ? { btn: true, onclick: ok ? () => send({ t: 'game', a: 'play', v: c }) : undefined, disabled: !ok, cls: ok ? 'can' : 'no' } : {}); })));
  }
  function renderDraw(lg) {
    if (g.turn !== lastTurn) { lastTurn = g.turn; strokes = []; redraw(); tools.innerHTML = ''; }
    if (!wrap.isConnected) { stage.innerHTML = ''; stage.append(h('div', { class: 'gp-hint' }), wrap); }
    if (overlay.parentNode !== wrap) wrap.append(overlay);
    const hint = stage.querySelector('.gp-hint');
    hint.innerHTML = '';
    overlay.hidden = true; overlay.innerHTML = '';
    if (g.phase === 'pick') {
      if (g.options) {
        overlay.hidden = false;
        overlay.append(h('b', { class: 'gp-ot', text: L().pickTitle }), h('div', { class: 'gp-picks' }, ...g.options.map((o, i) => h('button', { type: 'button', class: 'gp-pick d-' + o.d, onclick: () => send({ t: 'game', a: 'pick', i }) }, h('b', { text: o.w }), h('span', { text: L().diff[o.d] })))));
        hint.append(h('span', { text: L().youDraw }));
      } else hint.append(h('span', { class: 'muted', text: L().picking(nick(g.drawer)) }));
    } else if (g.phase === 'draw') {
      hint.append(h('span', { class: 'gp-blanks' + (g.word ? ' known' : ''), text: g.hint || '' }), h('span', { class: 'gp-len small muted', text: g.word && iDraw() ? '' : '(' + L().letters(bnNum(g.len, lg)) + (g.cat ? ' · ' + g.cat : '') + ')' }));
      if (!iDraw() && mine() && !(mine() || {}).guessed) hint.append(h('span', { class: 'gp-gh small', text: L().guessHere }));
      if (g.team !== undefined) hint.append(h('span', { class: 'gp-team small', text: L().team(bnNum(g.team, lg), bnNum(g.target, lg)) }));
    } else if (g.phase === 'reveal') {
      overlay.hidden = false; overlay.classList.add('reveal');
      overlay.append(h('span', { class: 'small', text: L().wasWord }), h('b', { class: 'gp-word', text: g.word || '—' }));
      hint.append(h('span', { class: 'gp-blanks known', text: g.word || '' }));
    } else if (g.phase === 'end') renderEnd(lg);
    canvas.classList.toggle('mine', iDraw());
  }
  function renderEnd(lg) {
    overlay.hidden = false; overlay.classList.remove('reveal'); overlay.classList.add('end');
    const pod = g.podium || [], medal = ['🥇', '🥈', '🥉'];
    const my = g.players.find((p) => p.pub === myPub());
    overlay.append(h('b', { class: 'gp-ot', text: '🏆 ' + L().podium }),
      h('div', { class: 'gp-podium' }, ...pod.map((p, i) => h('div', { class: 'gp-pod p' + (i + 1) }, h('span', { class: 'gp-medal', text: medal[i] }), h('span', { class: 'gp-pn', text: p.nick }), h('b', { text: bnNum(p.pts, lg) + ' ' + L().pts })))),
      my ? h('p', { class: 'small gp-mine', text: L().yourPts(bnNum(my.pts, lg)) }) : '',
      h('div', { class: 'gp-endbtns' },
        h('button', { type: 'button', class: 'btn btn-primary btn-sm gp-again', text: L().again, onclick: () => { send({ t: 'game', a: 'again' }); ga('play_again', { game: g.kind }); } }),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm gp-share', text: L().share, onclick: () => shareResult() }),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: L().close2, onclick: () => { hidePane(); } })));
    if (ended !== g.id) { ended = g.id; ga('game_completed', { game: g.kind, players: g.players.length }); }
  }
  // ── first time: "কীভাবে খেলবে" (3 illustrated steps, ~18 s, skippable, never again for this game) ──
  function howto(kind) {
    howtoShown = true;
    const key = 'stranger_howto_' + kind;
    try { if (localStorage.getItem(key)) return; } catch (_) { return; }
    const steps = (L().steps || {})[kind]; if (!steps) return;
    let i = 0, timer = null;
    const ill = h('div', { class: 'ht-ill', 'aria-hidden': 'true' }), txt = h('p', { class: 'ht-t' }), dots = h('div', { class: 'ht-dots' }, ...steps.map(() => h('span')));
    const done = () => { clearInterval(timer); box.remove(); try { localStorage.setItem(key, '1'); } catch (_) {} ga('howto_completed', { game: kind, step: i + 1 }); };
    const show = () => { ill.textContent = steps[i][0]; txt.textContent = steps[i][1]; [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i)); ill.classList.remove('ht-pop'); void ill.offsetWidth; ill.classList.add('ht-pop'); next.textContent = i === steps.length - 1 ? L().go : '›'; };
    const next = h('button', { type: 'button', class: 'btn btn-primary btn-sm', onclick: () => { if (i >= steps.length - 1) return done(); i++; show(); } });
    const box = h('div', { class: 'gp-howto', role: 'dialog', 'aria-label': L().howto }, h('b', { class: 'ht-h', text: L().howto }), ill, txt, dots,
      h('div', { class: 'ht-btns' }, h('button', { type: 'button', class: 'btn btn-ghost btn-sm ht-skip', text: L().skip, onclick: done }), next));
    pane.append(box); show();
    timer = setInterval(() => { if (i >= steps.length - 1) { clearInterval(timer); return; } i++; show(); }, reduce() ? 7000 : 6000);
  }
  // ── the share card: 1080×1350 ──
  async function shareResult() {
    if (!g) return;
    const lg = lang(), my = g.players.find((p) => p.pub === myPub()), pod = g.podium || [];
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 1350); gr.addColorStop(0, '#0b3d2e'); gr.addColorStop(1, '#06231a'); x.fillStyle = gr; x.fillRect(0, 0, 1080, 1350);
    x.fillStyle = 'rgba(255,255,255,0.06)'; for (const [cx2, cy, r] of [[900, 180, 220], [160, 1150, 260], [980, 1000, 120]]) { x.beginPath(); x.arc(cx2, cy, r, 0, 7); x.fill(); }
    try { const img = await new Promise((res) => { const u = URL.createObjectURL(new Blob([LOGO], { type: 'image/svg+xml' })), i = new Image(); i.onload = () => { res(i); URL.revokeObjectURL(u); }; i.onerror = () => res(null); i.src = u; }); if (img) x.drawImage(img, 90, 90, 96, 96); } catch (_) {}
    const font = (w, s) => `${w} ${s}px "Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif`;
    x.fillStyle = '#fff'; x.font = font(600, 44); x.fillText('Stranger', 206, 152);
    x.font = font(600, 80); x.textAlign = 'center'; x.fillText((GAME_LIST.find((q) => q.id === g.kind) || {}).icon + ' ' + name(g.kind), 540, 380);
    x.fillStyle = '#facc15'; x.font = font(600, 56); if (pod[0]) x.fillText(L().resultLine(pod[0].nick, name(g.kind)), 540, 500);
    const medal = ['🥇', '🥈', '🥉'];
    pod.forEach((p, i) => { x.fillStyle = 'rgba(255,255,255,' + (i ? 0.1 : 0.16) + ')'; x.beginPath(); x.roundRect ? x.roundRect(200, 580 + i * 130, 680, 104, 28) : x.rect(200, 580 + i * 130, 680, 104); x.fill(); x.fillStyle = '#fff'; x.font = font(600, 46); x.textAlign = 'left'; x.fillText(medal[i] + '  ' + p.nick, 240, 648 + i * 130); x.textAlign = 'right'; x.fillText(bnNum(p.pts, lg), 840, 648 + i * 130); });
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = font(400, 44);
    if (my) x.fillText((me() || {}).nick + ' · ' + bnNum(my.pts, lg) + ' ' + L().pts, 540, 1060);
    x.fillStyle = '#ef4444'; x.beginPath(); x.roundRect ? x.roundRect(290, 1150, 500, 92, 46) : x.rect(290, 1150, 500, 92); x.fill();
    x.fillStyle = '#fff'; x.font = font(600, 40); x.fillText('twostrangerbd.parafree.app', 540, 1210);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const file = new File([blob], 'stranger-' + g.kind + '.png', { type: 'image/png' });
    const text = L().shareText(name(g.kind), bnNum(my ? my.pts : 0, lg));
    ga('result_shared', { game: g.kind });
    try { window.__strangerGameShare = { w: c.width, h: c.height, size: blob.size }; } catch (_) {}
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text }); } catch (_) {} return; }
    const u = URL.createObjectURL(blob), a = h('a', { href: u, download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  // ── frames from the server ──
  function onFrame(f) {
    if (f.t === 'game') {
      const prev = g; g = f.game;
      if (!g) { clearInterval(tm); hidePane(); return; }
      if (g.now) skew = g.now - Date.now();
      if (prev && prev.id !== g.id) { lastTurn = -1; howtoShown = false; minimised = false; pane.classList.remove('min'); if (prev.phase !== 'end' && prev.phase !== 'cancelled') {} }
      render();
    } else if (f.t === 'gdraw') {
      if (f.reset) { strokes = Array.isArray(f.strokes) ? f.strokes : []; redraw(); }
      else if (f.s) { strokes.push(f.s); seg(f.s); }
    } else if (f.t === 'gsys') {
      const fn = L().sys[f.k]; if (!fn) return;
      if (f.k === 'joined' && g && g.phase === 'lobby') return;   // the card shows the count
      const nums = f.k === 'pts' ? { pts: bnNum(f.pts, lang()), total: bnNum(f.total, lang()) } : {};
      list.sys(fn({ ...f, ...nums, g: name(f.game) }), '', 'sys-game' + (f.k === 'won' ? ' sys-won' : f.k === 'pts' ? ' sys-pts' : ''));
    } else if (f.t === 'gguess') {
      if (f.r === 'word' || f.r === 'bad') { pending.delete(f.id); toast(f.r === 'word' ? L().noWord : L().err.unavailable); return; }
      const body = pending.get(f.id); pending.delete(f.id);
      if (f.r === 'yes') list.sys(L().gotIt(f.word, bnNum(f.pts, lang())), '', 'sys-game sys-got');
      else if (f.r === 'close') list.sys(L().close(f.text || ''), '', 'sys-game sys-close');
      else if (body) sendChat(body, kind === 'g', f.id);   // a wrong guess is a normal chat line (groups: the server already sent it)
    } else if (f.t === 'game_err') toast((L().err || {})[f.code] || L().err.unavailable);
  }
  return {
    pane, onFrame,
    start(id) { send({ t: 'game', a: 'new', g: id }); ga('game_started', { game: id, chat_type: kind === 'g' ? 'group' : 'random' }); },
    sync() { send({ t: 'game', a: 'state' }); },
    /** the chat box: a guess goes to the game first; the drawer can't type the word */
    intercept(body) {
      if (g && g.kind === 'spy' && g.phase === 'clue' && g.cluer === myPub() && body && typeof body.text === 'string' && body.text.trim()) {
        send({ t: 'game', a: 'clue', text: body.text.slice(0, 30), id: Math.random().toString(36).slice(2, 10) }); return true;
      }
      if (!g || !body || typeof body.text !== 'string' || g.kind !== 'draw' || g.phase !== 'draw') return false;
      const p = mine(); if (!p) return false;
      if (g.word && (g.drawer === myPub() || p.guessed)) { const w = g.word.toLowerCase().replace(/\s+/g, ''); if (body.text.toLowerCase().replace(/\s+/g, '').includes(w)) { toast(L().noWord); return true; } return false; }
      const id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      pending.set(id, body); send({ t: 'game', a: 'guess', text: body.text, id });
      return true;
    },
    get active() { return !!g && !['end', 'cancelled'].includes(g.phase); },
    dispose() { clearInterval(tm); },
  };
}
