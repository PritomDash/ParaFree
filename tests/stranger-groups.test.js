// Groups 2.0 shared rules (stranger-core/groups.js): Bangla ↔ Banglish search, typo tolerance, slugs, tags, the name check,
// ranking (real numbers only), resting groups. The app's copy must be identical.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log('  ✅ ' + name); } else { fail++; console.log('  ❌ FAIL: ' + name); } };
(async () => {
  const G = await import(require('url').pathToFileURL(path.join(ROOT, 'stranger-core', 'groups.js')).href);
  ok('the app copy of groups.js is identical to stranger-core', fs.readFileSync(path.join(ROOT, 'stranger', 'js', 'groups.js'), 'utf8') === fs.readFileSync(path.join(ROOT, 'stranger-core', 'groups.js'), 'utf8'));
  const list = [{ title: 'আড্ডা', emoji: '☕', tags: ['bangla', 'fun'] }, { title: 'ক্রিকেট আড্ডা', emoji: '🏏', tags: ['cricket'] }, { title: 'Cricket fans', tags: ['cricket'] },
    { title: 'Study', vibe: 'HSC prep', tags: ['study'] }, { title: 'Gaming', emoji: '🎮' }, { title: 'রাত ৩টার ঘুমহীন গ্যাং', emoji: '🌙', tags: ['latenight'] }];
  const find = (q) => G.searchGroups(list, q).map((g) => g.title);
  for (const [q, want] of [['adda', 'আড্ডা'], ['আড্ডা', 'আড্ডা'], ['cricket', 'ক্রিকেট আড্ডা'], ['ক্রিকেট', 'Cricket fans'], ['kriket', 'ক্রিকেট আড্ডা'], ['crikcet', 'Cricket fans'], ['studdy', 'Study'], ['gmaing', 'Gaming'], ['🏏', 'ক্রিকেট আড্ডা'], ['ghumhin', 'রাত ৩টার ঘুমহীন গ্যাং'], ['hsc', 'Study']])
    ok(`search "${q}" finds "${want}"`, find(q).includes(want));
  ok('search "xyzzy" finds nothing', find('xyzzy').length === 0);
  ok('empty search returns nothing (the sections show instead)', find('   ').length === 0);
  ok('slug: Bangla is transliterated ("ক্রিকেট আড্ডা" → kriket-adda)', G.slugify('ক্রিকেট আড্ডা') === 'kriket-adda');
  ok('slug: emoji dropped, never empty', G.slugify('Single Pringles Association 🥲') === 'single-pringles-association' && G.slugify('🥲🥲') === 'group');
  ok('unique slugs for duplicate names', G.uniqueSlug('Cricket', (s) => ['cricket', 'cricket-2'].includes(s)) === 'cricket-3');
  ok('tags from the name (Bangla + cricket)', JSON.stringify(G.inferTags('ক্রিকেট আড্ডা')) === JSON.stringify(['bangla', 'fun', 'cricket']));
  ok('tags from a template', G.inferTags('Confession', '', 'confession').includes('fun'));
  for (const [t, r] of [['fuck off', 'language'], ['call 01712345678', 'phone'], ['join t.me/abc', 'link'], ['mail me a@b.co', 'email'], ['', 'empty']]) ok(`name check refuses "${t}" (${r})`, G.checkGroupText(t) === r);
  for (const t of ['ক্রিকেট আড্ডা', 'Late night', 'Confession', 'Single Pringles Association 🥲', 'রাত ৩টার ঘুমহীন গ্যাং 🌙']) ok(`name check allows "${t}"`, G.checkGroupText(t) === null);
  ok('emoji: one grapheme with a pictograph, flags + ZWJ sequences kept, text refused', G.cleanEmoji('🇧🇩') === '🇧🇩' && G.cleanEmoji('👨‍👩‍👧') === '👨‍👩‍👧' && G.cleanEmoji('ab') === '💬' && G.cleanEmoji('🔥🔥') === '💬');
  const now = Date.now();
  const tr = G.trending([{ title: 'busy', online: 5 }, { title: 'chatty', online: 0, msgs1h: 40 }, { title: 'empty', online: 0, msgs1h: 0 }]);
  ok('Trending: only groups with real activity, busiest first', tr.map((g) => g.title).join() === 'busy,chatty');
  ok('New: created in the last 7 days, newest first', G.newest([{ title: 'old', created: now - 8 * 86400000 }, { title: 'a', created: now - 3600000 }, { title: 'b', created: now - 60000 }], now).map((g) => g.title).join() === 'b,a');
  ok('chips: active / new / tag', G.filterGroups([{ online: 1, tags: ['fun'] }, { online: 0, tags: ['study'], created: now }], 'active').length === 1 && G.filterGroups([{ tags: ['study'] }, { tags: [] }], 'study').length === 1);
  ok('limits: 5 groups a day, hidden after 3 reports, rest after 7 quiet days, 5 pins', G.GROUP.createsPerDay === 5 && G.GROUP.reportsToHide === 3 && G.GROUP.archiveMs === 7 * 86400000 && G.GROUP.pinsMax === 5);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
