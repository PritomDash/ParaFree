'use strict';
// Part 2 — static security checks: the security headers on stranger.parafree.app (and /stranger/* on parafree.app),
// and no HTML sink in the app fed with user data (only empty strings or our own icon / SVG constants).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
// the two header routes, found by what they are (other hosts' own rules, e.g. parafree.app's, may sit before them)
const hostOf = (r) => ((r.has || []).find((x) => x.type === 'host') || {}).value;
const iHost = cfg.routes.findIndex((r) => r.src === '/(.*)' && hostOf(r) === 'stranger.parafree.app' && r.headers);
const iPath = cfg.routes.findIndex((r) => r.src === '/stranger/(.*)' && r.headers);
// nothing that could take a stranger.parafree.app request (or a /stranger/* path) may come before its header route
const before = (i, host) => cfg.routes.slice(0, i).every((r) => r.continue || (hostOf(r) && hostOf(r) !== host));
ok('stranger header routes come before anything that could serve those requests', iHost >= 0 && iPath >= 0 && before(iHost, 'stranger.parafree.app') && before(iPath, '(any)'));
for (const [name, r] of [['host stranger.parafree.app', cfg.routes[iHost] || {}], ['parafree.app/stranger/*', cfg.routes[iPath] || {}]]) {
  const H = r.headers || {}, csp = H['Content-Security-Policy'] || '';
  ok(name + ': header route, continue', r.continue === true);
  ok(name + ': CSP default-src self', /default-src 'self'/.test(csp));
  ok(name + ': CSP no eval', !/unsafe-eval/.test(csp));
  ok(name + ': CSP frame-ancestors none', /frame-ancestors 'none'/.test(csp));
  ok(name + ': CSP object-src none', /object-src 'none'/.test(csp));
  // third-party scripts: Turnstile, GA and Google's sign-in script only (the exact /gsi/client file — "Continue with Google", optional)
  ok(name + ': CSP Turnstile + GA + Google sign-in only as third-party scripts', /script-src 'self' 'unsafe-inline' https:\/\/www\.googletagmanager\.com https:\/\/challenges\.cloudflare\.com https:\/\/accounts\.google\.com\/gsi\/client(;|$)/.test(csp));
  ok(name + ': CSP frames: Turnstile + Google sign-in (/gsi/) only', /frame-src https:\/\/challenges\.cloudflare\.com https:\/\/accounts\.google\.com\/gsi\/(;|$)/.test(csp));
  ok(name + ': nosniff', H['X-Content-Type-Options'] === 'nosniff');
  ok(name + ': Referrer-Policy', H['Referrer-Policy'] === 'strict-origin-when-cross-origin');
  ok(name + ': Permissions-Policy mic for self only', /microphone=\(self\)/.test(H['Permissions-Policy'] || '') && /camera=\(\)/.test(H['Permissions-Policy'] || ''));
  ok(name + ': X-Frame-Options DENY', H['X-Frame-Options'] === 'DENY');
}
ok('host route matches the stranger host', JSON.stringify((cfg.routes[iHost] || {}).has) === JSON.stringify([{ type: 'host', value: 'stranger.parafree.app' }]));
// HTML sinks in the app: every innerHTML assignment is '' or one of our own constants
for (const f of ['app.js', 'call.js']) {
  const src = fs.readFileSync(path.join(ROOT, 'stranger', 'js', f), 'utf8');
  for (const m of src.matchAll(/innerHTML\s*=\s*([^;]+);/g)) ok(`${f}: innerHTML = ${m[1].slice(0, 40)}`, /^(''|v|st === 'friends' \? ICON_PERSON_CHECK : ICON_PERSON_PLUS)$/.test(m[1].trim()));
  ok(`${f}: no insertAdjacentHTML / document.write / eval`, !/insertAdjacentHTML|document\.write|\beval\(|new Function\(/.test(src));
}
// Part 4: honest encryption copy — never "fully encrypted", "100% secure", "unhackable"; group chats are always said to be
// NOT end-to-end encrypted wherever 1-to-1 encryption is claimed
const files = [...fs.readdirSync(path.join(ROOT, 'stranger')).filter((f) => /\.(html|txt)$/.test(f)).map((f) => path.join('stranger', f)),
  ...fs.readdirSync(path.join(ROOT, 'stranger', 'bn')).map((f) => path.join('stranger', 'bn', f)), 'stranger/js/i18n.js', 'index.html', 'llms.txt', 'llms-full.txt',
  ...fs.readdirSync(path.join(ROOT, 'scripts')).filter((f) => /^(build-)?stranger/.test(f)).map((f) => path.join('scripts', f))];
for (const f of files) {
  const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok(`${f}: no over-claims about security`, !/fully encrypted|100\s*%\s*secure|unhackable|military[- ]grade|completely secure|totally secure/i.test(t));
}
const home = fs.readFileSync(path.join(ROOT, 'stranger', 'index.html'), 'utf8');
ok('home: the tagline in the meta description', home.includes('Free anonymous chat for Bangladesh. 1-to-1 chats end-to-end encrypted. No sign-up, no bots.'));
ok('home: the badge (English + Bangla)', home.includes('🔒 1-to-1 chats are end-to-end encrypted') && home.includes('১-টু-১ চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড'));
ok('home FAQ: "Can anyone read my chats?" says groups are not end-to-end encrypted', /Can anyone read my chats\?<\/summary><p>[^<]*Group chats are not end-to-end encrypted/.test(home));
const priv = fs.readFileSync(path.join(ROOT, 'stranger', 'privacy.html'), 'utf8');
ok('privacy: 1-to-1 end-to-end + groups not', /Random 1-to-1 chats:<\/strong> end-to-end encrypted/.test(priv) && /Group chats:<\/strong> not end-to-end encrypted/.test(priv));
ok('privacy (Bangla): groups not end-to-end encrypted', priv.includes('এন্ড-টু-এন্ড এনক্রিপ্টেড নয়'));
const llms = fs.readFileSync(path.join(ROOT, 'stranger', 'llms.txt'), 'utf8');
ok('llms.txt: encryption fact + groups caveat', llms.includes('end-to-end encrypted') && llms.includes('Group chats are not end-to-end encrypted'));
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
