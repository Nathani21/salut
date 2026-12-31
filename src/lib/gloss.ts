import type { GlossaryEntry } from './chat.js';
import { straightApostrophes } from './french.js';
import { headword, wordForms, type Word } from './vocab.js';

/**
 * Tap-a-word: split a French line into words and the bits between them, and find a word's
 * meaning, first in the reply's own glossary, then in the beginner word list.
 */

export interface Token {
  text: string;
  /** True for a word that can be tapped; false for spaces and punctuation. */
  isWord: boolean;
}

/**
 * One tappable word. In order:
 *  - words that keep their apostrophe or hyphen, because the parts alone mean something else;
 *  - a shortened word before a vowel, with its apostrophe: l'eau is "l'" + "eau";
 *  - any run of letters, so "voulez-vous" is "voulez" + "vous".
 */
const WORD =
  /(?:aujourd['’ʼ]hui|quelqu['’ʼ]un|est-ce|peut-être|là-bas|rendez-vous|petit-déjeuner|petits-déjeuners|après-midi|week-end|week-ends|grand-mère|grand-père)(?!\p{L})|(?:jusqu|lorsqu|puisqu|qu|[cdjlmnst])['’ʼ](?=\p{L})|\p{L}+/giu;

/** The line split into words and the text between them. Joining the tokens gives the line back. */
export function tokenize(line: string): Token[] {
  const text = line.normalize('NFC');
  const tokens: Token[] = [];
  let end = 0;
  for (const match of text.matchAll(WORD)) {
    if (match.index > end) tokens.push({ text: text.slice(end, match.index), isWord: false });
    tokens.push({ text: match[0], isWord: true });
    end = match.index + match[0].length;
  }
  if (end < text.length) tokens.push({ text: text.slice(end), isWord: false });
  return tokens;
}

/** How words are compared: lowercase, straight apostrophes. Accents count: "ou" (or) is not "où" (where).
 * A key is its own key: lowercasing can undo NFC, so that comes last. */
export function wordKey(word: string): string {
  return straightApostrophes(word.normalize('NFC')).toLowerCase().normalize('NFC');
}

/**
 * The meaning of a tapped word, or null if neither the reply's glossary nor the word list knows it.
 * `next` is the word after it, needed for "s'": before il or ils it is "si" (if), otherwise "se".
 * One reply can hold both, so a glossary entry for "s'" only counts if its lemma is the right one.
 * A noun from the word list always shows its gender, even when the glossary left it out.
 */
export function lookupWord(
  word: string,
  glossary: readonly GlossaryEntry[],
  words: readonly Word[],
  next = '',
): GlossaryEntry | null {
  const key = wordKey(word);
  const reading = key !== "s'" ? null : /^ils?$/i.test(next) ? 'si' : 'se';
  const fromReply = glossary.find(
    (entry) => wordKey(entry.word) === key && (reading === null || wordKey(entry.lemma) === reading),
  );
  if (fromReply) {
    // "l'addition" hides the gender that the word list knows: "une addition".
    const bare = wordKey(fromReply.lemma).replace(/^l'\s*(?=\p{L})/u, '');
    const noun = words.find((w) => w.pos === 'noun' && wordKey(w.lemma) === bare);
    return noun ? { ...fromReply, lemma: headword(noun) } : fromReply;
  }
  const listKey = reading ?? key;
  const known = words.find((w) => wordForms(w).some((form) => wordKey(form) === listKey));
  return known ? { word, lemma: headword(known), meaning: known.meanings.join(', ') } : null;
}
