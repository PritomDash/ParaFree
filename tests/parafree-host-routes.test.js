// parafree.app (and www) always get their own ParaFree homepage + logo, whatever other hosts (Stranger, Guess Me, …)
// are added to vercel.json; and the home opens on Writing Tools. Run: node tests/parafree-host-routes.test.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
let passed = 0, failed = 0;
const ok = (name, cond) => { if (cond) { passed++; console.log('  ✅ ' + name); } else { failed++; console.log('  ❌ FAIL: ' + name); } };
const hostOk = (r, host) => (r.has || []).every((h) => h.type !== 'host' || new RegExp('^' + h.value.replace(/\./g, '\\.') + '$').test(host))
  && (r.missing || []).every((h) => h.type !== 'host' || !new RegExp('^' + h.value.replace(/\./g, '\\.') + '$').test(host));
// the first route that would end the match for this request (header-only "continue" routes don't decide where it goes)
function firstMatch(host, p) {
  for (const r of v.routes) {
    if (r.handle) return { handle: r.handle };
    if (!new RegExp('^' + r.src + '$').test(p) || !hostOk(r, host)) continue;
    if (r.continue) continue;
    return r;
  }
  return null;
}
for (const host of ['parafree.app', 'www.parafree.app']) {
  const home = firstMatch(host, '/'), logo = firstMatch(host, '/logo.svg');
  ok(host + ' / → the ParaFree homepage (/index.html)', home && home.dest === '/index.html' && !home.status);
  ok(host + ' /logo.svg → the ParaFree logo (/logo.svg)', logo && logo.dest === '/logo.svg' && !logo.status);
  const before = v.routes.slice(0, v.routes.indexOf(home));
  ok(host + ': no other host’s rule can match first', before.every((r) => !hostOk(r, host) || r.continue));
}
ok('the rules are scoped to parafree.app / www only', v.routes.slice(0, 4).every((r) => ['parafree.app', 'www.parafree.app'].includes(r.has[0].value)));
ok('logo.svg is the ParaFree logo (P mark), not a Stranger one', /<circle[^>]+#1a3a2a/.test(fs.readFileSync(path.join(ROOT, 'logo.svg'), 'utf8')));
ok('index.html is the ParaFree home', /<title>ParaFree — /.test(html));
ok('the home opens on Writing Tools: the last chosen tab is not restored', !/localStorage\.getItem\('pf_home_view'\)/.test(html) && /v = q === 'stranger' \|\| q === 'tools' \? q : null;/.test(html));
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
