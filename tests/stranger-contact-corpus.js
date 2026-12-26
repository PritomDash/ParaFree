// Contact-filter corpus (Dec 2026): 200 normal chat messages that MUST be sent, 50 real contact-sharing messages that MUST
// be blocked. Bangla, Banglish and English, the way people actually type. The build fails if any normal one is blocked.
exports.NORMAL = [
  // groups, links to our own site, invites (must work in every chat)
  'group e aso', 'ei group ta moja', 'link ta dao group er', 'amar group e join koro. link dicchi', 'group e asho. link pathacchi', 'join koro. app e group ache',
  'stranger.parafree.app/g/kriket-adda', 'https://stranger.parafree.app/g/rat-3tar-ghumhin-gyang?ref=r1a2b3c4d5e6f', 'stranger.parafree.app/j/ab12cd34', 'parafree.app e cv banai',
  'Join this anonymous group — no name needed 😄 👉 https://stranger.parafree.app/g/adda?ref=r0a1b2c3d4e5f', 'এই বেনামি গ্রুপে চলে আসো, নাম লাগে না 😄 👉 https://stranger.parafree.app/j/abc12345',
  'ekta group khulsi. me ar tumi', 'group er link ta copy koro. chat e dao', 'amar group ase. in koro', 'Stranger e group ache. to join koro', 'group link ta pathai dibo?',
  'গ্রুপে আসো', 'গ্রুপের লিংক দিচ্ছি', 'join', 'link', 'group', 'গ্রুপ', 'লিংক', 'join korbo?', 'link dao', 'link ta kaj kortese na', 'group ta kothay paibo', 'public group naki private?',
  'ei group er admin ke?', 'group e 20 jon ase', 'notun group khullam: cricket adda', 'group ta kal theke chupchap', 'invite link ta reset koro', 'tomar group er nam ki',
  'ami group theke ber hoye gelam', 'group er rules porecho?', 'link e click korle direct join', 'join kore felo, moja hobe',
  // short tokens that are NOT contact sharing
  'id card', 'my id card harai gese', 'amar id card renew korte hobe', 'student id card lagbe', 'fb te post dekhlam', 'fb te ekta video viral', 'insta te reels dekhi shudhu',
  'big', 'wpm', 'typing speed 80 wpm', 'that is a big deal', 'igloo', 'imogen is a name', 'scene ta joss', 'snapshot nilam', 'oh snap', 'signal kharap', 'bad signal here',
  'ami fb use kori na', 'whatsapp e onek group thake', 'telegram e movie pawa jay', 'tiktok e onek bhul info', 'facebook ekhon boring', 'imo diye ammu ke call dei',
  'wp update ashse', 'ig er algorithm bujhi na', 'messenger e lag kore', 'discord e gaming server ase', 'snapchat filters are funny', 'viber ekhon keu use kore na',
  'id dekhaise gate e', 'ami ID number mukhosto pari na', 'tg means telegram, right?', 'sc mane science?',
  // numbers that are not phone numbers
  "I'm 22", 'ami 19', 'bayosh 24', '100 taka', '1500 taka dam', 'price 2,500 taka', 'rs 15000', '৫০০ টাকা', '২০২৬ সালে', '2026 is almost over', 'class 10 e pori',
  'meeting 10:30 e', 'time 12:45', 'ghum theke uthlam 11.30 e', '26.12.2026', '2026-12-26', '26/12/2026 tarikh', '1999 te jonmo', 'from 2020 to 2026', 'roll 25', 'room 304',
  'score 287/5', 'bangladesh 250 run korbe', 'pass rate 87.5%', 'CGPA 3.75', '5 ta assignment baki', '2 ghonta pore', '৩ দিন ধরে', '১০ মিনিট', 'eta 4k video',
  'year 2025 and 2026', 'top 10 movies', 'iphone 15 pro max', 'win 11 install korlam', 'ps5 kinbo', 'temperature 18 degree', 'dhaka 32 degree', 'match 7:30 pm',
  // everyday Banglish / Bangla / English chat
  'hi', 'hello', 'kemon acho?', 'valo achi tumi?', 'ki koro', 'kothay thako', 'dhaka', 'chittagong theke', 'ami student', 'job kori', 'tumi ki koro?', 'ajke onek gorom',
  'khaicho?', 'ghum ashche na', 'ratre ghumai na', 'movie suggest koro', 'kon series dekho?', 'money heist dekhsi', 'cricket dekho?', 'tamim retire korlo', 'shakib er khela',
  'gaan sono?', 'arijit er gaan valo lage', 'coke studio bangla', 'exam kobe?', 'hsc dibo', 'admission prep cholche', 'versity te pori', 'cse porchi', 'physics kothin',
  'math e help lagbe', 'kal porikkha', 'pass korsi!', 'fail korsi :(', 'ami bored', 'kotha bolo', 'tomar hobby ki', 'ami chobi aki', 'travel korte valo lage', "cox's bazar gesi",
  'sajek jabo', 'biryani khete chai', 'fuchka na chotpoti?', 'cha khabo', 'rain hocche ekhane', 'eta joss chilo', 'haha', 'lol', 'hahaha moja',
  'ki bolo eta', 'sotti?', 'jani na', 'thik ache', 'accha', 'bye', 'pore kotha hobe', 'valo theko', 'good night', 'shuvo ratri', 'আসসালামু আলাইকুম', 'কেমন আছো?',
  'ভালো আছি', 'তুমি কী করো?', 'আমি ছাত্র', 'ঢাকায় থাকি', 'আজকে খুব গরম', 'চা খাবো', 'বৃষ্টি হচ্ছে', 'মুভি দেখবো', 'কোন গান শুনো?', 'পরীক্ষা কবে?', 'রাতে ঘুম আসে না',
  'how are you', 'where are you from', 'what do you do', 'i love music', 'any movie recs?', 'i am from sylhet', 'lets talk about books', 'what is your favourite food',
  'i study engineering', 'nice to meet you', 'this app is cool', 'how does this work', 'are you a bot?', 'no im human lol', 'i just joined', 'is anyone here', 'good morning',
  'tell me a joke', 'my cat is sleeping', 'can we be friends here?', 'add friend button kothay', 'friend request pathalam', 'mask name ta funny',
  'the dot com era', 'dot dot dot', 'i like the app store design', 'he is in. we start now', 'it is me. who else', 'go to. the store', 'ok. chat later',
];
exports.CONTACT = [
  '01712345678', '০১৭১২৩৪৫৬৭৮', '+8801712345678', '8801812345678', '017 1234 5678', '017-1234-5678', '+880 1912 345678', 'amar number 01912345678', 'call me 01555123456',
  'zero one seven one two three four five six seven eight', 'whatsapp 01712345678', '+44 7911 123456', '+1 415 555 2671',
  'wa.me/8801712345678', 't.me/sakib22', 'instagram.com/sakib_22', 'fb.com/sakib.ahmed', 'www.example.com', 'https://bit.ly/abc123', 'example.com', 'mysite.xyz e aso',
  'google dot com', 'abc[.]com', 'sakib@gmail.com', 'sakib (at) gmail (dot) com', 'mail me at rafi.22@yahoo.com',
  '@sakib_22', 'insta: @rafi.ahmed', 'amar ig sakib_22', 'ig te aso', 'wp number dao', 'fb id dao', 'id dao', 'number den', 'নাম্বার দাও', 'আমার ফেসবুক আইডি দিচ্ছি',
  'amar wp', 'my ig', 'imo te knock dio', 'telegram e add koro', 'snap id?', 'ig username ki?', 'whatsapp e aso', 'add me on insta', 'knock koro fb te',
  'w h a t s a p p e aso', 'i.n.s.t.a.g.r.a.m', 'ig sakib22', 'tg @rafi_dev', 'amar id deo? na, amar id: rafi99',
];
