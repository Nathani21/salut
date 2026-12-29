import { describe, expect, it } from 'vitest';
import { WORDS } from '../data/words.js';
import { lookupWord, tokenize, wordKey } from './gloss.js';

/** Just the tappable words of a line. */
const wordsOf = (line: string) => tokenize(line).filter((t) => t.isWord).map((t) => t.text);

describe('tokenize', () => {
  it('splits words from spaces and punctuation', () => {
    expect(tokenize('Salut, Inès !')).toEqual([
      { text: 'Salut', isWord: true },
      { text: ', ', isWord: false },
      { text: 'Inès', isWord: true },
      { text: ' !', isWord: false },
    ]);
  });

  it.each<[string, string[]]>([
    ["L'addition, s'il vous plaît.", ["L'", 'addition', "s'", 'il', 'vous', 'plaît']],
    ['J\u2019habite à Paris', ['J\u2019', 'habite', 'à', 'Paris']],
    ["Qu'est-ce que c'est ?", ["Qu'", 'est-ce', 'que', "c'", 'est']],
    ['Voulez-vous un thé ?', ['Voulez', 'vous', 'un', 'thé']],
    ["Aujourd'hui, le petit-déjeuner est là-bas.", ["Aujourd'hui", 'le', 'petit-déjeuner', 'est', 'là-bas']],
    ['Est-celui', ['Est', 'celui']],
    ["l' eau", ['l', 'eau']],
    ['Un cœur, dix-sept œufs', ['Un', 'cœur', 'dix', 'sept', 'œufs']],
  ])('finds the words of "%s"', (line, words) => {
    expect(wordsOf(line)).toEqual(words);
  });

  it.each(["'", '\u2019', '\u02bc'])('splits elisions and keeps aujourd\'hui whole with the apostrophe %s', (mark) => {
    expect(wordsOf(`l${mark}addition aujourd${mark}hui`)).toEqual([`l${mark}`, 'addition', `aujourd${mark}hui`]);
  });

  it('gives the line back when the tokens are joined', () => {
    for (const line of ["« Qu'est-ce que tu prends ? » dit l'homme.", "' - l' -ce", 'Ça va\u00a0?']) {
      expect(tokenize(line).map((t) => t.text).join('')).toBe(line);
    }
  });

  it('keeps an accent typed as a separate mark inside its word (NFC)', () => {
    expect(tokenize('cafe\u0301')).toEqual([{ text: 'café', isWord: true }]);
  });

  it('returns nothing for an empty line', () => {
    expect(tokenize('')).toEqual([]);
  });
});

describe('wordKey', () => {
  it('ignores case and the kind of apostrophe', () => {
    expect(wordKey('L\u2019')).toBe("l'");
    expect(wordKey('ÊTES')).toBe('êtes');
  });

  it('keeps accents, which change the meaning', () => {
    expect(wordKey('ou')).not.toBe(wordKey('où'));
  });
});

describe('lookupWord', () => {
  const glossary = [{ word: 'va', lemma: 'aller', meaning: 'goes' }];

  it("uses the reply's glossary first, ignoring case", () => {
    expect(lookupWord('Va', glossary, WORDS)).toEqual(glossary[0]);
  });

  it('falls back to the word list, showing a noun with its gender', () => {
    expect(lookupWord('Baguettes', [], WORDS)).toEqual({ word: 'Baguettes', lemma: 'une baguette', meaning: 'baguette' });
  });

  it.each([
    ['est', 'être'],
    ['suis', 'être'],
    ['voudrais', 'vouloir'],
    ['l\u2019', 'le'],
    ['bonne', 'bon'],
    ['où', 'où'],
    ['ou', 'ou'],
  ])('finds the form "%s" under "%s"', (form, lemma) => {
    expect(lookupWord(form, [], WORDS)?.lemma).toBe(lemma);
  });

  it('adds the gender when the glossary gives a bare noun, keeping its meaning', () => {
    const bare = [{ word: 'cartes', lemma: 'carte', meaning: 'menus' }];
    expect(lookupWord('cartes', bare, WORDS)).toEqual({ word: 'cartes', lemma: 'une carte', meaning: 'menus' });
  });

  it.each(["l'addition", 'L\u2019addition'])('shows the gender of a noun the glossary gives as %s', (lemma) => {
    const entry = [{ word: 'addition', lemma, meaning: 'bill' }];
    expect(lookupWord('addition', entry, WORDS)?.lemma).toBe('une addition');
  });

  it('keeps a noun with "l\'" that the word list does not know', () => {
    const entry = [{ word: 'arbre', lemma: "l'arbre", meaning: 'tree' }];
    expect(lookupWord('arbre', entry, WORDS)).toEqual(entry[0]);
  });

  it('reads "s\'" as "si" before il or ils, and as "se" before anything else', () => {
    expect(lookupWord("s'", [], WORDS, 'il')).toEqual({ word: "s'", lemma: 'si', meaning: 'if' });
    expect(lookupWord("S'", [], WORDS, 'ils')?.lemma).toBe('si');
    expect(lookupWord("s'", [], WORDS, 'appelle')?.lemma).toBe('se');
  });

  it('picks the right "s\'" from a glossary that has both, in either order', () => {
    const si = { word: "s'", lemma: 'si', meaning: 'if (glossary)' };
    const se = { word: "s'", lemma: 'se', meaning: 'herself (glossary)' };
    for (const both of [[si, se], [se, si]]) {
      expect(lookupWord("s'", both, WORDS, 'il')).toEqual(si);
      expect(lookupWord("s'", both, WORDS, 'appelle')).toEqual(se);
    }
  });

  it('uses the word list when the glossary only has the other "s\'"', () => {
    const si = { word: "s'", lemma: 'si', meaning: 'if' };
    expect(lookupWord("s'", [si], WORDS, 'appelle')?.lemma).toBe('se');
  });

  it('does not know an invented plural', () => {
    expect(lookupWord('eaux', [], WORDS)?.lemma).toBe('une eau');
    expect(lookupWord('eaus', [], WORDS)).toBe(null);
  });

  it('joins all meanings from the word list', () => {
    expect(lookupWord('pardon', [], WORDS)?.meaning).toBe('sorry, excuse me');
  });

  it('returns null for an unknown word', () => {
    expect(lookupWord('Nathaniel', glossary, WORDS)).toBe(null);
  });
});
