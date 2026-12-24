import { describe, expect, it } from 'vitest';
import { baseId, checkWords, headword, wordForms, type Adjective, type Noun, type Verb, type Word } from './vocab.js';

const noun: Noun = { id: 'cle', lemma: 'clé', pos: 'noun', gender: 'f', meanings: ['key'] };
const verb: Verb = {
  id: 'parler', lemma: 'parler', pos: 'verb', present: ['parle', 'parles', 'parle', 'parlons', 'parlez', 'parlent'], meanings: ['to speak'],
};
const adjective: Adjective = { id: 'bon', lemma: 'bon', pos: 'adjective', feminine: 'bonne', meanings: ['good'] };
const article: Word = { id: 'le', lemma: 'le', pos: 'determiner', forms: ['la', "l'", 'les'], meanings: ['the'] };

/** Problems for one word, without the "word 1 (id): " prefix. */
function problemsFor(word: Word): string[] {
  return checkWords([word]).map((p) => p.replace(/^word \d+ \([^)]*\): /, ''));
}

describe('baseId', () => {
  it.each([
    ['café', 'cafe'],
    ['Être', 'etre'],
    ['cœur', 'coeur'],
    ["aujourd'hui", 'aujourdhui'],
    ['aujourd\u2019hui', 'aujourdhui'],
    ['petit-déjeuner', 'petit-dejeuner'],
  ])('%s -> %s', (lemma, id) => {
    expect(baseId(lemma)).toBe(id);
  });
});

describe('headword', () => {
  it('shows a noun with its gender', () => {
    expect(headword(noun)).toBe('une clé');
    expect(headword({ ...noun, id: 'the', lemma: 'thé', gender: 'm' })).toBe('un thé');
    expect(headword({ ...noun, id: 'touriste', lemma: 'touriste', gender: 'mf' })).toBe('un/une touriste');
  });

  it('shows a plural-only noun with "les"', () => {
    expect(headword({ ...noun, id: 'vacances', lemma: 'vacances', pluralOnly: true })).toBe('les vacances');
  });

  it('shows other words as they are', () => {
    expect(headword(verb)).toBe('parler');
  });
});

describe('wordForms', () => {
  it('adds the regular plural of a noun', () => {
    expect(wordForms(noun)).toEqual(['clé', 'clés']);
  });

  it('uses an irregular plural instead of adding -s', () => {
    expect(wordForms({ ...noun, id: 'eau', lemma: 'eau', plural: 'eaux' })).toEqual(['eau', 'eaux']);
  });

  it('adds no -s after s, x or z', () => {
    expect(wordForms({ ...noun, id: 'prix', lemma: 'prix' })).toEqual(['prix']);
  });

  it('adds the feminine and both plurals of an adjective', () => {
    expect(wordForms(adjective)).toEqual(['bon', 'bonne', 'bons', 'bonnes']);
  });

  it('adds the present tense of a verb, each spelling once', () => {
    expect(wordForms(verb)).toEqual(['parler', 'parle', 'parles', 'parlons', 'parlez', 'parlent']);
  });

  it('adds the listed forms, and no plural for other words', () => {
    expect(wordForms(article)).toEqual(['le', 'la', "l'", 'les']);
  });
});

describe('checkWords', () => {
  it('accepts good words', () => {
    expect(checkWords([noun, verb, adjective, article])).toEqual([]);
  });

  it('accepts an id with a suffix for homographs', () => {
    expect(problemsFor({ ...noun, id: 'cle-key' })).toEqual([]);
  });

  it('reports duplicate ids with the word number', () => {
    expect(checkWords([noun, adjective, noun])).toEqual(['word 3 (cle): duplicate id']);
  });

  it('reports a spelling that belongs to two words, ignoring case', () => {
    const other: Word = { id: 'cles', lemma: 'Clés', pos: 'adverb', meanings: ['x'] };
    expect(checkWords([noun, other])).toEqual(['word 2 (cles): "Clés" already belongs to "cle"']);
  });

  it('treats an accent as a different spelling (ou, où)', () => {
    expect(
      checkWords([
        { id: 'ou-or', lemma: 'ou', pos: 'conjunction', meanings: ['or'] },
        { id: 'ou-where', lemma: 'où', pos: 'adverb', meanings: ['where'] },
      ]),
    ).toEqual([]);
  });

  it.each([
    ['uppercase', 'Cle'],
    ['accent', 'clé'],
    ['space', 'c le'],
    ['empty', ''],
  ])('rejects a bad id (%s)', (_, id) => {
    expect(problemsFor({ ...noun, id })).toContain('id must be lowercase letters, with optional -suffix');
  });

  it('rejects an id that does not match the lemma', () => {
    expect(problemsFor({ ...noun, id: 'key' })).toEqual(['id should be "cle" (or "cle-something")']);
  });

  it('rejects an accent typed as a separate combining mark', () => {
    expect(problemsFor({ ...noun, lemma: 'cle\u0301' })).toContain('lemma "cle\u0301" is not a French word');
  });

  it.each<[string, string[]]>([
    ['no meanings', []],
    ['empty meaning', ['']],
    ['untrimmed meaning', [' key']],
  ])('rejects bad meanings (%s)', (_, meanings) => {
    expect(problemsFor({ ...noun, meanings }).length).toBe(1);
  });

  it('rejects bad extra forms', () => {
    expect(problemsFor({ ...article, forms: ['la,'] })).toEqual(['forms must be French words']);
  });

  it('rejects verbs without six good present-tense forms', () => {
    expect(problemsFor({ ...verb, present: verb.present.slice(0, 5) })).toEqual(['verbs need 6 present-tense forms']);
    expect(problemsFor({ ...verb, present: [...verb.present.slice(0, 5), 'parlent.'] })).toEqual([
      'present-tense forms must be French words',
    ]);
  });

  it('rejects a noun with a bad plural', () => {
    expect(problemsFor({ ...noun, plural: '' })).toEqual(['the plural must be a French word']);
  });

  it('rejects an adjective with a bad feminine', () => {
    expect(problemsFor({ ...adjective, feminine: '' })).toContain('the feminine must be a French word');
  });
});
