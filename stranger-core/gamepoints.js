// G7: game points, ranks, weekly leaderboards and Game Night. Pure JS — the worker (ModerationDO) and the hub store
// the totals. Points only (no money, no prizes to trade). Anti-farming: a game must be real to count.

export const GP = {
  place: [30, 20, 10], played: 5,      // 1st / 2nd / 3rd, everyone else who finished
  minMs: 60000,                         // a game shorter than a minute counts for nothing
  dayCap: 300,                          // most points one device can earn in a (BD) day
  sameGroupPerDay: 5,                   // the same set of devices: at most 5 scored games a day
  boardSize: 20,
};
export const RANKS = [   // by all-time points
  { min: 0, id: 'new', bn: '🌱 নতুন খেলোয়াড়', en: '🌱 New player' },
  { min: 100, id: 'player', bn: '🎯 খেলোয়াড়', en: '🎯 Player' },
  { min: 500, id: 'pro', bn: '⚡ ওস্তাদ', en: '⚡ Pro' },
  { min: 1500, id: 'champ', bn: '🏆 চ্যাম্পিয়ন', en: '🏆 Champion' },
  { min: 5000, id: 'legend', bn: '👑 কিংবদন্তি', en: '👑 Legend' },
];
export const rankOf = (total) => { let r = RANKS[0]; for (const x of RANKS) if ((total || 0) >= x.min) r = x; return r; };
export const nextRank = (total) => RANKS.find((x) => x.min > (total || 0)) || null;

const BD = 6 * 3600 * 1000;
export const bdDay = (now) => new Date(now + BD).toISOString().slice(0, 10);
/** the BD week starts Saturday 00:00 */
export function bdWeek(now) {
  const d = new Date(now + BD), dow = d.getUTCDay(), back = (dow + 1) % 7;   // Sat = 0 days back
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - back)).toISOString().slice(0, 10);
}
/** Game Night: every night 10–11 PM Bangladesh time — points ×2 */
export const isGameNight = (now) => new Date(now + BD).getUTCHours() === 22;
export function gameNightLeft(now) { if (!isGameNight(now)) return 0; const d = new Date(now + BD); return (60 - d.getUTCMinutes()) * 60000 - d.getUTCSeconds() * 1000; }

/**
 * A finished game → who gets what (before the per-day caps, which the store applies).
 * Nothing when: the game was cut short (< 1 minute), it ended because everyone went away, or fewer than two
 * different people on two different networks finished it. Two people on one network share one place.
 */
export function awardsFor(g, now, opt = {}) {   // opt (the local test hub only): { minMs, oneNet } — the worker never passes it
  if (!g || g.phase !== 'end' || !g.began || now - g.began < (opt.minMs ?? GP.minMs) || g.why === 'away') return { awards: [], why: 'short' };
  const players = (g.players || []).filter((p) => p.dev).map((p) => (opt.oneNet ? { ...p, iph: p.dev } : p));
  const nets = new Set(players.map((p) => p.iph || p.dev));
  if (players.length < 2 || new Set(players.map((p) => p.dev)).size < 2 || nets.size < 2) return { awards: [], why: 'solo' };
  const night = isGameNight(now);
  const rank = [...players].sort((a, b) => (b.pts || 0) - (a.pts || 0));
  const seenNet = new Set(), awards = [];
  let place = 0, prev = null;   // prev = { score, award } of the last person who took a place (a tie shares it)
  for (const p of rank) {   // (two people on one network: only the first can take a place)
    const net = p.iph || p.dev;
    let pts = GP.played;
    if (!seenNet.has(net) && (p.pts || 0) > 0) {
      if (prev && prev.score === (p.pts || 0)) { pts = prev.award; place++; }
      else if (place < GP.place.length) { pts = GP.place[place]; place++; prev = { score: p.pts || 0, award: pts }; }
    }
    seenNet.add(net);
    if (night) pts *= 2;
    awards.push({ dev: p.dev, pub: p.pub, nick: p.nick, pts, win: pts >= (night ? 60 : 30) });
  }
  const group = players.map((p) => p.dev).sort().join('|');
  return { awards, group, night, game: g.kind, day: bdDay(now), week: bdWeek(now) };
}

/** the store's part, shared by the worker and the hub: db = { get(dev), put(row), dayGet(k), dayAdd(k, n) } */
export function applyAwards(res, db) {
  const out = [];
  if (!res.awards || !res.awards.length) return out;
  const gk = 'grp:' + res.group + ':' + res.day;
  if (db.dayGet(gk) >= GP.sameGroupPerDay) return res.awards.map((a) => ({ ...a, pts: 0, capped: 'group' }));
  db.dayAdd(gk, 1);
  for (const a of res.awards) {
    const dk = 'dev:' + a.dev + ':' + res.day, used = db.dayGet(dk);
    const pts = Math.max(0, Math.min(a.pts, GP.dayCap - used));
    if (pts > 0) db.dayAdd(dk, pts);
    const row = db.get(a.dev) || { dev: a.dev, nick: a.nick, total: 0, week: res.week, wpts: 0, games: 0, wins: 0 };
    if (row.week !== res.week) { row.week = res.week; row.wpts = 0; }
    row.nick = a.nick; row.total += pts; row.wpts += pts; row.games += 1; if (a.win && pts > 0) row.wins += 1;
    db.put(row);
    out.push({ ...a, pts, total: row.total, capped: pts < a.pts ? 'day' : '' });
  }
  return out;
}
