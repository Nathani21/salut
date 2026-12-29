import { straightApostrophes, stripAccents } from './french.js';
import type { CardState, Grade } from './srs.js';

/**
 * Which way a flashcard is asked, and checking a typed French answer. Pure. The check only
 * suggests a grade: another word can be just as good, so the learner has the last say.
 */

/**
 * "meaning": the French is shown, what does it mean? "french": the English is shown, how do you
 * say it? A word is asked in French once it was remembered; forgetting it (`reps` back to 0)
 * makes it easy again.
 */
export type Direction = 'meaning' | 'french';

/** The direction to ask a card in now: its meaning while it is new or forgotten, else its French. */
export function directionOf(card: CardState): Direction {
  return card.reps === 0 ? 'meaning' : 'french';
}

/**
 * - "right": the word, whatever its capitals, end punctuation or kind of apostrophe
 * - "accents": right except for the accents
 * - "article": the right noun with the wrong article, or with none that shows its gender
 * - "unsure": the right noun with "un" or "une", when the card itself only says "l'"
 * - "wrong": anything else
 * - "empty": nothing typed
 */
export type Answer = 'right' | 'accents' | 'article' | 'unsure' | 'wrong' | 'empty';

/** The grade to offer first after each answer. */
export const SUGGESTED_GRADE: Record<Answer, Grade> = {
  right: 'good',
  accents: 'good',
  article: 'hard',
  unsure: 'good',
  wrong: 'again',
  empty: 'again',
};

/** What an article says about its noun: "un" and "le" are the same answer, "l'" shows nothing. */
const ARTICLES: Record<string, 'm' | 'f' | 'mf' | 'plural' | 'unclear'> = {
  un: 'm', le: 'm', une: 'f', la: 'f', 'un/une': 'mf', 'le/la': 'mf', les: 'plural', des: 'plural', "l'": 'unclear',
};

interface Parts {
  article: string | null;
  word: string;
}

/** "une baguette" is "une" + "baguette"; "un" alone is a word, not an article. */
function split(text: string): Parts {
  const match = /^(un\/une|le\/la|une|un|les|le|la|des)\s+(.+)$|^(l')\s*(.+)$/.exec(text);
  if (!match) return { article: null, word: text };
  return { article: match[1] ?? match[3]!, word: match[2] ?? match[4]! };
}

function clean(text: string): string {
  return straightApostrophes(text.normalize('NFC'))
    .toLowerCase()
    .replace(/[\s.,;:!?…]+$/u, '')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Compares what was typed with the saved French ("une baguette", "l'eau", "vouloir"); see `Answer` for the results. */
export function checkAnswer(typed: string, lemma: string): Answer {
  const answer = split(clean(typed));
  const right = split(clean(lemma));
  if (answer.word === '') return 'empty';
  if (stripAccents(answer.word) !== stripAccents(right.word)) return 'wrong';

  if (right.article !== null) {
    const wanted = ARTICLES[right.article]!;
    const given = answer.article === null ? 'unclear' : ARTICLES[answer.article]!;
    const either = wanted === 'mf' && (given === 'm' || given === 'f');
    const unsure = wanted === 'unclear' && (given === 'm' || given === 'f');
    if (given !== wanted && !either && !unsure) return 'article';
    if (unsure && answer.word === right.word) return 'unsure'; // an accent slip is worth more to mention
  } else if (answer.article !== null) {
    return 'wrong'; // "le parler" is not the verb "parler"
  }
  return answer.word === right.word ? 'right' : 'accents';
}

/**
 * True when an English text holds the French word, so showing it would give the answer away.
 * Accents don't hide it ("cafe" for "café"), nor do quotes, a plural or "'s": only a letter
 * right before or after makes it another word.
 */
function givesAway(english: string, lemma: string): boolean {
  const plain = (text: string): string => stripAccents(clean(text));
  const word = plain(split(clean(lemma)).word).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{M}])${word}s?(?![\\p{L}\\p{M}])`, 'u').test(plain(english));
}

/** The English example line as a hint, or null when there is none or it gives the answer away. */
export function askedHint(exampleEnglish: string, lemma: string): string | null {
  return exampleEnglish === '' || givesAway(exampleEnglish, lemma) ? null : exampleEnglish;
}

/**
 * A meaning as a question, without anything that gives the French away: "coffee, café" asks
 * "coffee", and "to call (je m'appelle = my name is)" asks "to call". Null when nothing is left,
 * as for "croissant": such a word can only be asked the other way round.
 */
export function askedMeaning(meaning: string, lemma: string): string | null {
  const asked = meaning
    .replace(/\s*\(([^)]*)\)/g, (note, inside: string) =>
      inside.includes('=') || givesAway(inside, lemma) ? '' : note,
    )
    // Commas and slashes between meanings, not those inside brackets.
    .split(/\s*[,;\/]\s*(?![^(]*\))/)
    .filter((part) => part.trim() !== '' && !givesAway(part, lemma))
    .join(', ')
    .trim();
  // Checked again as a whole: a French phrase with a comma is never inside one part.
  return asked === '' || givesAway(asked, lemma) ? null : asked;
}
