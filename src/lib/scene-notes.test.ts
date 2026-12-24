import { describe, expect, it } from 'vitest';
import { findScene } from '../data/scenes.js';
import { WORDS } from '../data/words.js';
import type { ChatReply } from './chat.js';
import { correctionsSoFar, wordsMet } from './scene-notes.js';
import { addLearnerTurn, addReply, startTranscript, type Transcript } from './transcript.js';
import type { Word } from './vocab.js';

const scene = findScene('une-rencontre')!;

function reply(overrides: Partial<ChatReply>): ChatReply {
  return {
    reply: 'Bien.',
    translation: 'Good.',
    corrections: [],
    glossary: [],
    suggestions: [],
    goalReached: false,
    ...overrides,
  };
}

/** A transcript with one exchange per item: the learner's text, then the given reply. */
function chat(...exchanges: [string, Partial<ChatReply>][]): Transcript {
  let t = startTranscript(scene);
  for (const [text, r] of exchanges) t = addReply(addLearnerTurn(t, text), reply(r));
  return t;
}

const SMALL_LIST: Word[] = [
  { id: 'salut', lemma: 'salut', pos: 'interjection', meanings: ['hi', 'bye'] },
  { id: 'et', lemma: 'et', pos: 'conjunction', meanings: ['and'] },
];

describe('wordsMet', () => {
  it('finds words from the word list, once each, in the order they appeared', () => {
    // The opening line is "Salut ! Moi, c'est Inès. Comment tu t'appelles ?"
    const t = chat(['Salut !', { reply: 'Et toi ? Salut !' }]);
    expect(wordsMet(t, SMALL_LIST)).toEqual([
      { lemma: 'salut', meaning: 'hi, bye' },
      { lemma: 'et', meaning: 'and' },
    ]);
  });

  it("uses the reply's own glossary, by dictionary form", () => {
    const t = chat([
      'Je vais bien.',
      {
        reply: 'Tu vas bien ? Nous allons bien !',
        glossary: [
          { word: 'vas', lemma: 'aller', meaning: 'to go' },
          { word: 'allons', lemma: 'aller', meaning: 'to go' },
        ],
      },
    ]);
    expect(wordsMet(t, [])).toEqual([{ lemma: 'aller', meaning: 'to go' }]);
  });

  it('counts forms of one word as one, from the glossary or the word list', () => {
    const t = chat(['Oui.', { reply: 'Un café. Deux cafés !', glossary: [{ word: 'café', lemma: 'un café', meaning: 'coffee' }] }]);
    expect(wordsMet(t, WORDS).filter((w) => w.lemma === 'un café')).toHaveLength(1);
  });

  it("skips words with no meaning, and the learner's own lines", () => {
    const t = chat(['Et et et', { reply: 'Nathaniel, salut !' }]);
    expect(wordsMet(t, SMALL_LIST)).toEqual([{ lemma: 'salut', meaning: 'hi, bye' }]);
  });

  it("finds every word of the opening line but the name in the real word list", () => {
    expect(wordsMet(startTranscript(scene), WORDS).map((w) => w.lemma)).toEqual([
      'salut', 'moi', 'ce', 'être', 'comment', 'tu', 'te', 'appeler',
    ]);
  });
});

describe("wordsMet with s'", () => {
  it('tells "si" from "se" by the next word', () => {
    const t = chat(['Oui.', { reply: "S'il vient, elle s'appelle Inès." }]);
    const lemmas = wordsMet(t, WORDS).map((w) => w.lemma);
    expect(lemmas).toContain('si');
    expect(lemmas).toContain('se');
  });
});

describe('correctionsSoFar', () => {
  it('lists every correction, newest first', () => {
    const first = { youWrote: 'Je suis appelle', better: "Je m'appelle", why: '"My name is" is je m\'appelle.' };
    const second = { youWrote: 'un baguette', better: 'une baguette', why: 'Baguette is feminine.' };
    const t = chat(['Je suis appelle Nathaniel', { corrections: [first] }], ['un baguette', { corrections: [second] }]);
    expect(correctionsSoFar(t)).toEqual([second, first]);
  });

  it('is empty before any mistakes', () => {
    expect(correctionsSoFar(startTranscript(scene))).toEqual([]);
    expect(correctionsSoFar(chat(['Salut !', {}]))).toEqual([]);
  });
});
