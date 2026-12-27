// Stranger — the emoji panel (Phase 0): search (English + Bangla words), recent (this device), categories, skin tones.
// The phone's own emoji font draws them (works on every phone that can show emoji). Only plain text is sent.
// Our stickers are the second tab of the same panel ("😊 Emoji | 🐱 Stickers").

// [category id, tab icon, English label, Bangla label, list]. Each list item: "emoji|keywords" (keywords: English + Banglish/Bangla).
// A trailing "*" on the emoji = it takes a skin tone.
const RAW = [
  ['smileys', '😊', 'Smileys', 'স্মাইলি', [
    '😀|grin happy hasi হাসি', '😃|smile happy hasi', '😄|smile laugh hasi', '😁|grin teeth', '😆|laugh xd haha', '😅|sweat nervous', '🤣|rofl lol haha moja', '😂|joy lol haha moja হাসি',
    '🙂|slight smile', '🙃|upside down', '😉|wink', '😊|blush shy lojja লজ্জা', '😇|angel innocent', '🥰|love hearts bhalobasha ভালোবাসা', '😍|heart eyes love', '🤩|star struck wow',
    '😘|kiss', '😗|kiss', '😚|kiss', '😙|kiss', '🥲|smile tear', '😋|yum tasty moja khabar', '😛|tongue', '😜|wink tongue crazy', '🤪|zany crazy pagol পাগল', '😝|tongue squint',
    '🤑|money taka', '🤗|hug', '🤭|oops giggle', '🤫|shh quiet chup', '🤔|think vabchi ভাবছি', '🤐|zip mouth', '🤨|raised eyebrow sus', '😐|neutral', '😑|expressionless',
    '😶|no mouth', '😏|smirk', '😒|unamused bored', '🙄|eye roll', '😬|grimace awkward', '😮‍💨|exhale relief', '🤥|lie liar mittha', '😌|relieved', '😔|pensive sad mon kharap',
    '😪|sleepy', '🤤|drool', '😴|sleep ghum ঘুম', '😷|mask sick', '🤒|fever sick osukh', '🤕|hurt', '🤢|nausea', '🤮|vomit', '🤧|sneeze cold', '🥵|hot gorom গরম', '🥶|cold thanda shit শীত',
    '🥴|woozy', '😵|dizzy', '🤯|mind blown', '🤠|cowboy', '🥳|party celebrate', '🥸|disguise', '😎|cool sunglasses', '🤓|nerd study', '🧐|monocle', '😕|confused', '😟|worried tension',
    '🙁|frown', '😮|wow open mouth', '😯|hushed', '😲|astonished', '😳|flushed shocked', '🥺|pleading please plz', '😦|frown open', '😧|anguish', '😨|fear voy ভয়', '😰|anxious', '😥|sad relieved',
    '😢|cry kanna কান্না', '😭|sob crying kanna', '😱|scream', '😖|confounded', '😣|persevere', '😞|disappointed', '😓|sweat', '😩|weary tired', '😫|tired', '🥱|yawn bored',
    '😤|triumph huff', '😡|angry rag রাগ', '😠|angry mad rag', '🤬|cursing', '😈|devil', '👿|imp', '💀|skull dead', '☠️|skull crossbones', '💩|poop', '🤡|clown', '👻|ghost bhoot ভূত', '👽|alien', '🤖|robot',
    '😺|cat smile', '😸|cat grin', '😹|cat joy', '😻|cat love', '😼|cat smirk', '😽|cat kiss', '🙀|cat weary', '😿|cat cry', '😾|cat angry',
    '🙈|see no evil lojja', '🙉|hear no evil', '🙊|speak no evil', '💋|kiss mark', '💌|love letter', '💘|heart arrow', '💝|heart gift', '💖|sparkle heart', '💗|growing heart', '💓|beating heart',
    '💞|revolving hearts', '💕|two hearts', '💟|heart decoration', '❣️|heart exclamation', '💔|broken heart breakup', '❤️‍🔥|heart fire', '❤️|red heart love', '🧡|orange heart', '💛|yellow heart', '💚|green heart',
    '💙|blue heart', '💜|purple heart', '🤎|brown heart', '🖤|black heart', '🤍|white heart', '💯|hundred 100', '💢|anger', '💥|boom', '💫|dizzy star', '💦|sweat drops', '💨|dash', '🕳️|hole',
    '💬|speech chat kotha', '🗨️|speech', '💭|thought', '💤|zzz sleep']],
  ['people', '👋', 'People', 'মানুষ', [
    '👋*|wave hi hello salam', '🤚*|raised back hand', '🖐️*|hand fingers', '✋*|raised hand stop', '🖖*|vulcan', '👌*|ok perfect', '🤌*|pinched fingers', '🤏*|pinch little', '✌️*|victory peace',
    '🤞*|fingers crossed luck', '🤟*|love you', '🤘*|rock', '🤙*|call me', '👈*|left', '👉*|right', '👆*|up', '🖕*|middle finger', '👇*|down', '☝️*|index up', '👍*|thumbs up like ok thik ache',
    '👎*|thumbs down dislike', '✊*|fist', '👊*|punch', '🤛*|left fist', '🤜*|right fist', '👏*|clap haততালি তালি', '🙌*|raise hands yay', '👐*|open hands', '🤲*|palms dua দোয়া', '🤝|handshake deal bondhu',
    '🙏*|pray please thanks dhonnobad ধন্যবাদ', '✍️*|write', '💅*|nail', '🤳*|selfie', '💪*|muscle strong', '🦾|mech arm', '👂*|ear', '👃*|nose', '🧠|brain', '👀|eyes look dekho', '👁️|eye', '👅|tongue', '👄|mouth',
    '👶*|baby', '🧒*|child', '👦*|boy chele', '👧*|girl meye', '🧑*|person', '👱*|blond', '👨*|man', '🧔*|beard', '👩*|woman', '🧓*|older', '👴*|old man', '👵*|old woman', '🙍*|frown person',
    '🙎*|pout', '🙅*|no gesture', '🙆*|ok gesture', '💁*|tipping hand', '🙋*|raising hand', '🧏*|deaf', '🙇*|bow sorry', '🤦*|facepalm', '🤷*|shrug jani na জানি না', '🧑‍🎓*|student chhatro', '🧑‍🏫*|teacher',
    '🧑‍💻*|coder laptop', '🧑‍🍳*|cook', '🧑‍🌾*|farmer krishok', '👮*|police', '💂*|guard', '👷*|worker', '🤴*|prince', '👸*|princess', '👳*|turban', '🧕*|headscarf hijab', '🤵*|tuxedo', '👰*|bride biye বিয়ে',
    '🤰*|pregnant', '🎅*|santa', '🦸*|superhero', '🦹*|villain', '🧙*|mage', '🧚*|fairy pori', '🧛*|vampire', '🧜*|merperson', '🧞|genie', '🧟|zombie', '💆*|massage', '💇*|haircut', '🚶*|walk',
    '🏃*|run dour', '💃*|dance nach নাচ', '🕺*|dance', '👯|party dancers', '🧘*|yoga', '🛌*|sleep bed', '👭|women friends', '👫|couple', '👬|men friends', '💏|kiss couple', '💑|couple heart', '👪|family poribar']],
  ['nature', '🐱', 'Animals & nature', 'প্রাণী ও প্রকৃতি', [
    '🐶|dog kukur', '🐱|cat biral বিড়াল', '🐭|mouse', '🐹|hamster', '🐰|rabbit', '🦊|fox', '🐻|bear', '🐼|panda', '🐨|koala', '🐯|tiger bagh বাঘ', '🦁|lion singho', '🐮|cow goru গরু', '🐷|pig',
    '🐸|frog bang', '🐵|monkey', '🐔|chicken murgi', '🐧|penguin', '🐦|bird pakhi পাখি', '🐤|chick', '🦆|duck has', '🦅|eagle', '🦉|owl pecha', '🦇|bat', '🐺|wolf', '🐴|horse', '🦄|unicorn', '🐝|bee',
    '🐛|bug', '🦋|butterfly projapoti', '🐌|snail', '🐞|ladybug', '🐜|ant', '🦟|mosquito mosha মশা', '🐢|turtle', '🐍|snake shap', '🦎|lizard', '🐙|octopus', '🦑|squid', '🦐|shrimp chingri', '🦀|crab kakra',
    '🐡|blowfish', '🐠|fish', '🐟|fish mach মাছ', '🐬|dolphin', '🐳|whale', '🐊|crocodile kumir', '🐘|elephant hati', '🦒|giraffe', '🐫|camel', '🐐|goat chagol', '🐑|sheep', '🐈|cat', '🐓|rooster',
    '🌵|cactus', '🎄|tree christmas', '🌲|tree', '🌳|tree gach গাছ', '🌴|palm', '🌱|seedling', '🌿|herb', '☘️|shamrock', '🍀|clover luck', '🍁|leaf', '🍂|leaves', '🌾|rice dhan ধান', '🌺|flower ful ফুল',
    '🌻|sunflower', '🌹|rose golap গোলাপ', '🥀|wilted rose', '🌷|tulip', '🌼|blossom', '🌸|cherry blossom', '💐|bouquet', '🍄|mushroom', '🌰|chestnut', '🌍|earth world', '🌙|moon chand চাঁদ রাত',
    '🌕|full moon', '🌑|new moon', '⭐|star tara', '🌟|glowing star', '✨|sparkles', '⚡|zap', '🔥|fire agun আগুন lit', '🌈|rainbow', '☀️|sun rod রোদ', '⛅|cloud sun', '☁️|cloud megh', '🌧️|rain brishti বৃষ্টি',
    '⛈️|storm jhor ঝড়', '❄️|snow', '☃️|snowman', '🌊|wave sea nodi', '💧|drop', '☔|umbrella rain']],
  ['food', '🍔', 'Food & drink', 'খাবার', [
    '🍏|apple', '🍎|apple red', '🍐|pear', '🍊|orange komola', '🍋|lemon lebu', '🍌|banana kola', '🍉|watermelon tormuj', '🍇|grapes', '🍓|strawberry', '🍒|cherry', '🍑|peach', '🥭|mango aam আম',
    '🍍|pineapple anaros', '🥥|coconut daab narkel', '🥝|kiwi', '🍅|tomato', '🍆|eggplant begun', '🥑|avocado', '🥦|broccoli', '🥬|greens shak', '🥒|cucumber shosha', '🌶️|chili morich ঝাল', '🌽|corn vutta',
    '🥕|carrot gajor', '🧄|garlic roshun', '🧅|onion peyaj পেঁয়াজ', '🥔|potato alu আলু', '🍠|sweet potato', '🥐|croissant', '🍞|bread pauruti', '🧀|cheese', '🥚|egg dim ডিম', '🍳|fry egg', '🥞|pancake',
    '🥓|bacon', '🍗|chicken leg', '🍖|meat mangsho', '🌭|hotdog', '🍔|burger', '🍟|fries', '🍕|pizza', '🥪|sandwich', '🌮|taco', '🌯|burrito', '🥗|salad', '🍝|pasta', '🍜|noodles ramen', '🍲|stew curry torkari',
    '🍛|curry rice bhat ভাত biriyani বিরিয়ানি', '🍣|sushi', '🍱|bento', '🥟|dumpling momo', '🍤|fried shrimp', '🍙|rice ball', '🍚|rice bhat', '🍘|cracker', '🍢|oden', '🍡|dango', '🍧|shaved ice', '🍨|ice cream',
    '🍦|softserve', '🥧|pie', '🧁|cupcake', '🍰|cake', '🎂|birthday cake jonmodin জন্মদিন', '🍮|custard', '🍭|lollipop', '🍬|candy', '🍫|chocolate', '🍿|popcorn', '🍩|donut', '🍪|cookie biscuit', '🥜|peanut badam',
    '🍯|honey modhu', '🥛|milk dudh দুধ', '☕|tea coffee cha চা', '🍵|tea cha', '🧋|bubble tea', '🥤|cup drink', '🧃|juice', '🧊|ice', '🥢|chopsticks', '🍽️|plate', '🍴|fork', '🥄|spoon']],
  ['activity', '⚽', 'Activities', 'খেলা ও মজা', [
    '⚽|football soccer', '🏀|basketball', '🏈|american football', '⚾|baseball', '🎾|tennis', '🏐|volleyball', '🏉|rugby', '🥏|frisbee', '🎱|8ball', '🏓|ping pong', '🏸|badminton', '🏏|cricket ক্রিকেট',
    '🏑|hockey', '🥅|goal', '⛳|golf', '🏹|bow', '🎣|fishing', '🥊|boxing', '🥋|martial arts', '⛸️|skate', '🎿|ski', '🏆|trophy win', '🥇|gold medal first', '🥈|silver second', '🥉|bronze third', '🏅|medal',
    '🎖️|military medal', '🎗️|ribbon', '🎫|ticket', '🎟️|admission', '🎪|circus', '🎭|theatre drama', '🎨|art', '🎬|movie cinema clapper', '🎤|mic gaan গান', '🎧|headphone music', '🎼|score', '🎹|piano', '🥁|drum',
    '🎷|sax', '🎺|trumpet', '🎸|guitar', '🎻|violin', '🎲|dice ludo', '♟️|chess', '🎯|target', '🎳|bowling', '🎮|game gaming', '🕹️|joystick', '🧩|puzzle', '🎉|party tada', '🎊|confetti', '🎈|balloon',
    '🎁|gift upohar', '🎀|ribbon', '🪁|kite ghuri ঘুড়ি', '🎆|fireworks', '🎇|sparkler', '🧨|firecracker']],
  ['travel', '🚗', 'Travel & places', 'জায়গা', [
    '🚗|car gari', '🚕|taxi', '🚙|suv', '🚌|bus', '🚎|trolleybus', '🏎️|race car', '🚓|police car', '🚑|ambulance', '🚒|fire engine', '🚐|minibus', '🛻|pickup', '🚚|truck', '🛵|scooter', '🏍️|motorbike bike',
    '🚲|bicycle cycle', '🛺|auto rickshaw cng', '🚨|siren', '🚆|train rail', '🚇|metro', '🚊|tram', '✈️|plane biman', '🚀|rocket', '🛸|ufo', '🚁|helicopter', '⛵|sailboat', '🚤|speedboat', '🛳️|ship', '⛴️|ferry launch লঞ্চ',
    '🚢|ship jahaj', '⚓|anchor', '🗺️|map', '🧭|compass', '🏔️|mountain', '⛰️|mountain pahar', '🏕️|camping', '🏖️|beach cox', '🏝️|island', '🏜️|desert', '🏠|house bari বাড়ি', '🏡|home garden', '🏢|office',
    '🏥|hospital', '🏦|bank', '🏨|hotel', '🏫|school', '🏛️|building', '🕌|mosque', '🛕|temple mondir', '⛪|church', '🌃|night city', '🌆|city dusk', '🌇|sunset', '🌉|bridge', '🎡|ferris wheel', '🎢|roller coaster', '⛲|fountain']],
  ['objects', '💡', 'Objects', 'জিনিস', [
    '⌚|watch', '📱|phone mobile', '💻|laptop', '⌨️|keyboard', '🖥️|computer', '🖨️|printer', '🖱️|mouse', '💾|floppy', '💿|cd', '📷|camera', '📸|camera flash', '🎥|video camera', '📺|tv', '📻|radio',
    '⏰|alarm', '⌛|hourglass', '📡|satellite', '🔋|battery charge', '🔌|plug', '💡|idea bulb', '🔦|torch', '🕯️|candle', '💸|money flying', '💵|dollar', '💰|money bag taka', '💳|card', '💎|gem diamond',
    '🔧|wrench', '🔨|hammer', '🔩|bolt', '⚙️|gear', '🔫|water pistol', '💣|bomb', '🔪|knife', '🛡️|shield', '🔮|crystal ball', '💊|pill medicine osud', '💉|injection', '🧪|test tube', '🌡️|thermometer',
    '🧹|broom', '🧺|basket', '🧻|tissue', '🚽|toilet', '🛁|bath', '🔑|key chabi', '🗝️|old key', '🚪|door', '🛋️|sofa', '🛏️|bed', '🧸|teddy', '🖼️|picture', '🛍️|shopping', '🛒|cart', '🎓|graduation', '📚|books boi বই',
    '📖|book', '📝|memo note', '✏️|pencil', '🖊️|pen', '📌|pin', '📎|clip', '✂️|scissors', '📅|calendar', '📈|chart up', '📉|chart down', '📊|bar chart', '📋|clipboard', '🔒|lock', '🔓|unlock', '🔔|bell', '🔕|bell off',
    '📣|megaphone', '📢|loudspeaker', '💌|letter', '📦|package', '✉️|envelope', '📮|postbox', '🏷️|tag', '🪔|diya lamp prodip']],
  ['symbols', '❤️', 'Symbols', 'চিহ্ন', [
    '✅|check yes done', '☑️|ballot check', '✔️|check', '❌|cross no', '❎|cross box', '➕|plus', '➖|minus', '➗|divide', '✖️|multiply', '❓|question proshno', '❔|question white', '❗|exclamation', '❕|exclamation white',
    '‼️|double exclamation', '⁉️|interrobang', '💲|dollar sign', '♻️|recycle', '⚠️|warning', '🚫|prohibited no', '⛔|no entry', '🔞|18 plus adult', '📵|no phones', '🆗|ok button', '🆕|new', '🆓|free', '🆒|cool',
    '🆙|up', '🔝|top', '🔜|soon', '🔙|back', '▶️|play', '⏸️|pause', '⏹️|stop', '⏺️|record', '⏭️|next', '🔁|repeat', '🔀|shuffle', '🔼|up', '🔽|down', '➡️|right arrow', '⬅️|left arrow', '⬆️|up arrow', '⬇️|down arrow',
    '↩️|reply', '🔃|refresh', '🔴|red circle', '🟢|green circle online', '🟡|yellow circle', '🔵|blue circle', '🟣|purple circle', '⚫|black circle', '⚪|white circle', '🟥|red square', '🟩|green square',
    '🔶|orange diamond', '🔷|blue diamond', '♾️|infinity', '☮️|peace', '☯️|yin yang', '🕉️|om', '☪️|star crescent', '✡️|star of david', '✝️|cross', '🔯|six pointed star', '🎵|music note', '🎶|notes',
    '〰️|wavy', '©️|copyright', '®️|registered', '™️|trademark', '#️⃣|hash', '*️⃣|asterisk', '0️⃣|zero', '1️⃣|one', '2️⃣|two', '3️⃣|three', '4️⃣|four', '5️⃣|five', '6️⃣|six', '7️⃣|seven', '8️⃣|eight', '9️⃣|nine', '🔟|ten']],
  ['flags', '🇧🇩', 'Flags', 'পতাকা', [
    '🇧🇩|bangladesh bd বাংলাদেশ', '🇮🇳|india', '🇵🇰|pakistan', '🇳🇵|nepal', '🇱🇰|sri lanka', '🇸🇦|saudi', '🇦🇪|uae dubai', '🇶🇦|qatar', '🇰🇼|kuwait', '🇴🇲|oman', '🇲🇾|malaysia', '🇸🇬|singapore',
    '🇬🇧|uk london', '🇺🇸|usa america', '🇨🇦|canada', '🇦🇺|australia', '🇮🇹|italy', '🇯🇵|japan', '🇰🇷|korea', '🇩🇪|germany', '🇫🇷|france', '🇧🇷|brazil', '🇦🇷|argentina', '🇹🇷|turkey', '🏳️|white flag',
    '🏴|black flag', '🏁|checkered', '🚩|red flag', '🏳️‍🌈|rainbow flag']],
];
const TONES = ['', '🏻', '🏼', '🏽', '🏾', '🏿'];
export const CATEGORIES = RAW.map(([id, icon, en, bn, list]) => ({ id, icon, en, bn, items: list.map((s) => { const [e, k] = s.split('|'); const tone = e.endsWith('*'); return { e: tone ? e.slice(0, -1) : e, k: (k || '').toLowerCase(), tone }; }) }));
const ALL = CATEGORIES.flatMap((c) => c.items);

/** the emoji with a skin tone added (only for emoji that take one; ZWJ sequences get it on the first person) */
export function withTone(item, tone) {
  if (!item.tone || !tone) return item.e;
  const chars = [...item.e.replace(/\ufe0f/g, '')];
  return chars[0] + tone + chars.slice(1).join('');
}
/** search: English / Banglish / Bangla words, prefix match on any keyword */
export function searchEmoji(q, limit = 60) {
  const s = String(q || '').trim().toLowerCase();
  if (!s) return [];
  const out = [];
  for (const it of ALL) { if (it.k.split(/\s+/).some((w) => w.startsWith(s)) || it.k.includes(s)) { out.push(it); if (out.length >= limit) break; } }
  return out;
}
const RKEY = 'stranger_emoji_recent', TKEY = 'stranger_emoji_tone';
export const recentEmoji = { get() { try { const v = JSON.parse(localStorage.getItem(RKEY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 24) : []; } catch (_) { return []; } },
  add(e) { try { localStorage.setItem(RKEY, JSON.stringify([e, ...this.get().filter((x) => x !== e)].slice(0, 24))); } catch (_) {} } };
export const skinTone = { get() { try { const t = localStorage.getItem(TKEY) || ''; return TONES.includes(t) ? t : ''; } catch (_) { return ''; } }, set(t) { try { localStorage.setItem(TKEY, TONES.includes(t) ? t : ''); } catch (_) {} }, all: TONES };
