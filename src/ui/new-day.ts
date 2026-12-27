import { endOfDay } from '../lib/review-session.js';

/**
 * Runs `refresh` when the learner's day changes while a page is open: at midnight, or when they
 * come back to a tab that slept through it. Returns a function that stops watching.
 */
export function onNewDay(refresh: () => void): () => void {
  let today = endOfDay(Date.now());
  let timer: ReturnType<typeof setTimeout>;

  function check(): void {
    clearTimeout(timer);
    const now = Date.now();
    const changed = endOfDay(now) !== today;
    today = endOfDay(now);
    timer = setTimeout(check, today - now + 1);
    if (changed) refresh();
  }

  timer = setTimeout(check, today - Date.now() + 1);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', check);
    window.removeEventListener('focus', check);
  };
}
