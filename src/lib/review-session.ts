import { wordKey } from './gloss.js';
import { isDue, review, type CardState, type Grade } from './srs.js';
import type { SavedWord, WordList } from './word-list.js';

/**
 * One sitting of review: which words are due, in what order, and what happens after each grade.
 * Pure. "Today" is the learner's own day, so times are read in the device's time zone.
 */

/** Short enough to finish. If more words are due, another session follows. */
export const SESSION_SIZE = 20;

/** The last millisecond of the day `now` is in. Words due later today can be reviewed now. */
export function endOfDay(now: number): number {
  return new Date(now).setHours(23, 59, 59, 999);
}

/** The words to review today, longest overdue first. */
export function dueWords(list: WordList, now: number): SavedWord[] {
  const end = endOfDay(now);
  return list.filter((word) => isDue(word.card, end)).sort((a, b) => a.card.due - b.card.due);
}

/** The list with one word graded. The same list comes back if the word isn't in it. */
export function gradeWord(list: WordList, lemma: string, grade: Grade, now: number): WordList {
  const key = wordKey(lemma);
  if (!list.some((word) => wordKey(word.lemma) === key)) return list;
  return list.map((word) => (wordKey(word.lemma) === key ? { ...word, card: review(word.card, grade, now) } : word));
}

/** True when nothing about a card's schedule has changed, for example in another tab. */
export function sameCard(a: CardState, b: CardState): boolean {
  return (
    a.reps === b.reps && a.interval === b.interval && a.ease === b.ease && a.lapses === b.lapses && a.due === b.due
  );
}

/** The words of a new session, by lemma. */
export function startSession(list: WordList, now: number): string[] {
  return dueWords(list, now)
    .slice(0, SESSION_SIZE)
    .map((word) => word.lemma);
}

/**
 * The part of the queue still worth showing, given the latest saved words. Leaves out words that
 * were removed, or reviewed in another tab and no longer due. A forgotten word (`reps` is 0) always
 * stays: it is due in ten minutes, which can be after midnight, but belongs to this session.
 */
export function stillToReview(queue: readonly string[], list: WordList, now: number): string[] {
  const end = endOfDay(now);
  return queue.filter((lemma) => {
    const word = list.find((w) => wordKey(w.lemma) === wordKey(lemma));
    return word !== undefined && (word.card.reps === 0 || isDue(word.card, end));
  });
}

/** The queue after grading its first word: a forgotten word comes back at the end. */
export function nextInSession(queue: readonly string[], grade: Grade): string[] {
  const [first, ...rest] = queue;
  return grade === 'again' && first !== undefined ? [...rest, first] : rest;
}

/** When a word is next due, in words: "today", "tomorrow", "in 6 days", "in 3 months". */
export function dueLabel(due: number, now: number): string {
  // Noon to noon, so a day that is an hour shorter or longer still counts as one day.
  const noon = (time: number) => new Date(time).setHours(12, 0, 0, 0);
  const days = Math.round((noon(due) - noon(now)) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days < 60) return `in ${days} days`;
  if (days < 730) return `in ${Math.round(days / 30)} months`;
  return `in ${Math.round(days / 365)} years`;
}

/** When the next word comes up, or null for an empty list. */
export function nextDue(list: WordList): number | null {
  return list.length === 0 ? null : Math.min(...list.map((word) => word.card.due));
}
