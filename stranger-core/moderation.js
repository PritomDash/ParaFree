// Stranger — moderation rules (pure).

export const REPORT_KEEP_MS = 30 * 24 * 3600 * 1000;      // a report (with its transcript) is deleted after 30 days
export const AUTO_SUSPEND_REPORTS = 3;                      // reports from different people…
export const AUTO_SUSPEND_WINDOW_MS = 24 * 3600 * 1000;     // …within 24 h
export const AUTO_SUSPEND_MS = 24 * 3600 * 1000;            // → suspended for 24 h (an admin can ban longer)
export const BAN_DURATIONS = { '7d': 7 * 24 * 3600 * 1000, permanent: null };

/**
 * Should this device be suspended now? reports: [{ reporter, at }] against it.
 * True when AUTO_SUSPEND_REPORTS different reporters reported it within the window.
 */
export function shouldSuspend(reports, now = Date.now()) {
  const recent = new Set(reports.filter((r) => now - r.at < AUTO_SUSPEND_WINDOW_MS).map((r) => r.reporter));
  return recent.size >= AUTO_SUSPEND_REPORTS;
}

/** Chat ratings: three 👎 from different people within 24 h → flagged for review (a report row, reason "low_ratings"). */
export const RATING_FLAG_COUNT = 3, RATING_WINDOW_MS = 24 * 3600 * 1000;
export const RATE_AFTER_MS = 15 * 60 * 1000;   // a 1-to-1 chat can be rated up to 15 min after it ended (then it is forgotten)
export const AGAIN_WINDOW_MS = 60 * 1000;      // "Talk again" connects only if both tap within 60 s
export function shouldFlagRatings(downs, now = Date.now()) {
  return new Set(downs.filter((d) => now - d.at < RATING_WINDOW_MS).map((d) => d.rater)).size >= RATING_FLAG_COUNT;
}

/** A ban row → is it active now? (until null = permanent) */
export const banActive = (ban, now = Date.now()) => !!ban && (ban.until === null || ban.until === undefined || ban.until > now);

/** Daily request budget stages: Workers Free = 100,000 requests / day. */
export function usageStage(used, limit) {
  const pct = limit > 0 ? used / limit : 0;
  if (pct >= 0.95) return { pct, roomsOpen: false, newSessions: false };   // new 1-to-1 / room sessions → overflow or "full"
  if (pct >= 0.90) return { pct, roomsOpen: false, newSessions: true };    // new room joins stop first
  return { pct, roomsOpen: true, newSessions: true };
}
