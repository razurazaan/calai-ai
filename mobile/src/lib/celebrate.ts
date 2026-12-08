// Which goal celebrations were already shown, so each one plays once.
// Daily goals: once per day. Streak milestones: once per streak (again only after a new streak
// reaches the milestone). Stored on the device under one key.
import { getItem, setItem } from './storage';
import { addDays } from './utils';

export type Moment = { key: string; emoji: string; title: string; subtitle: string };
export const STREAK_MILESTONES = [7, 30, 100];

const KEY = 'calsnap_celebrated';
type Seen = { date: string; goals: string[]; streaks: Record<string, string> };

let queue: Promise<unknown> = Promise.resolve();

// Returns the moments not celebrated yet and marks them as celebrated.
// Calls run one after another, so two quick checks can't both claim the same moment.
export function claimMoments(moments: Moment[], today: string): Promise<Moment[]> {
  const run = queue.then(async () => {
    if (!moments.length) return [];
    let seen: Seen;
    try {
      seen = JSON.parse((await getItem(KEY)) || 'null') ?? { date: today, goals: [], streaks: {} };
    } catch {
      seen = { date: today, goals: [], streaks: {} };
    }
    if (seen.date !== today) seen = { ...seen, date: today, goals: [] };

    const fresh = moments.filter((m) => {
      const streak = /^streak-(\d+)$/.exec(m.key);
      if (streak) {
        // Shown before for this milestone: only again once that streak is over and a new one got here
        const last = seen.streaks[streak[1]];
        return !last || last <= addDays(today, -Number(streak[1]));
      }
      return !seen.goals.includes(m.key);
    });
    if (!fresh.length) return [];
    for (const m of fresh) {
      const streak = /^streak-(\d+)$/.exec(m.key);
      if (streak) seen.streaks[streak[1]] = today;
      else seen.goals.push(m.key);
    }
    await setItem(KEY, JSON.stringify(seen));
    return fresh;
  });
  queue = run.catch(() => {});
  return run;
}
