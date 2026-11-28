/* Progress on this device: takes, best scores, streak, XP. localStorage under "speak.v1". */

import {dayKey, yesterdayKey} from "../core/dates.js";

const KEY = "speak.v1";
const XP_PER_LEVEL = 400;

export function createStats() {
  let s = {attempts: [], xp: 0, streak: 0, last: ""};
  try { const raw = localStorage.getItem(KEY); if (raw) s = {...s, ...JSON.parse(raw)}; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };

  const best = id => {
    const a = s.attempts.filter(x => x.id === id);
    return a.length ? Math.max(...a.map(x => x.overall)) : null;
  };

  return {
    best,
    hasRead: id => best(id) !== null,
    recent: (n = 6) => s.attempts.slice(-n).reverse(),
    summary() {
      const alive = s.last === dayKey() || s.last === yesterdayKey();
      return {streak: alive ? s.streak : 0, level: 1 + Math.floor(s.xp / XP_PER_LEVEL), levelPct: (s.xp % XP_PER_LEVEL) / XP_PER_LEVEL * 100};
    },
    /** Save a scored take; returns what the results screen shows. */
    record(id, result) {
      const prevBest = best(id), today = dayKey();
      if (s.last !== today) { s.streak = s.last === yesterdayKey() ? s.streak + 1 : 1; s.last = today; }
      const xp = result.overall + (s.streak > 1 ? 10 : 0);
      s.xp += xp;
      s.attempts.push({id, day: today, overall: result.overall, wpm: result.wpm, scores: result.scores});
      if (s.attempts.length > 500) s.attempts = s.attempts.slice(-500);
      save();
      return {xp, prevBest, personalBest: prevBest === null || result.overall > prevBest};
    },
  };
}
