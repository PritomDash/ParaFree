'use strict';
// /status: uptime over the last 24 h from the recorded health checks (older checks ignored; none → null)
const { _uptime } = require('../api/stranger-status.js');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
const now = Date.now();
ok('no checks → null', _uptime([], now) === null);
const rows = [...Array(98)].map((_, i) => JSON.stringify({ t: now - i * 60000, ok: true })).concat([JSON.stringify({ t: now - 99 * 60000, ok: false }), JSON.stringify({ t: now - 100 * 60000, ok: false })]);
const u = _uptime(rows, now);
ok('98 of 100 ok → 98%', u.pct === 98 && u.checks === 100);
ok('checks older than 24 h are ignored', _uptime([JSON.stringify({ t: now - 25 * 3600000, ok: false }), JSON.stringify({ t: now, ok: true })], now).pct === 100);
console.log(`${pass} passed, ${fail} failed`); if (fail) process.exit(1);
