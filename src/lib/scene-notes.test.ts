import { describe, expect, it } from 'vitest';
import { findScene } from '../data/scenes.js';
import { WORDS } from '../data/words.js';
import type { ChatReply } from './chat.js';
import { correctionsSoFar, wordsMet } from './scene-notes.js';
import { addLearnerTurn, addReply, startTranscript, type Transcript } from './transcript.js';
import type { Word } from './vocab.js';

const scene = findScene('salve-forum')!;

function reply(overrides: Partial<ChatReply>): ChatReply {
  return {
    reply: 'Bene.',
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
  { id: 'salve', lemma: 'salvē', pos: 'interjection', meanings: ['hello', 'be well'] },
  { id: 'et', lemma: 'et', pos: 'conjunction', meanings: ['and', 'also'] },
];

describe('wordsMet', () => {
  it('finds words from the word list, once each, in the order they appeared', () => {
    // The opening line is "Salvē! Ego sum Mārcus. Quid est nōmen tibi?"
    const t = chat(['Salvē!', { reply: 'Et tū, salvē!' }]);
    expect(wordsMet(t, SMALL_LIST).map((w) => w.lemma)).toEqual(['salvē', 'et']);
    expect(wordsMet(t, SMALL_LIST).find((w) => w.lemma === 'et')).toEqual({ lemma: 'et', meaning: 'and, also' });
  });

  it("uses the reply's own glossary, by dictionary form", () => {
    const t = chat([
      'Bene valeō.',
      {
        reply: 'Valēs? Valētis!',
        glossary: [
          { word: 'Valēs', lemma: 'valeō', meaning: 'to be well' },
          { word: 'Valētis', lemma: 'valeō', meaning: 'to be well' },
        ],
      },
    ]);
    expect(wordsMet(t, []).filter((w) => w.lemma === 'valeō')).toEqual([{ lemma: 'valeō', meaning: 'to be well' }]);
  });

  it('counts the same word with or without macrons as one', () => {
    const t = chat(['Salve!', { reply: 'Salve! Salvē!' }]);
    expect(wordsMet(t, SMALL_LIST).filter((w) => w.lemma === 'salvē')).toHaveLength(1);
  });

  it("skips words with no meaning, and the learner's own lines", () => {
    const t = chat(['Et et et', { reply: 'Nathaniel, salvē!' }]);
    expect(wordsMet(t, SMALL_LIST)).toEqual([{ lemma: 'salvē', meaning: 'hello, be well' }]);
  });

  it("finds the opening line's words in the real word list", () => {
    expect(wordsMet(startTranscript(scene), WORDS).length).toBeGreaterThan(0);
  });
});

describe('correctionsSoFar', () => {
  it('lists every correction, newest first', () => {
    const first = { youWrote: 'Nomen mihi es', better: 'Nōmen mihi est', why: '"est" means "is".' };
    const second = { youWrote: 'Bene vales', better: 'Bene valeō', why: '"I am well" is valeō.' };
    const t = chat(['Nomen mihi es Nathaniel', { corrections: [first] }], ['Bene vales', { corrections: [second] }]);
    expect(correctionsSoFar(t)).toEqual([second, first]);
  });

  it('is empty before any mistakes', () => {
    expect(correctionsSoFar(startTranscript(scene))).toEqual([]);
    expect(correctionsSoFar(chat(['Salvē!', {}]))).toEqual([]);
  });
});
