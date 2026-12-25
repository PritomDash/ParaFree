'use strict';
// Part 2 — static security checks: the security headers on stranger.parafree.app (and /stranger/* on parafree.app),
// and no HTML sink in the app fed with user data (only empty strings or our own icon / SVG constants).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
for (const [name, r] of [['host stranger.parafree.app', cfg.routes[0]], ['parafree.app/stranger/*', cfg.routes[1]]]) {
  const H = r.headers || {}, csp = H['Content-Security-Policy'] || '';
  ok(name + ': first routes, continue', r.continue === true);
  ok(name + ': CSP default-src self', /default-src 'self'/.test(csp));
  ok(name + ': CSP no eval', !/unsafe-eval/.test(csp));
  ok(name + ': CSP frame-ancestors none', /frame-ancestors 'none'/.test(csp));
  ok(name + ': CSP object-src none', /object-src 'none'/.test(csp));
  ok(name + ': CSP Turnstile + GA only as third-party scripts', /script-src 'self' 'unsafe-inline' https:\/\/www\.googletagmanager\.com https:\/\/challenges\.cloudflare\.com(;|$)/.test(csp));
  ok(name + ': CSP frames: Turnstile only', /frame-src https:\/\/challenges\.cloudflare\.com(;|$)/.test(csp));
  ok(name + ': nosniff', H['X-Content-Type-Options'] === 'nosniff');
  ok(name + ': Referrer-Policy', H['Referrer-Policy'] === 'strict-origin-when-cross-origin');
  ok(name + ': Permissions-Policy mic for self only', /microphone=\(self\)/.test(H['Permissions-Policy'] || '') && /camera=\(\)/.test(H['Permissions-Policy'] || ''));
  ok(name + ': X-Frame-Options DENY', H['X-Frame-Options'] === 'DENY');
}
ok('host route matches the stranger host', JSON.stringify(cfg.routes[0].has) === JSON.stringify([{ type: 'host', value: 'stranger.parafree.app' }]));
// HTML sinks in the app: every innerHTML assignment is '' or one of our own constants
for (const f of ['app.js', 'call.js']) {
  const src = fs.readFileSync(path.join(ROOT, 'stranger', 'js', f), 'utf8');
  for (const m of src.matchAll(/innerHTML\s*=\s*([^;]+);/g)) ok(`${f}: innerHTML = ${m[1].slice(0, 40)}`, /^(''|v|st === 'friends' \? ICON_PERSON_CHECK : ICON_PERSON_PLUS)$/.test(m[1].trim()));
  ok(`${f}: no insertAdjacentHTML / document.write / eval`, !/insertAdjacentHTML|document\.write|\beval\(|new Function\(/.test(src));
}
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
