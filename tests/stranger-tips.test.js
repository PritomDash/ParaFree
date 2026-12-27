'use strict';
// Part D: 10 tips in English + Bangla; the order never repeats a tip twice in a row (also across reshuffles).
const path = require('node:path'); const { pathToFileURL } = require('node:url');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
(async () => {
  const { TIPS, TIP_MS, tipOrder } = await import(pathToFileURL(path.join(__dirname, '..', 'stranger', 'js', 'tips.js')).href);
  ok('11 tips (incl. the bKash/Nagad scam tip)', TIPS.length === 11 && TIPS.some((x) => /bKash/.test(x[0]) && /bKash/.test(x[1])));
  ok('each has English + Bangla', TIPS.every(([en, bn]) => en && /[ঀ-৿]/.test(bn)));
  ok('rotates every 6 s', TIP_MS === 6000);
  let last = -1, prev = -1, repeats = 0;
  for (let k = 0; k < 500; k++) { const o = tipOrder(TIPS.length, last); ok('a full permutation', new Set(o).size === TIPS.length || false); for (const i of o) { if (i === prev) repeats++; prev = i; } last = o[o.length - 1]; }
  ok('never the same tip twice in a row', repeats === 0);
  ok('honest: no "best"/"100%"/"safest"', !TIPS.flat().some((s) => /\b(best|safest|100%)\b/i.test(s)));
  console.log(`${pass} passed, ${fail} failed`); if (fail) process.exit(1);
})();
