/**
 * The daily goal and the streak. A point is a message answered or a word reviewed; a day counts
 * once it has GOAL points, and the streak is how many days in a row counted. Pure. Days are the
 * learner's own days, numbered so that tomorrow is always today + 1, whatever the clocks do.
 */

export const DAILY_GOAL = 10;

export const PROGRESS_KEY = 'salut:progress';

export interface Progress {
  /** The day `points` belongs to. */
  day: number;
  points: number;
  /** Days in a row up to `lastGoalDay`. */
  streak: number;
  /** The last day the goal was reached, or null. */
  lastGoalDay: number | null;
}

/** What to show today. */
export interface TodayProgress {
  points: number;
  reached: boolean;
  /** 0 once a whole day has been missed. Today can't break it: there is still time. */
  streak: number;
}

export const NO_PROGRESS: Progress = { day: 0, points: 0, streak: 0, lastGoalDay: null };

/** The number of the learner's current day. */
export function dayNumber(now: number): number {
  const date = new Date(now);
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

/**
 * The progress as it stands today: yesterday's points are cleared and a broken streak ends.
 * Flying west can put the saved day one ahead of today. If today's goal was already reached, today
 * is finished and the few points of the day ahead are dropped, so today can't count twice;
 * otherwise the day ahead simply goes on. A day further ahead means the clock was wrong when it
 * was saved, so it starts afresh.
 */
function onToday(progress: Progress, now: number): Progress {
  const today = dayNumber(now);
  const { lastGoalDay } = progress;
  if (progress.day === today + 1 && lastGoalDay === today) return { ...progress, day: today, points: DAILY_GOAL };
  if (progress.day === today || progress.day === today + 1) return progress;
  const alive = progress.day < today && lastGoalDay === today - 1;
  return { day: today, points: 0, streak: alive ? progress.streak : 0, lastGoalDay: alive ? lastGoalDay : null };
}

export function todayProgress(progress: Progress, now: number): TodayProgress {
  const { day, points, streak, lastGoalDay } = onToday(progress, now);
  // From the day that counted, not from the points, so a day stays done if DAILY_GOAL ever changes.
  return { points, reached: lastGoalDay === day, streak };
}

/** The progress with one more point. Reaching the goal adds the day to the streak, once. */
export function addPoint(progress: Progress, now: number): Progress {
  const current = onToday(progress, now);
  const points = current.points + 1;
  if (points < DAILY_GOAL || current.lastGoalDay === current.day) return { ...current, points };
  return { day: current.day, points, streak: current.streak + 1, lastGoalDay: current.day };
}

/** The progress from saved data, which could be anything. Broken data starts from nothing. */
export function parseProgress(data: unknown): Progress {
  if (typeof data !== 'object' || data === null) return NO_PROGRESS;
  const { day, points, streak, lastGoalDay } = data as Record<string, unknown>;
  if (!isCount(day) || !isCount(points) || !isCount(streak)) return NO_PROGRESS;
  if (lastGoalDay === null) return streak === 0 ? { day, points, streak, lastGoalDay } : NO_PROGRESS;
  // A streak ends today at `day` or the day before, or it would have been cleared.
  if (!isCount(lastGoalDay) || streak === 0 || lastGoalDay > day || lastGoalDay < day - 1) return NO_PROGRESS;
  return { day, points, streak, lastGoalDay };
}

function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

/** The streak in words: "1-day streak", "12-day streak". */
export function streakLabel(streak: number): string {
  return streak === 0 ? 'No streak yet' : `${streak}-day streak`;
}
