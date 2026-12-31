import { describe, expect, it } from 'vitest';
import { MAX_REMOVED, parseSave, type Save } from './save.js';
import { MAX_SAVED_WORDS } from './word-list.js';

const word = (lemma: string) => ({
  lemma,
  meaning: 'bread',
  example: 'Du pain ?',
  exampleEnglish: 'Some bread?',
  addedAt: 1000,
  card: { reps: 2, interval: 6, ease: 2.5, lapses: 0, due: 2000 },
});
const SAVE: Save = {
  words: [word('un pain'), word('une baguette')],
  removed: [{ key: 'un croissant', at: 1500 }],
  progress: { day: 20_000, points: 4, streak: 3, lastGoalDay: 19_999 },
};
const EMPTY: Save = { words: [], removed: [], progress: { day: 0, points: 0, streak: 0, lastGoalDay: null } };

describe('parseSave', () => {
  it('reads a save back after a trip through JSON', () => {
    expect(parseSave(JSON.parse(JSON.stringify(SAVE)))).toEqual({ ok: true, value: SAVE });
    expect(parseSave(EMPTY)).toEqual({ ok: true, value: EMPTY });
  });

  it('leaves out fields it does not know', () => {
    const extra = { ...SAVE, chats: ['secret'], words: [{ ...word('un pain'), note: 'x' }] };
    expect(parseSave(extra)).toEqual({ ok: true, value: { ...SAVE, words: [word('un pain')] } });
  });

  it('accepts full lists, and nothing longer', () => {
    const words = Array.from({ length: MAX_SAVED_WORDS }, (_, i) => word(`mot ${i}`));
    const removed = Array.from({ length: MAX_REMOVED }, (_, i) => ({ key: `mot ${i}`, at: i }));
    expect(parseSave({ ...SAVE, words, removed }).ok).toBe(true);
    expect(parseSave({ ...SAVE, words: [...words, word('un de trop')] }).ok).toBe(false);
    expect(parseSave({ ...SAVE, removed: [...removed, { key: 'un de trop', at: 1 }] }).ok).toBe(false);
  });

  it.each<[string, unknown]>([
    ['nothing', null],
    ['a list', []],
    ['no words', { ...SAVE, words: undefined }],
    ['a word without a meaning', { ...SAVE, words: [word('un pain'), { ...word('un thé'), meaning: '' }] }],
    ['a word twice', { ...SAVE, words: [word('un pain'), word('Un pain')] }],
    ['a broken card, which would restart as new', { ...SAVE, words: [{ ...word('un pain'), card: { reps: -1 } }] }],
    ['a word without a card', { ...SAVE, words: [{ ...word('un pain'), card: undefined }] }],
    ['no progress', { ...SAVE, progress: undefined }],
    ['a streak that cannot be', { ...SAVE, progress: { ...SAVE.progress, lastGoalDay: 5 } }],
    ['no removed words', { ...SAVE, removed: undefined }],
    ['a removed word without a time', { ...SAVE, removed: [{ key: 'un thé' }] }],
    ['an empty removed word', { ...SAVE, removed: [{ key: '', at: 1 }] }],
    ['a removed word twice', { ...SAVE, removed: [{ key: 'a', at: 1 }, { key: 'a', at: 2 }] }],
    ['a huge removed word', { ...SAVE, removed: [{ key: 'a'.repeat(81), at: 1 }] }],
  ])('refuses %s', (_, data) => {
    expect(parseSave(data).ok).toBe(false);
  });
});
