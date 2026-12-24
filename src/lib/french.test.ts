import { describe, expect, it } from 'vitest';
import { keepPunctuation, straightApostrophes, stripAccents } from './french.js';

describe('stripAccents', () => {
  it.each([
    ['déjà', 'deja'],
    ['hôtel', 'hotel'],
    ['garçon', 'garcon'],
    ['Noël', 'Noel'],
    ['cœur', 'coeur'],
    ['ŒUVRE', 'OEUVRE'],
    ['æ Æ', 'ae AE'],
    ['pain', 'pain'],
    ['', ''],
  ])('%s -> %s', (input, expected) => {
    expect(stripAccents(input)).toBe(expected);
  });

  it('handles an accent typed as a separate combining mark', () => {
    expect(stripAccents('cafe\u0301')).toBe('cafe');
  });

  it('keeps apostrophes, hyphens and spaces', () => {
    expect(stripAccents("s'il vous plaît, là-bas")).toBe("s'il vous plait, la-bas");
  });
});

describe('straightApostrophes', () => {
  it('replaces curly apostrophes', () => {
    expect(straightApostrophes('l\u2019eau d\u02bcici')).toBe("l'eau d'ici");
  });

  it('leaves straight ones alone', () => {
    expect(straightApostrophes("l'eau")).toBe("l'eau");
  });
});

describe('keepPunctuation', () => {
  it('makes the space before ! ? : ; non-breaking', () => {
    expect(keepPunctuation('Salut ! Ça va ? Oui ; voici : un café')).toBe(
      'Salut\u00a0! Ça va\u00a0? Oui\u00a0; voici\u00a0: un café',
    );
  });

  it('keeps guillemets with their words', () => {
    expect(keepPunctuation('« bonjour »')).toBe('«\u00a0bonjour\u00a0»');
  });

  it('adds nothing when there is no space', () => {
    expect(keepPunctuation('Salut! Ça va, merci.')).toBe('Salut! Ça va, merci.');
  });
});
