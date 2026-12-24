'use strict';
// Stranger Mask IDs (static + pure checks, no network): the app's avatars / colours match the server's lists, every
// avatar draws, names follow the rules (3–20, filters like messages), Mask IDs parse. Run: node tests/stranger-masks.test.js
const path = require('path');
const { pathToFileURL } = require('url');
let passed = 0, failed = 0;
const assert = (label, cond, detail = '') => { if (cond) { console.log(`  ✅ ${label}`); passed++; } else { console.log(`  ❌ FAIL: ${label}${detail ? ' — ' + detail : ''}`); failed++; } };
const imp = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);
(async () => {
  const core = await imp('stranger-core/masks.js'), app = await imp('stranger/js/avatars.js');
  assert('40+ built-in avatars', core.AVATAR_IDS.length >= 40, String(core.AVATAR_IDS.length));
  assert('app avatars = server avatars (same ids, same order)', JSON.stringify(app.AVATARS) === JSON.stringify(core.AVATAR_IDS));
  assert('app colours = server colours', JSON.stringify(app.COLORS) === JSON.stringify(core.COLORS));
  assert('dancing-cat avatars included', core.AVATAR_IDS.filter((a) => a.startsWith('cat-dance')).length >= 3);
  const bad = app.AVATARS.filter((id) => { const svg = app.avatarSvg(id, 3, 40); return !/^<svg[^>]+viewBox="0 0 40 40"/.test(svg) || /<image|href=|https?:/.test(svg); });
  assert('every avatar is our own inline SVG (no images, no links)', bad.length === 0, bad.join(', '));
  for (const [name, ok, code] of [['SilentTiger', true], ['নীলবাঘ', true], ['Blue_Mango7', true], ['ab', false, 'mask_length'], ['A'.repeat(21), false, 'mask_length'],
    ['Silent Tiger', true], ['x@y', false, 'mask_chars'], ['call01712345678', false, 'mask_digits'], ['BigFuckFan', false, 'mask_language'], ['wwwexamplecom', true]]) {
    const r = core.cleanMaskName(name);
    assert(`name "${name}" → ${ok ? 'ok' : code}`, r.ok === ok && (ok || r.code === code), JSON.stringify(r));
  }
  assert('Mask ID parses (any case, spaces around #)', JSON.stringify(core.parseMaskId('silenttiger # 4821')) === JSON.stringify({ name: 'silenttiger', num: 4821 }) && core.parseMaskId('Silent#48') === null);
  const m = core.randomMask('en', () => 0.5), mb = core.randomMask('bn', () => 0.1);
  assert('random English and Bangla names', /^[A-Z][a-z]+[A-Z][a-z]+$/.test(m.name) && /[ঀ-৿]/.test(mb.name) && core.cleanMaskName(m.name).ok && core.cleanMaskName(mb.name).ok);
  assert('every word-list name passes the filters', (() => { for (let i = 0; i < 400; i++) { const r = core.randomMask(i % 2 ? 'bn' : 'en'); if (!core.cleanMaskName(r.name).ok) return false; } return true; })());
  assert('3 name changes a day', core.renamesLeft([Date.now() - 1000, Date.now() - 2000]) === 1 && core.renamesLeft([Date.now() - 25 * 3600 * 1000]) === 3);
  assert('bio: up to 60 characters, trimmed, one line', core.cleanBio('  hi   there ' + String.fromCharCode(10) + ' friend ').bio === 'hi there friend' && core.cleanBio('x'.repeat(61)).code === 'bio_length' && core.cleanBio('').ok);
  assert('bio: same filters as messages (no contacts, no slurs)', core.cleanBio('add me on insta @someone').code === 'mask_contact' && core.cleanBio('call 01712345678').code === 'mask_contact' && core.cleanBio('fuck you').code === 'mask_language' && core.cleanBio('I like tea and rain ☔').ok);
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
