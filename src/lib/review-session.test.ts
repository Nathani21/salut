import { describe, expect, it } from 'vitest';
import {
  SESSION_SIZE, dueLabel, dueWords, endOfDay, gradeWord, nextDue, nextInSession, sameCard, startSession, stillToReview,
} from './review-session.js';
import { DAY_MS, newCard, review } from './srs.js';
import type { SavedWord } from './word-list.js';

/** Local time, because "today" is the learner's own day. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const NOW = at(27, 14);

const word = (lemma: string, due: number): SavedWord => ({
  lemma, meaning: 'x', example: '', exampleEnglish: '', addedAt: 0, card: { ...newCard(0), due },
});

describe('dueWords', () => {
  it('gives the words due by the end of today, longest overdue first', () => {
    const list = [
      word('tonight', at(27, 23, 59)),
      word('tomorrow', at(28, 0)),
      word('last week', at(20, 9)),
      word('now', NOW),
    ];
    expect(dueWords(list, NOW).map((w) => w.lemma)).toEqual(['last week', 'now', 'tonight']);
    expect(list.map((w) => w.lemma)[0]).toBe('tonight'); // the list itself keeps its order
  });

  it('includes a word learned late last evening, from the next morning', () => {
    const card = review(newCard(at(26, 22)), 'good', at(26, 22)); // due 22:00 today
    const list = [{ ...word('café', 0), card }];
    expect(dueWords(list, at(26, 23))).toEqual([]);
    expect(dueWords(list, at(27, 8))).toHaveLength(1);
  });

  it('ends the day at midnight', () => {
    expect(endOfDay(NOW)).toBe(at(28, 0) - 1);
  });
});

describe('gradeWord', () => {
  const list = [word('un café', NOW), word('le', NOW)];

  it('moves only the graded word', () => {
    const after = gradeWord(list, 'Un café', 'good', NOW);
    expect(after[0]?.card).toEqual(review(list[0]!.card, 'good', NOW));
    expect(after[0]?.card.due).toBe(NOW + DAY_MS);
    expect(after[1]).toBe(list[1]);
    expect(list[0]?.card.due).toBe(NOW); // the old list is unchanged
  });

  it('gives back the same list for a word that is gone', () => {
    expect(gradeWord(list, 'un thé', 'good', NOW)).toBe(list);
  });
});

describe('sameCard', () => {
  const card = newCard(NOW);

  it('is true for an equal card', () => {
    expect(sameCard(card, { ...card })).toBe(true);
  });

  it.each(['reps', 'interval', 'ease', 'lapses', 'due'] as const)('is false when %s changed', (field) => {
    expect(sameCard(card, { ...card, [field]: card[field] + 1 })).toBe(false);
  });
});

describe('a session', () => {
  it('takes the most overdue words, up to its size', () => {
    const list = Array.from({ length: SESSION_SIZE + 5 }, (_, i) => word(`mot ${i}`, NOW - i));
    const session = startSession(list, NOW);
    expect(session).toHaveLength(SESSION_SIZE);
    expect(session[0]).toBe(`mot ${SESSION_SIZE + 4}`);
  });

  it('brings a forgotten word back at the end, and drops the others', () => {
    expect(nextInSession(['a', 'b', 'c'], 'again')).toEqual(['b', 'c', 'a']);
    expect(nextInSession(['a', 'b', 'c'], 'hard')).toEqual(['b', 'c']);
    expect(nextInSession(['a'], 'again')).toEqual(['a']);
    expect(nextInSession(['a'], 'easy')).toEqual([]);
    expect(nextInSession([], 'again')).toEqual([]);
  });
});

describe('stillToReview', () => {
  const graded = (lemma: string, grade: 'again' | 'hard' | 'good' | 'easy', now: number) => ({
    ...word(lemma, now),
    card: review(newCard(now), grade, now),
  });

  it('keeps due words, in order', () => {
    expect(stillToReview(['b', 'a'], [word('a', NOW), word('b', NOW - DAY_MS)], NOW)).toEqual(['b', 'a']);
  });

  it('drops removed words', () => {
    expect(stillToReview(['a', 'gone'], [word('a', NOW)], NOW)).toEqual(['a']);
  });

  it.each(['hard', 'good', 'easy'] as const)('drops a word graded %s in another tab', (grade) => {
    expect(stillToReview(['a', 'b'], [graded('a', grade, NOW), word('b', NOW)], NOW)).toEqual(['b']);
  });

  it.each([
    ['in the afternoon', NOW],
    ['just before midnight, so it is due tomorrow', at(27, 23, 55)],
  ])('keeps a word forgotten %s', (_, now) => {
    expect(stillToReview(['a'], [graded('a', 'again', now)], now)).toEqual(['a']);
  });

  it('drops a forgotten word once it is graded Good in another tab', () => {
    const late = at(27, 23, 55);
    const forgotten = graded('a', 'again', late);
    const card = review(forgotten.card, 'good', late);
    expect(stillToReview(['a'], [{ ...forgotten, card }], late)).toEqual([]);
  });
});

describe('dueLabel', () => {
  it.each([
    [at(20, 9), 'today'],
    [at(27, 23, 59), 'today'],
    [at(28, 0), 'tomorrow'],
    [at(28, 23), 'tomorrow'],
    [at(29, 1), 'in 2 days'],
    [NOW + 59 * DAY_MS, 'in 59 days'],
    [NOW + 60 * DAY_MS, 'in 2 months'],
    [NOW + 365 * DAY_MS, 'in 12 months'],
    [NOW + 730 * DAY_MS, 'in 2 years'],
  ])('%s -> %s', (due, label) => {
    expect(dueLabel(due, NOW)).toBe(label);
  });
});

describe('nextDue', () => {
  it('finds the earliest word', () => {
    expect(nextDue([word('a', 30), word('b', 10), word('c', 20)])).toBe(10);
  });

  it('is null for an empty list', () => {
    expect(nextDue([])).toBe(null);
  });
});
