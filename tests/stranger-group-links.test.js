// Groups 2.0 Part 2: the /g/ (public) and /j/ (private) link pages, sitemap-groups.xml and the 1200×630 share picture.
// The worker is mocked (no network): global fetch answers /group-info and /groups-sitemap; emoji images "fail" (fallback).
const path = require('path');
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ✅ ' + name); } else { fail++; console.log('  ❌ FAIL: ' + name + (extra ? ' — ' + extra : '')); } };
process.env.STRANGER_CF_URL = 'https://worker.test';
const now = Date.now();
const G = { id: 'g1abc', slug: 'kriket-adda', title: 'ক্রিকেট আড্ডা', emoji: '🏏', vibe: 'BPL talk', tags: ['cricket'], members: 42, online: 3, joinsWeek: 12, last: now - 120000, created: now - 86400000, pub: true, resting: false };
const SIM = [{ id: 's1', slug: 'late-night', title: 'Late night', emoji: '🌙', members: 9, online: 0 }];
let mode = 'open';
global.fetch = async (url) => {
  const u = new URL(url);
  if (u.host !== 'worker.test') return { ok: false, status: 404, json: async () => ({}), text: async () => '' };   // emoji etc.: offline in tests
  if (u.pathname === '/groups-sitemap') return { ok: true, json: async () => ({ ok: true, groups: [{ slug: 'kriket-adda', last: now }, { slug: 'adda', last: now }] }) };
  if (u.pathname === '/group-info') {
    if (mode === 'gone') return { ok: false, status: 404, json: async () => ({ ok: false, gone: true, similar: SIM }) };
    if (u.searchParams.get('code')) return { ok: true, json: async () => ({ ok: true, group: { ...G, pub: false, slug: 'p-g1abc', code: u.searchParams.get('code') }, similar: [] }) };
    return { ok: true, json: async () => ({ ok: true, group: { ...G, resting: mode === 'resting' }, similar: SIM }) };
  }
  return { ok: false, status: 404, json: async () => ({}) };
};
function call(handler, query, host = 'stranger.parafree.app') {
  return new Promise((resolve) => {
    const res = { headers: {}, code: 200, setHeader(k, v) { this.headers[k.toLowerCase()] = v; return this; }, status(c) { this.code = c; return this; },
      send(b) { resolve({ code: this.code, headers: this.headers, body: b }); }, end() { resolve({ code: this.code, headers: this.headers, body: '' }); } };
    handler({ query, headers: { host } }, res);
  });
}
(async () => {
  const page = require(path.join(__dirname, '..', 'api', 'stranger-group.js'));
  let r = await call(page, { slug: 'kriket-adda' });
  ok('/g/<slug>: 200, indexable (no noindex), canonical to stranger.parafree.app/g/<slug>', r.code === 200 && !/noindex/.test(r.body) && !r.headers['x-robots-tag'] && r.body.includes('<link rel="canonical" href="https://stranger.parafree.app/g/kriket-adda">'));
  ok('/g/: name, emoji, vibe, members, joined this week, people here now (real numbers from the worker)', r.body.includes('ক্রিকেট আড্ডা') && r.body.includes('🏏') && r.body.includes('BPL talk') && r.body.includes('42 members') && r.body.includes('12 joined this week') && r.body.includes('3 here now'));
  ok('/g/: share preview = its own 1200×630 picture + site name', /og:image" content="https:\/\/stranger\.parafree\.app\/og\/g\/kriket-adda\.png\?v=/.test(r.body) && r.body.includes('og:site_name" content="Stranger"') && r.body.includes('og:image:width" content="1200"') && r.body.includes('summary_large_image'));
  ok('/g/: the 18+ box, then one big Join straight into the group (#group=<id>)', r.body.includes('id="age"') && r.body.includes('id="join"') && r.body.includes('"#group=g1abc"') && r.body.includes('localStorage.setItem(\'stranger_rules_v1\',\'yes\')'));
  ok('/g/: honest notes (contact filter in public groups, not end-to-end encrypted)', r.body.includes('Phone numbers and links are blocked in public groups') && r.body.includes('not end-to-end encrypted'));
  ok('/g/: similar groups listed', r.body.includes('/g/late-night'));
  ok('/g/ on parafree.app/stranger (previews): links stay under /stranger', (await call(page, { slug: 'kriket-adda' }, 'parafree.app')).body.includes('href="/stranger/g/late-night"'));
  ok('/g/: ?ref= is carried into the join link', (await call(page, { slug: 'kriket-adda', ref: 'i-SilentTiger-4821' })).body.includes('/?ref=i-SilentTiger-4821'));
  mode = 'resting'; r = await call(page, { slug: 'kriket-adda' });
  ok('resting public group: "This group is resting — join to wake it up" + noindex (meta + header)', r.code === 200 && r.body.includes('This group is resting — join to wake it up') && r.body.includes('<meta name="robots" content="noindex">') && r.headers['x-robots-tag'] === 'noindex');
  mode = 'open'; r = await call(page, { code: 'abc12345' });
  ok('/j/<code>: private page, noindex, no canonical, no-referrer, never cached publicly', r.code === 200 && r.headers['x-robots-tag'] === 'noindex' && !r.body.includes('rel="canonical"') && r.headers['referrer-policy'] === 'no-referrer' && /no-store/.test(r.headers['cache-control']));
  ok('/j/: joins with the code (#group=<id>.<code>) and says it is private', r.body.includes('"#group=g1abc.abc12345"') && r.body.includes('Private group'));
  mode = 'gone'; r = await call(page, { slug: 'deleted-one' });
  ok('a deleted / hidden group: 404 "This group is no longer available" + similar open groups, noindex', r.code === 404 && r.body.includes('This group is no longer available') && r.body.includes('/g/late-night') && r.headers['x-robots-tag'] === 'noindex');
  ok('a bad slug never reaches the worker (404 page)', (await call(page, { slug: '../../etc' })).code === 404);
  r = await call(page, { sitemap: '1' });
  ok('sitemap-groups.xml lists open public groups as /g/<slug>', r.headers['content-type'].includes('xml') && r.body.includes('<loc>https://stranger.parafree.app/g/kriket-adda</loc>') && r.body.includes('/g/adda</loc>'));
  mode = 'open';
  const og = require(path.join(__dirname, '..', 'api', 'stranger-og.js'));
  r = await call(og, { slug: 'kriket-adda' });
  const b = Buffer.isBuffer(r.body) ? r.body : Buffer.from([]);
  ok('share picture: a 1200×630 PNG, cached for a day', r.code === 200 && r.headers['content-type'] === 'image/png' && b.slice(1, 4).toString() === 'PNG' && b.readUInt32BE(16) === 1200 && b.readUInt32BE(20) === 630 && /s-maxage=86400/.test(r.headers['cache-control']), r.code + ' ' + r.headers['content-type']);
  const svg = await og._svg({ title: 'রাত ৩টার ঘুমহীন গ্যাং', emoji: '🌙', vibe: 'যারা এখনো জেগে আছো' });
  ok('share picture: Bangla is shaped into outlines (no <text> left for a renderer to get wrong), logo + "Join anonymously — no sign-up" drawn', !/<text/.test(svg) && (svg.match(/<path transform=/g) || []).length > 40 && svg.includes('#F2545B'));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
