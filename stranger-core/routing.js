// Stranger — which backend new sessions use (pure; the config endpoint keeps `state` in Upstash).
//   Cloudflare is the default. ALL new sessions move to Oracle when Cloudflare's usage is above 90 % OR its /health
//   failed twice in a row — but only if Oracle is configured and healthy (the matchmaking pool is never split: there is
//   exactly one active backend for new sessions). Back to Cloudflare after its daily reset (00:00 UTC) AND healthy.
//   Chats that are already running stay where they are (the app only reads this for new sessions).

const utcDay = (t) => new Date(t).toISOString().slice(0, 10);

/**
 * @param {{ active?: 'cf'|'oracle', cfFails?: number, switchedAt?: number, reason?: string }} state  previous state
 * @param {{ cf: { ok: boolean, usagePct?: number, newSessions?: boolean }, oracle: { ok: boolean } | null, now?: number }} probe
 * @returns {{ state: object, backend: 'cf'|'oracle', full: boolean, switched: boolean }}
 */
export function decideBackend(state, probe) {
  const now = probe.now || Date.now();
  const s = { active: 'cf', cfFails: 0, switchedAt: 0, reason: '', ...(state || {}) };
  s.cfFails = probe.cf.ok ? 0 : (s.cfFails || 0) + 1;
  const usage = probe.cf.ok ? Number(probe.cf.usagePct) || 0 : 0;
  const cfDown = s.cfFails >= 2;
  const cfBusy = probe.cf.ok && (usage > 90 || probe.cf.newSessions === false);
  const oracleOk = !!(probe.oracle && probe.oracle.ok);
  const before = s.active;

  if (s.active === 'cf') {
    if ((cfBusy || cfDown) && oracleOk) {
      s.active = 'oracle'; s.switchedAt = now; s.reason = cfDown ? 'cf_health_failed_twice' : 'cf_usage_over_90';
    }
  } else {
    const resetPassed = utcDay(now) !== utcDay(s.switchedAt || now);
    if (!oracleOk && probe.cf.ok && !cfBusy) { s.active = 'cf'; s.reason = 'oracle_unhealthy'; }
    else if (!probe.oracle) { s.active = 'cf'; s.reason = 'oracle_not_configured'; }
    else if (resetPassed && probe.cf.ok && usage < 90 && !cfDown) { s.active = 'cf'; s.reason = 'cf_daily_reset'; }
  }
  const backend = s.active;
  // "full": nowhere to put a new session right now
  const full = backend === 'cf' ? (!probe.cf.ok || probe.cf.newSessions === false) && !oracleOk : !oracleOk;
  return { state: s, backend, full, switched: before !== s.active };
}
