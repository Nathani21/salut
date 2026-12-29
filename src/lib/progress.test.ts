import { describe, expect, it } from 'vitest';
import {
  DAILY_GOAL, NO_PROGRESS, addPoint, dayNumber, parseProgress, streakLabel, todayProgress, type Progress,
} from './progress.js';

/** Local time, because days are the learner's own. */
const at = (day: number, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();

/** Earn `count` points at one moment. */
function earn(progress: Progress, count: number, now: number): Progress {
  for (let i = 0; i < count; i++) progress = addPoint(progress, now);
  return progress;
}

/** Reach the goal on each of these days of December. */
const goalOn = (...days: number[]) => days.reduce((p, day) => earn(p, DAILY_GOAL, at(day)), NO_PROGRESS);

describe('dayNumber', () => {
  it('changes at local midnight', () => {
    expect(dayNumber(at(28, 23, 59))).toBe(dayNumber(at(28, 0)));
    expect(dayNumber(at(29, 0))).toBe(dayNumber(at(28)) + 1);
  });

  it('goes up by one every day of the year, whatever the clocks do', () => {
    for (let i = 0; i < 366; i++) {
      const noon = (day: number) => new Date(2026, 0, day, 12).getTime();
      expect(dayNumber(noon(i + 2)) - dayNumber(noon(i + 1))).toBe(1);
    }
  });
});

describe('points', () => {
  it('count up during the day', () => {
    expect(todayProgress(earn(NO_PROGRESS, 3, at(28)), at(28, 20))).toEqual({ points: 3, reached: false, streak: 0 });
  });

  it('start again the next day', () => {
    expect(todayProgress(earn(NO_PROGRESS, 3, at(28, 23, 59)), at(29, 0)).points).toBe(0);
    expect(todayProgress(earn(earn(NO_PROGRESS, 3, at(28)), 2, at(29)), at(29)).points).toBe(2);
  });

  it('reach the goal at exactly the goal', () => {
    expect(todayProgress(earn(NO_PROGRESS, DAILY_GOAL - 1, at(28)), at(28)).reached).toBe(false);
    expect(todayProgress(earn(NO_PROGRESS, DAILY_GOAL, at(28)), at(28)).reached).toBe(true);
  });

  it('do not change the progress they were given', () => {
    const before = { ...NO_PROGRESS };
    addPoint(before, at(28));
    expect(before).toEqual(NO_PROGRESS);
  });
});

describe('streak', () => {
  it('starts at one, and grows by one a day however much is done', () => {
    expect(todayProgress(goalOn(28), at(28)).streak).toBe(1);
    expect(todayProgress(earn(goalOn(28), 30, at(28, 22)), at(28, 22))).toEqual({
      points: DAILY_GOAL + 30, reached: true, streak: 1,
    });
    expect(todayProgress(goalOn(26, 27, 28), at(28)).streak).toBe(3);
  });

  it('is kept all of the next day, before the goal is reached', () => {
    const progress = goalOn(27, 28);
    expect(todayProgress(progress, at(29, 23, 59))).toEqual({ points: 0, reached: false, streak: 2 });
    expect(todayProgress(earn(progress, 4, at(29)), at(29)).streak).toBe(2);
  });

  it('ends after a whole missed day', () => {
    expect(todayProgress(goalOn(26, 27), at(29, 0)).streak).toBe(0);
    expect(todayProgress(goalOn(25, 26, 28), at(28)).streak).toBe(1);
  });

  it('ends after a day with points but no goal', () => {
    const progress = earn(goalOn(26, 27), DAILY_GOAL - 1, at(28));
    expect(todayProgress(progress, at(29)).streak).toBe(0);
  });

  it('survives flying west into the day before, without counting a day twice', () => {
    const progress = earn(goalOn(27, 28), DAILY_GOAL, at(27, 20));
    expect(todayProgress(progress, at(27, 20)).streak).toBe(2);
    expect(todayProgress(earn(progress, DAILY_GOAL, at(29)), at(29)).streak).toBe(3);
  });

  it('does not count a day twice after flying west with a finished day and a few points', () => {
    const early = earn(goalOn(27), 1, at(28, 1));
    const back = earn(early, DAILY_GOAL, at(27, 20));
    expect(todayProgress(early, at(27, 20))).toEqual({ points: DAILY_GOAL, reached: true, streak: 1 });
    expect(todayProgress(back, at(27, 20)).streak).toBe(1);
    expect(parseProgress(back)).toEqual(back);
    expect(todayProgress(back, at(28))).toEqual({ points: 0, reached: false, streak: 1 });
    expect(todayProgress(earn(back, DAILY_GOAL, at(28)), at(28)).streak).toBe(2);
  });

  it('starts afresh if the saved day is far in the future (a wrong clock)', () => {
    expect(todayProgress(goalOn(30, 31), at(28))).toEqual({ points: 0, reached: false, streak: 0 });
    expect(todayProgress(earn(goalOn(31), DAILY_GOAL, at(28)), at(28)).streak).toBe(1);
  });
});

describe('parseProgress', () => {
  it.each([
    ['nothing', NO_PROGRESS],
    ['a few points', earn(NO_PROGRESS, 3, at(28))],
    ['a streak reached today', goalOn(27, 28)],
    ['a streak from yesterday', earn(goalOn(27), 2, at(28))],
  ])('gives back what was saved (%s)', (_, progress) => {
    expect(parseProgress(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
  });

  const good = goalOn(27, 28);
  it.each([
    ['null', null],
    ['text', 'progress'],
    ['a list', []],
    ['no day', { ...good, day: undefined }],
    ['half a point', { ...good, points: 1.5 }],
    ['points below 0', { ...good, points: -1 }],
    ['an endless streak', { ...good, streak: 1e300 }],
    ['a streak without a day', { ...good, lastGoalDay: null }],
    ['a goal day without a streak', { ...good, streak: 0 }],
    ['a goal day in the future', { ...good, lastGoalDay: good.day + 1 }],
    ['a goal day long ago', { ...good, lastGoalDay: good.day - 2 }],
    ['a goal day that is text', { ...good, lastGoalDay: 'today' }],
  ])('starts from nothing for broken data (%s)', (_, data) => {
    expect(parseProgress(data)).toEqual(NO_PROGRESS);
  });
});

describe('points that do not match the goal day (saved under another DAILY_GOAL)', () => {
  const today = dayNumber(at(28));

  it('keeps the streak, and counts the day with the next point', () => {
    const saved = parseProgress({ day: today, points: DAILY_GOAL + 2, streak: 4, lastGoalDay: today - 1 });
    expect(todayProgress(saved, at(28))).toEqual({ points: DAILY_GOAL + 2, reached: false, streak: 4 });
    expect(todayProgress(addPoint(saved, at(28)), at(28))).toEqual({ points: DAILY_GOAL + 3, reached: true, streak: 5 });
  });

  it('keeps a day that was done as done, and counts it once', () => {
    const saved = parseProgress({ day: today, points: DAILY_GOAL - 3, streak: 4, lastGoalDay: today });
    expect(todayProgress(saved, at(28)).reached).toBe(true);
    expect(todayProgress(earn(saved, DAILY_GOAL, at(28)), at(28)).streak).toBe(4);
  });
});

describe('streakLabel', () => {
  it.each([
    [0, 'No streak yet'],
    [1, '1-day streak'],
    [12, '12-day streak'],
  ])('%s -> %s', (streak, label) => {
    expect(streakLabel(streak)).toBe(label);
  });
});
