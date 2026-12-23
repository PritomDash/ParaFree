// Backend switch rules (stranger-core/routing.js), used by parafree.app/api/stranger-config.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideBackend } from '../../stranger-core/routing.js';

const T0 = Date.UTC(2026, 11, 23, 15, 0, 0);
const ok = (usagePct = 10) => ({ ok: true, usagePct, newSessions: usagePct < 95 });

test('Cloudflare by default', () => {
  const r = decideBackend(undefined, { cf: ok(), oracle: { ok: true }, now: T0 });
  assert.deepEqual([r.backend, r.full, r.switched], ['cf', false, false]);
});
test('usage above 90 % → ALL new sessions to Oracle', () => {
  const r = decideBackend({ active: 'cf' }, { cf: ok(91), oracle: { ok: true }, now: T0 });
  assert.deepEqual([r.backend, r.switched, r.state.reason], ['oracle', true, 'cf_usage_over_90']);
});
test('/health failing once is not enough; twice in a row switches', () => {
  let r = decideBackend({ active: 'cf' }, { cf: { ok: false }, oracle: { ok: true }, now: T0 });
  assert.equal(r.backend, 'cf');
  r = decideBackend(r.state, { cf: { ok: false }, oracle: { ok: true }, now: T0 + 30000 });
  assert.deepEqual([r.backend, r.state.reason], ['oracle', 'cf_health_failed_twice']);
});
test('stays on Oracle until the Cloudflare daily reset AND healthy', () => {
  let r = decideBackend({ active: 'cf' }, { cf: ok(92), oracle: { ok: true }, now: T0 });
  r = decideBackend(r.state, { cf: ok(5), oracle: { ok: true }, now: T0 + 3600000 });   // same UTC day: stay
  assert.equal(r.backend, 'oracle');
  const nextDay = Date.UTC(2026, 11, 24, 0, 5, 0);
  r = decideBackend(r.state, { cf: { ok: false }, oracle: { ok: true }, now: nextDay });   // reset passed, CF down: stay
  assert.equal(r.backend, 'oracle');
  r = decideBackend(r.state, { cf: ok(1), oracle: { ok: true }, now: nextDay + 60000 });   // reset passed + healthy: back
  assert.deepEqual([r.backend, r.state.reason], ['cf', 'cf_daily_reset']);
});
test('no Oracle configured: overflow skipped; full when Cloudflare is full', () => {
  let r = decideBackend({ active: 'cf' }, { cf: ok(96), oracle: null, now: T0 });
  assert.deepEqual([r.backend, r.full], ['cf', true]);
  r = decideBackend({ active: 'cf' }, { cf: ok(50), oracle: null, now: T0 });
  assert.deepEqual([r.backend, r.full], ['cf', false]);
});
test('Oracle unhealthy while active → back to a healthy Cloudflare', () => {
  const r = decideBackend({ active: 'oracle', switchedAt: T0 }, { cf: ok(20), oracle: { ok: false }, now: T0 + 1000 });
  assert.deepEqual([r.backend, r.state.reason], ['cf', 'oracle_unhealthy']);
});
