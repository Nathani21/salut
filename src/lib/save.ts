import { wordKey } from './gloss.js';
import { parseProgress, type Progress } from './progress.js';
import { err, ok, type Result } from './result.js';
import { parseWordList, type SavedWord, type WordList } from './word-list.js';

/**
 * What an account keeps: the words, the words that were removed, and the progress. Never the
 * conversations. Shared by the page and the server. Pure.
 */
export interface Save {
  words: WordList;
  /** So a word removed on one device isn't brought back by another that still has it. */
  removed: readonly RemovedWord[];
  progress: Progress;
}

export interface RemovedWord {
  /** The word as `wordKey` gives it. */
  key: string;
  /** When it was removed, in milliseconds since 1970. */
  at: number;
}

export const MAX_REMOVED = 1000;
/** Longer than a word can be: a few capitals become two characters in lowercase. */
const MAX_KEY = 240;

/**
 * A save from outside, all or nothing. Reading this browser's own storage drops a broken word and
 * keeps the rest; here that would quietly delete the word from the account, so it is an error.
 */
export function parseSave(data: unknown): Result<Save> {
  if (!isObject(data)) return err('The save is not an object.');
  const words = parseWordList(data.words);
  if (!Array.isArray(data.words) || words.length !== data.words.length) return err('The save has a broken word.');
  if (!words.every((word, i) => sameFields(word.card, (data.words as SavedWord[])[i]!.card))) {
    return err('The save has a broken review card.');
  }
  const progress = parseProgress(data.progress);
  if (!sameFields(progress, data.progress)) return err('The save has broken progress.');
  const removed = parseRemoved(data.removed);
  if (!removed) return err('The save has a broken removed word.');
  return ok({ words, removed, progress });
}

function parseRemoved(data: unknown): RemovedWord[] | null {
  if (!Array.isArray(data) || data.length > MAX_REMOVED) return null;
  const removed: RemovedWord[] = [];
  const seen = new Set<string>();
  for (const item of data) {
    if (!isObject(item)) return null;
    const { key, at } = item;
    if (typeof key !== 'string' || key === '' || key.length > MAX_KEY) return null;
    if (key !== wordKey(key) || seen.has(key)) return null; // any other form would never match its word
    if (typeof at !== 'number' || !Number.isFinite(at) || at < 0) return null;
    seen.add(key);
    removed.push({ key, at });
  }
  return removed;
}

/** True when `given` has every field of `parsed` with the same value: nothing had to be repaired. */
function sameFields(parsed: object, given: unknown): boolean {
  return isObject(given) && Object.entries(parsed).every(([name, value]) => given[name] === value);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
