// Guess Me "link not active" bug (2026-12-29): a connect from another copy of the app (other site / installed / cached)
// must never switch a link off; only a deliberate toggle does. Name release is paused. Run: node tests/stranger-link-on.test.js
(async () => {
  const { linkSetting, NAME_RELEASE_ON } = await import('../stranger-core/linkchat.js');
  const fs = require('fs'), path = require('path');
  let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
  const sync = (link) => ({ t: 'settings', online: true, invites: true, metReq: true, calls: true, link, quiet: null });
  ok('connect from a copy without the link: no change (was: switched off)', linkSetting(sync(false), true) === null);
  ok('connect from the copy with the link: switches on', linkSetting(sync(true), false) === true);
  ok('connect, already on: no change', linkSetting(sync(true), true) === null);
  ok('deliberate off (toggle): switches off', linkSetting({ t: 'settings', link: false }, true) === false);
  ok('deliberate on (toggle / Make my link): switches on', linkSetting({ t: 'settings', link: true }, false) === true);
  ok('no link key: no change', linkSetting({ t: 'settings', online: false }, true) === null);
  ok('garbage: no change', linkSetting({ t: 'settings', link: 'no' }, true) === null && linkSetting(null, true) === null);
  ok('name release is paused', NAME_RELEASE_ON === false);
  const R = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  for (const f of ['stranger-worker/src/friend.ts', 'stranger-server/src/hub.js']) {
    const s = R(f);
    ok(f + ': uses linkSetting', /linkSetting\(m, this\.linkOn\(/.test(s));
    ok(f + ': no raw m.link switch left', !/typeof m\.link === 'boolean' && m\.link !== this\.linkOn/.test(s));
    ok(f + ': tells the app about a deliberate off', /linkOff: /.test(s));
  }
  for (const f of ['stranger-worker/src/moderation.ts', 'stranger-server/src/store.js']) {
    const s = R(f);
    ok(f + ': release cut-off obeys the pause', /relCut = \(\) => \(NAME_RELEASE_ON \?/.test(s));
    ok(f + ': no name deleted while paused', /if \(NAME_RELEASE_ON\)[^\n]*DELETE FROM masks/.test(s) && !/^\s*(this\.sql\.exec|q)\('DELETE FROM masks/m.test(s));
  }
  ok('app: adopts the server link state', /f\.linkOff === 'toggle'/.test(R('stranger/js/app.js')));
  // links the bug already switched off come back on for visitors (no deliberate off, a real owner)
  const fr = R('stranger-worker/src/friend.ts'), ix = R('stranger-worker/src/index.ts'), hb = R('stranger-server/src/hub.js');
  ok('worker: linkLive restores (no link_off + made/history)', /linkLive\(\) \{[\s\S]{0,200}if \(this\.kv\('link_off'\)\) return false;[\s\S]{0,400}this\.setKv\('link', '1'\)/.test(fr));
  ok('worker: knocks + messages use linkLive', /knock\(k:[\s\S]{0,200}this\.linkLive\(\)/.test(fr) && /amsgAdd\([^)]*\) \{\s*if \(!this\.linkLive\(\)\)/.test(fr) && (ix.match(/\.linkLive\(\)\)/g) || []).length === 2);
  ok('hub: same', /linkLive\(owner\) \{/.test(hb) && (hb.match(/this\.linkLive\(owner\)/g) || []).length === 2);
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
