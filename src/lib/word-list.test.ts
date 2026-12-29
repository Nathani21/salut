import { describe, expect, it } from 'vitest';
import { newCard, review } from './srs.js';
import { MAX_SAVED_WORDS, addWord, hasWord, parseWordList, removeWord, type SavedWord } from './word-list.js';

const NOW = Date.UTC(2026, 11, 26, 12);

const baguette = {
  lemma: 'une baguette',
  meaning: 'baguette',
  example: 'Vous voulez une baguette ?',
  exampleEnglish: 'Do you want a baguette?',
};
const prendre = { lemma: 'prendre', meaning: 'to take', example: 'Vous prenez un café ?', exampleEnglish: '' };
const saved = (word: typeof baguette, at = NOW): SavedWord => ({ ...word, addedAt: at, card: newCard(at) });

describe('addWord', () => {
  it('adds a word at the end, due straight away', () => {
    const list = addWord(addWord([], baguette, NOW), prendre, NOW + 5);
    expect(list).toEqual([saved(baguette), saved(prendre, NOW + 5)]);
    expect(list[0]?.card.due).toBe(NOW);
  });

  it('keeps a word that is already there, with its progress', () => {
    const list = [{ ...saved(baguette), card: review(newCard(NOW), 'good', NOW) }];
    expect(addWord(list, { ...baguette, lemma: 'Une baguette', meaning: 'other' }, NOW + 5)).toBe(list);
  });

  it('treats accents as different words (ou, où)', () => {
    const list = addWord(addWord([], { ...prendre, lemma: 'ou' }, NOW), { ...prendre, lemma: 'où' }, NOW);
    expect(list).toHaveLength(2);
  });

  it('does not change the list it was given', () => {
    const list = [saved(baguette)];
    addWord(list, prendre, NOW);
    expect(list).toEqual([saved(baguette)]);
  });

  it('stops at the limit', () => {
    const full = Array.from({ length: MAX_SAVED_WORDS }, (_, i) => saved({ ...baguette, lemma: `mot ${i}` }));
    expect(addWord(full, prendre, NOW)).toBe(full);
    expect(addWord(full.slice(1), prendre, NOW)).toHaveLength(MAX_SAVED_WORDS);
  });

  it.each([
    ['an empty word', { lemma: ' ' }],
    ['an empty meaning', { meaning: '' }],
    ['a word that is too long', { lemma: 'a'.repeat(81) }],
    ['a meaning that is too long', { meaning: 'a'.repeat(301) }],
    ['an example that is too long', { example: 'a'.repeat(1001) }],
  ])('refuses %s', (_, change) => {
    expect(addWord([], { ...baguette, ...change }, NOW)).toEqual([]);
  });
});

describe("a noun saved with l'", () => {
  const card = { reps: 3, interval: 8, ease: 2.5, lapses: 1, due: NOW };
  const elided = { ...saved({ ...baguette, lemma: "l'addition", meaning: 'bill' }), card };
  const gendered = { ...baguette, lemma: 'une addition', meaning: 'the bill', example: 'Une addition ?' };

  it('gets its gender on the same card, keeping everything else', () => {
    const list = [saved(prendre), elided];
    expect(addWord(list, gendered, NOW + 1)).toEqual([saved(prendre), { ...elided, lemma: 'une addition' }]);
    expect(list[1]).toBe(elided);
  });

  it('gets its gender even in a full list, and with a curly apostrophe', () => {
    const curly = { ...elided, lemma: 'L\u2019addition' };
    const others = Array.from({ length: MAX_SAVED_WORDS - 1 }, (_, i) => saved({ ...baguette, lemma: `mot ${i}` }));
    const list = addWord([curly, ...others], gendered, NOW);
    expect(list).toHaveLength(MAX_SAVED_WORDS);
    expect(list[0]?.lemma).toBe('une addition');
  });

  it('renames only the best known of two spellings, so a reload keeps both cards', () => {
    const spaced = { ...elided, lemma: "l' addition", card: { ...card, reps: 8 } };
    const list = addWord([elided, spaced], gendered, NOW);
    expect(list).toEqual([elided, { ...spaced, lemma: 'une addition' }]);
    expect(parseWordList(JSON.parse(JSON.stringify(list)))).toEqual(list);
  });

  it('is not saved again when the noun is there with its gender', () => {
    const list = [saved(gendered)];
    expect(hasWord(list, "l'addition")).toBe(true);
    expect(addWord(list, { ...baguette, lemma: "l'addition" }, NOW)).toBe(list);
  });

  it('is not mixed up with other words', () => {
    expect(hasWord([elided], 'une addition')).toBe(false);
    expect(hasWord([saved(gendered)], 'addition')).toBe(false);
    expect(addWord([elided], { ...baguette, lemma: 'une eau' }, NOW)).toHaveLength(2);
    expect(addWord([saved({ ...baguette, lemma: "l'" })], gendered, NOW)).toHaveLength(2);
  });
});

describe('hasWord and removeWord', () => {
  const list = [saved(baguette), saved(prendre)];

  it('finds a word whatever its case', () => {
    expect(hasWord(list, 'PRENDRE')).toBe(true);
    expect(hasWord(list, 'baguette')).toBe(false);
  });

  it('removes only that word', () => {
    expect(removeWord(list, 'Une baguette')).toEqual([saved(prendre)]);
    expect(removeWord(list, 'café')).toEqual(list);
    expect(list).toHaveLength(2);
  });
});

describe('parseWordList', () => {
  it('gives back what was saved', () => {
    const list = [{ ...saved(baguette), card: review(newCard(NOW), 'easy', NOW) }, saved(prendre)];
    expect(parseWordList(JSON.parse(JSON.stringify(list)))).toEqual(list);
  });

  it.each([[null], ['words'], [{}], [3]])('gives an empty list for %s', (data) => {
    expect(parseWordList(data)).toEqual([]);
  });

  it.each([
    ['not an object', 'baguette'],
    ['a list', []],
    ['a missing word', { ...saved(baguette), lemma: undefined }],
    ['a meaning that is not text', { ...saved(baguette), meaning: 3 }],
    ['a missing example', { ...saved(baguette), example: undefined }],
    ['a missing translation', { ...saved(baguette), exampleEnglish: null }],
    ['a broken date', { ...saved(baguette), addedAt: 'today' }],
  ])('leaves out a broken entry (%s) and keeps the rest', (_, broken) => {
    expect(parseWordList([broken, saved(prendre)])).toEqual([saved(prendre)]);
  });

  it.each([
    ['missing', undefined],
    ['reps below 0', { ...newCard(NOW), reps: -1 }],
    ['half a rep', { ...newCard(NOW), reps: 0.5 }],
    ['half a lapse', { ...newCard(NOW), lapses: 0.5 }],
    ['interval below 0', { ...newCard(NOW), interval: -1 }],
    ['lapses below 0', { ...newCard(NOW), lapses: -1 }],
    ['ease too low', { ...newCard(NOW), ease: 1 }],
    ['due not a number', { ...newCard(NOW), due: null }],
  ])('keeps a word with a broken review state (%s) as new', (_, card) => {
    expect(parseWordList([{ ...saved(baguette), card }])).toEqual([saved(baguette)]);
  });

  it('keeps the first of two copies of a word', () => {
    expect(parseWordList([saved(baguette), { ...saved(prendre), lemma: 'UNE baguette' }])).toEqual([saved(baguette)]);
  });

  it('stops at the limit', () => {
    const many = Array.from({ length: MAX_SAVED_WORDS + 5 }, (_, i) => saved({ ...baguette, lemma: `mot ${i}` }));
    expect(parseWordList(many)).toHaveLength(MAX_SAVED_WORDS);
  });
});
