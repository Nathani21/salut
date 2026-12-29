import { describe, expect, it } from 'vitest';
import { WORDS } from '../data/words.js';
import { SUGGESTED_GRADE, askedHint, askedMeaning, checkAnswer, directionOf, type Answer } from './recall.js';
import { newCard, review } from './srs.js';
import { headword } from './vocab.js';

describe('directionOf', () => {
  const card = newCard(0);

  it('starts with the meaning, and asks for the French once the word was remembered', () => {
    expect(directionOf(card)).toBe('meaning');
    for (const grade of ['hard', 'good', 'easy'] as const) expect(directionOf(review(card, grade, 0))).toBe('french');
  });

  it('goes back to the meaning after forgetting', () => {
    expect(directionOf(review(review(card, 'good', 0), 'again', 1))).toBe('meaning');
  });
});

describe('checkAnswer', () => {
  it.each<[string, string, Answer]>([
    ['une baguette', 'une baguette', 'right'],
    ['  Une   Baguette. ', 'une baguette', 'right'],
    ['la baguette', 'une baguette', 'right'],
    ['le pain', 'un pain', 'right'],
    ['un pain', 'le pain', 'right'],
    ['un baguette', 'une baguette', 'article'],
    ['le baguette', 'une baguette', 'article'],
    ['baguette', 'une baguette', 'article'],
    ["l'eau", 'une eau', 'article'],
    ['l\u2019eau', "l'eau", 'right'],
    ['un touriste', 'un/une touriste', 'right'],
    ['une touriste', 'un/une touriste', 'right'],
    ['touriste', 'un/une touriste', 'article'],
    ['des vacances', 'les vacances', 'right'],
    ['une vacances', 'les vacances', 'article'],
    ['cafe', 'un café', 'article'],
    ['un cafe', 'un café', 'accents'],
    ['cafe\u0301', 'café', 'right'],
    ['etre', 'être', 'accents'],
    ['ou', 'où', 'accents'],
    ['un coeur', 'un cœur', 'accents'],
    ['un', 'un', 'right'],
    ['une', 'un', 'wrong'],
    ['aujourd\u2019hui', "aujourd'hui", 'right'],
    ['le parler', 'parler', 'wrong'],
    ['salut', 'bonjour', 'wrong'],
    ['un croissant', 'une baguette', 'wrong'],
    ['', 'salut', 'empty'],
    [' ? ', 'salut', 'empty'],
  ])('"%s" for "%s" is %s', (typed, lemma, answer) => {
    expect(checkAnswer(typed, lemma)).toBe(answer);
  });

  it('accepts every word of the list as its own answer', () => {
    expect(WORDS.map(headword).filter((lemma) => checkAnswer(lemma, lemma) !== 'right')).toEqual([]);
  });

  it('suggests a grade for each answer', () => {
    expect(SUGGESTED_GRADE).toEqual({ right: 'good', accents: 'good', article: 'hard', wrong: 'again', empty: 'again' });
  });
});

describe('askedHint', () => {
  it.each<[string, string, string | null]>([
    ['A coffee, perfect!', 'un café', 'A coffee, perfect!'],
    ['Do you want a baguette?', 'une baguette', null],
    ['Two croissants, please.', 'un croissant', null],
    ['The cafe is open.', 'un café', null],
    ['I am tired.', 'un', 'I am tired.'],
    ['Unusual, no?', 'un', 'Unusual, no?'],
    ['', 'salut', null],
  ])('"%s" for "%s" gives %s', (line, lemma, hint) => {
    expect(askedHint(line, lemma)).toBe(hint);
  });
});

describe('askedMeaning', () => {
  it.each([
    ["to call (je m'appelle = my name is)", 'appeler', 'to call'],
    ['it, that (ça va ? = how are you?)', 'ça', 'it, that'],
    ['is it (est-ce que starts a question)', 'est-ce', 'is it'],
    ['bread (un pain)', 'un pain', 'bread'],
    ['your (tu)', 'ton', 'your (tu)'],
    ['bill (in a café)', 'une addition', 'bill (in a café)'],
    ['to go, to be (well)', 'aller', 'to go, to be (well)'],
    ['(oui = yes)', 'oui', '(oui = yes)'],
  ])('%s, for %s, asks "%s"', (meaning, lemma, asked) => {
    expect(askedMeaning(meaning, lemma)).toBe(asked);
  });

  it('never gives the answer away in a note, for any word of the list', () => {
    for (const word of WORDS) {
      const asked = askedMeaning(word.meanings.join(', '), headword(word));
      const notes = [...asked.matchAll(/\(([^)]*)\)/g)].map((m) => ` ${m[1]} `);
      expect(notes.filter((note) => note.includes('=') || note.includes(` ${word.lemma} `))).toEqual([]);
      expect(asked.length).toBeGreaterThan(0);
    }
  });
});
