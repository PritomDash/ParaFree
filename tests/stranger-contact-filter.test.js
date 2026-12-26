'use strict';
// Contact-sharing filter v2 (Dec 2026, after a false positive on a message about groups): 200+ normal chat messages MUST be
// sent and 50 real contact-sharing messages MUST be blocked (tests/stranger-contact-corpus.js) — the build fails if any
// normal message is blocked. No cooldown exists any more; a blocked message says what matched; our own links always pass.
// The app's copy must be byte-identical to stranger-core (it runs on the sender's device before sending).
const fs = require('node:fs'), path = require('node:path');
const { pathToFileURL } = require('node:url');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (name, c, extra = '') => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + name + (extra ? ' — ' + extra : '')); } };
(async () => {
  const CF = await import(pathToFileURL(path.join(ROOT, 'stranger-core', 'contact-filter.js')).href);
  const F = await import(pathToFileURL(path.join(ROOT, 'stranger-core', 'filters.js')).href);
  const { NORMAL, CONTACT } = require('./stranger-contact-corpus.js');
  ok(`corpus: at least 200 normal + 50 contact messages (${NORMAL.length} + ${CONTACT.length})`, NORMAL.length >= 200 && CONTACT.length >= 50);
  for (const m of NORMAL) { const r = CF.contactMatch(m); ok(`normal message is sent: ${m}`, r === null, r ? `${r.rule}: “${r.match}”` : ''); }
  for (const m of CONTACT) ok(`contact sharing is blocked: ${m}`, CF.contactMatch(m) !== null);
  // today's bug: a sentence ending with "." before a word that is also a domain ending was read as a link
  for (const m of ['group e asho. link pathacchi', 'amar group e join koro. link dicchi', 'join koro. app e group ache', 'ekta group khulsi. me ar tumi', 'group er link ta copy koro. chat e dao', 'Stranger e group ache. to join koro'])
    ok(`regression (rule "link": word + ". " + domain-ending word): ${m}`, CF.contactBlock(m) === null);
  // our own links always pass, in any chat
  for (const m of ['https://stranger.parafree.app/g/kriket-adda?ref=r0a1b2c3d4e5f', 'stranger.parafree.app/j/ab12cd34', 'stranger.parafree.app/i/SilentTiger-4821', 'https://parafree.app/cv-builder.html', 'www.parafree.app'])
    ok(`our own link passes: ${m}`, CF.contactBlock(m) === null);
  ok('…but another link next to ours is still caught', CF.contactBlock('stranger.parafree.app/g/x and also mysite.com') === 'link');
  // the matched part is reported (shown to the sender) with the rule
  const m1 = CF.contactMatch('call me 01712345678 ok');
  ok('a block says what matched + which rule', m1 && m1.reason === 'phone' && m1.match === '01712345678' && m1.rule === 'phone', JSON.stringify(m1));
  ok('"This is wrong? Tell us" sends the rule + the match with every digit masked (never the message)', JSON.stringify(CF.feedbackPattern(m1)) === JSON.stringify({ rule: 'phone', match: '###########' }));
  ok('every rule name is known to the feedback endpoint', ['email', 'link', 'phone', 'at_handle', 'app_intent', 'my_app', 'ask_contact', 'app_near_handle', 'spaced_app'].every((r) => CF.CONTACT_RULES.includes(r)));
  // phone numbers: 10+ digits or a BD mobile; never dates, times, prices, years, short numbers
  for (const m of ['0171 234 5678', '(0171) 234.5678', '+880 1712 345678', '০১৭১ ২৩৪ ৫৬৭৮', '+91 98765 43210']) ok(`phone: ${m}`, CF.contactBlock(m) === 'phone');
  for (const m of ['call 12345678', '017 12 34', '26.12.2026 to 31.12.2026', '2025 2026', '10:30 to 11:45', 'price 1,25,000 taka', '12345 steps today']) ok(`not a phone number: ${m}`, CF.contactBlock(m) === null);
  // short tokens only with contact intent
  for (const m of ['ig', 'fb', 'wp', 'tg', 'id', 'sc', 'snap', 'imo', 'whatsapp?', 'telegram', 'ফেসবুক', 'big', 'wpm', 'id card', 'figma']) ok(`alone is fine: ${m}`, CF.contactBlock(m) === null);
  for (const m of ['amar ig', 'id dao', 'ig te aso', 'wp number', 'ইনস্টা দাও', 'fb id', 'amar id', 'number dao']) ok(`with contact intent it blocks: ${m}`, CF.contactBlock(m) === 'handle');
  // no penalty: the server check is the same every time (no "contact_wait", no strikes)
  const st = {};
  const r = [1, 2, 3, 4].map(() => F.checkMessage('my number 01712345678', { strikes: st }));
  ok('no cooldown: four blocked tries all say "phone", and a normal message right after is fine', r.every((x) => x === 'phone') && F.checkMessage('hello', { strikes: st }) === null, r.join());
  ok('contact_wait / cooldown constants are gone', !('CONTACT_COOLDOWN_MS' in CF) && !('CONTACT_STRIKES' in CF));
  ok('the app copy of filters.js is identical to stranger-core (abuse filter on the device for encrypted chats)', fs.readFileSync(path.join(ROOT, 'stranger', 'js', 'filters.js'), 'utf8') === fs.readFileSync(path.join(ROOT, 'stranger-core', 'filters.js'), 'utf8'));
  ok('the app copy is identical to stranger-core', fs.readFileSync(path.join(ROOT, 'stranger', 'js', 'contact-filter.js'), 'utf8') === fs.readFileSync(path.join(ROOT, 'stranger-core', 'contact-filter.js'), 'utf8'));
  console.log(`${pass} passed, ${fail} failed`);
  if (fail) process.exit(1);
})();
