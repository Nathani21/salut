import { wordKey } from './gloss.js';
import { MIN_EASE, newCard, type CardState } from './srs.js';

/**
 * The learner's own words: every word they tapped in a chat, with the line it came from and
 * its review state. Pure: functions return new lists and never change the one passed in.
 */

export interface SavedWord {
  /** Dictionary form, as shown: "une baguette", "vouloir". Unique in the list (see `wordKey`). */
  lemma: string;
  meaning: string;
  /** The character's line where the word was tapped, and its translation ("" if there was none). */
  example: string;
  exampleEnglish: string;
  /** When it was saved, in milliseconds since 1970. */
  addedAt: number;
  card: CardState;
}

export type WordList = readonly SavedWord[];

/** Room for a lot of chats, and small enough for localStorage. */
export const MAX_SAVED_WORDS = 1000;
const MAX_LEMMA = 80;
const MAX_MEANING = 300;
const MAX_EXAMPLE = 1000;

/** The storage key for the word list. */
export const WORDS_KEY = 'salut:words';

/** "addition" for "l'addition", which hides the gender; null for any other word. */
function elidedNoun(lemma: string): string | null {
  return /^l'\s*(\p{L}.*)$/u.exec(wordKey(lemma))?.[1] ?? null;
}

/** "addition" for "une addition", which shows the gender; null for any other word. */
function genderedNoun(lemma: string): string | null {
  return /^(?:un\/une|une|un)\s+(.+)$/u.exec(wordKey(lemma))?.[1] ?? null;
}

/** "l'addition" is there when "une addition" is. The other way round, `addWord` adds the gender. */
export function hasWord(list: WordList, lemma: string): boolean {
  const key = wordKey(lemma);
  const noun = elidedNoun(lemma);
  return list.some((word) => wordKey(word.lemma) === key || (noun !== null && genderedNoun(word.lemma) === noun));
}

/**
 * The list with this word at the end, ready for its first review. The same list comes back if
 * the word is already there (its progress is kept), the list is full, or a field is empty or too long.
 * "une addition" for a saved "l'addition" is the same word: that card gets the gender and keeps its progress.
 */
export function addWord(
  list: WordList,
  word: Pick<SavedWord, 'lemma' | 'meaning' | 'example' | 'exampleEnglish'>,
  now: number,
): WordList {
  const added = parseWord({ ...word, addedAt: now, card: newCard(now) });
  if (!added || hasWord(list, added.lemma)) return list;
  const noun = genderedNoun(added.lemma);
  if (noun !== null) {
    // Two can match ("l'addition" and "l' addition"). Only the best known one is renamed: two equal
    // lemmas would lose a card on the next load.
    const [best] = list.filter((saved) => elidedNoun(saved.lemma) === noun).sort((a, b) => b.card.reps - a.card.reps);
    if (best) return list.map((saved) => (saved === best ? { ...saved, lemma: added.lemma } : saved));
  }
  if (list.length >= MAX_SAVED_WORDS) return list;
  return [...list, added];
}

export function removeWord(list: WordList, lemma: string): WordList {
  const key = wordKey(lemma);
  return list.filter((word) => wordKey(word.lemma) !== key);
}

/**
 * The list from saved data, which could be anything. A broken entry is left out without losing
 * the others; a word whose review state is broken is kept and starts again as new.
 */
export function parseWordList(data: unknown): WordList {
  if (!Array.isArray(data)) return [];
  const words: SavedWord[] = [];
  const seen = new Set<string>();
  for (const item of data) {
    if (words.length >= MAX_SAVED_WORDS) break;
    const word = parseWord(item);
    if (!word || seen.has(wordKey(word.lemma))) continue;
    seen.add(wordKey(word.lemma));
    words.push(word);
  }
  return words;
}

function parseWord(data: unknown): SavedWord | null {
  if (!isObject(data)) return null;
  const { lemma, meaning, example, exampleEnglish, addedAt, card } = data;
  if (!isText(lemma, MAX_LEMMA) || lemma.trim() === '') return null;
  if (!isText(meaning, MAX_MEANING) || meaning.trim() === '') return null;
  if (!isText(example, MAX_EXAMPLE) || !isText(exampleEnglish, MAX_EXAMPLE)) return null;
  if (!isNumber(addedAt)) return null;
  return { lemma, meaning, example, exampleEnglish, addedAt, card: parseCard(card) ?? newCard(addedAt) };
}

function parseCard(data: unknown): CardState | null {
  if (!isObject(data)) return null;
  const { reps, interval, ease, lapses, due } = data;
  if (!isNumber(reps) || !isNumber(interval) || !isNumber(ease) || !isNumber(lapses) || !isNumber(due)) return null;
  if (!Number.isInteger(reps) || !Number.isInteger(lapses)) return null;
  if (reps < 0 || interval < 0 || lapses < 0 || ease < MIN_EASE) return null;
  return { reps, interval, ease, lapses, due };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max;
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
