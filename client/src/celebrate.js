// Which goal celebrations were already shown, so each one plays once.
// Daily goals: once per day. Streak milestones: once per streak (again only after a new streak
// reaches the milestone). Remembered on this device.
import { addDays } from "./utils.js";

export const STREAK_MILESTONES = [7, 30, 100];
const KEY = "calsnap_celebrated";

// Returns the moments ({ key, emoji, title, subtitle }) not celebrated yet and marks them as celebrated
export function claimMoments(moments, today) {
  if (!moments.length) return [];
  let seen;
  try {
    seen = JSON.parse(localStorage.getItem(KEY) || "null");
  } catch { /* unreadable: start over */ }
  if (!seen || typeof seen !== "object") seen = { date: today, goals: [], streaks: {} };
  if (seen.date !== today) seen = { ...seen, date: today, goals: [] };
  seen.streaks ||= {};

  const fresh = moments.filter((m) => {
    const streak = /^streak-(\d+)$/.exec(m.key);
    if (streak) {
      // Shown before for this milestone: only again once that streak is over and a new one got here
      const last = seen.streaks[streak[1]];
      return !last || last <= addDays(today, -Number(streak[1]));
    }
    return !seen.goals.includes(m.key);
  });
  for (const m of fresh) {
    const streak = /^streak-(\d+)$/.exec(m.key);
    if (streak) seen.streaks[streak[1]] = today;
    else seen.goals.push(m.key);
  }
  try {
    if (fresh.length) localStorage.setItem(KEY, JSON.stringify(seen));
  } catch { /* storage blocked: it may show again */ }
  return fresh;
}
