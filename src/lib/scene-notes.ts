import type { Correction, GlossaryEntry } from './chat.js';
import { lookupWord, tokenize, wordKey } from './gloss.js';
import type { Transcript } from './transcript.js';
import type { Word } from './vocab.js';

/**
 * What the side panel of a chat shows: the words met so far and the learner's corrections.
 * Pure, worked out from the transcript each time, so nothing extra is saved.
 */

/** A word the learner has met in this scene, by its dictionary form. */
export interface MetWord {
  lemma: string;
  meaning: string;
}

/**
 * Every word in the character's lines that has a meaning (from that reply's glossary, else the
 * beginner word list), once per dictionary form, in the order they first appeared.
 */
export function wordsMet(transcript: Transcript, words: readonly Word[]): MetWord[] {
  const seen = new Map<string, MetWord>();
  for (const turn of transcript.turns) {
    if (turn.role !== 'character') continue;
    const glossary: readonly GlossaryEntry[] = turn.glossary ?? [];
    const tokens = tokenize(turn.text);
    for (const [index, token] of tokens.entries()) {
      if (!token.isWord) continue;
      const entry = lookupWord(token.text, glossary, words, tokens[index + 1]?.text);
      if (!entry) continue;
      const key = wordKey(entry.lemma);
      if (!seen.has(key)) seen.set(key, { lemma: entry.lemma, meaning: entry.meaning });
    }
  }
  return [...seen.values()];
}

/** The learner's corrections in this scene, newest first (the latest is the most useful). */
export function correctionsSoFar(transcript: Transcript): Correction[] {
  return transcript.turns
    .filter((turn) => turn.role === 'learner')
    .flatMap((turn) => turn.corrections ?? [])
    .reverse();
}
