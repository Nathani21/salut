import { describe, expect, it } from 'vitest';
import { checkWords } from '../lib/vocab.js';
import { WORDS } from './words.js';

describe('the word list', () => {
  it('has no problems', () => {
    expect(checkWords(WORDS)).toEqual([]);
  });

  it('starts with "salut"', () => {
    expect(WORDS[0]?.lemma).toBe('salut');
  });

  it('has a reasonable size for a starter list', () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(100);
  });
});
