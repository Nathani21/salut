import {
  DAILY_GOAL, PROGRESS_KEY, addPoint, parseProgress, streakLabel, todayProgress,
} from '../lib/progress.js';
import { loadJson, saveJson } from '../lib/storage.js';
import { browserStore, onStoreChange } from './browser-store.js';
import { el } from './dom.js';
import { onNewDay } from './new-day.js';

/** Sent on the window when this tab earns a point (`storage` only reaches other tabs). */
const EARNED = 'salut:earned';

/**
 * Count one message answered or one word reviewed towards today's goal. Returns a line to show
 * when this is the one that reaches it, otherwise null.
 */
export function earnPoint(): string | null {
  const store = browserStore();
  const now = Date.now();
  const before = parseProgress(loadJson(store, PROGRESS_KEY)); // read each time: another tab may have earned some
  const after = addPoint(before, now);
  if (!saveJson(store, PROGRESS_KEY, after)) return null;
  window.dispatchEvent(new Event(EARNED));
  const today = todayProgress(after, now);
  return today.reached && !todayProgress(before, now).reached
    ? `Daily goal reached! ${streakLabel(today.streak)}.`
    : null;
}

/**
 * Today's goal and the streak, for the sidebar. Made once and kept for as long as the app is
 * open, so it never stops listening.
 */
export function createGoal(): HTMLElement {
  const store = browserStore();
  const streak = el('span', { class: 'goal-streak' });
  const count = el('span', { class: 'goal-count' });
  const bar = el('progress', { attrs: { max: String(DAILY_GOAL), 'aria-label': 'Today\u2019s goal' } });
  const goal = el('div', { class: 'goal', attrs: { role: 'group', 'aria-label': 'Daily goal' } }, streak, count, bar);

  function render(): void {
    const today = todayProgress(parseProgress(loadJson(store, PROGRESS_KEY)), Date.now());
    streak.replaceChildren(
      el('span', { text: '\u{1f525}', attrs: { 'aria-hidden': 'true' } }),
      ' ',
      // The number is all that fits on a phone; the full words are for everyone else.
      el('span', { class: 'goal-short', text: String(today.streak), attrs: { 'aria-hidden': 'true' } }),
      el('span', { class: 'goal-long', text: streakLabel(today.streak) }),
    );
    count.textContent = today.reached ? 'Goal done \u2713' : `${today.points}/${DAILY_GOAL} today`;
    bar.value = today.reached ? DAILY_GOAL : Math.min(today.points, DAILY_GOAL);
    goal.classList.toggle('reached', today.reached);
    goal.title = `A message you send or a word you review is 1 point. ${DAILY_GOAL} points a day keep the streak.`;
  }

  render();
  window.addEventListener(EARNED, render);
  onStoreChange(PROGRESS_KEY, render);
  onNewDay(render);
  return goal;
}
