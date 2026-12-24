import { straightApostrophes, stripAccents } from './french.js';

/**
 * Vocabulary types and the rules every word in the word list must follow.
 * The list itself is in `src/data/words.ts`; a test runs `checkWords` on it,
 * so a typo in the data fails CI instead of reaching the site.
 */

/** Masculine, feminine, or both ("un touriste, une touriste"). */
export type Gender = 'm' | 'f' | 'mf';

interface BaseWord {
  /** Lowercase, no accents or apostrophes. Homographs get a suffix: `ou-where`. */
  id: string;
  /** Dictionary headword: `café`, `être`, `bon`. Straight apostrophes. */
  lemma: string;
  /** English meanings, most common first. */
  meanings: string[];
  /** Other forms that should show this word when tapped: `les` and `l'` for `le`, `belles` for `beau`. */
  forms?: string[];
}

export interface Noun extends BaseWord {
  pos: 'noun';
  gender: Gender;
  /** The plural, when it isn't the singular + s: `eaux`, `petits-déjeuners`. */
  plural?: string;
  /** Only used in the plural: `vacances`. */
  pluralOnly?: boolean;
}

export interface Verb extends BaseWord {
  pos: 'verb';
  /** Present tense for je, tu, il/elle, nous, vous, ils/elles: `suis, es, est, sommes, êtes, sont`. */
  present: string[];
}

export interface Adjective extends BaseWord {
  pos: 'adjective';
  /** Feminine singular: `bonne`. The same as the lemma when it doesn't change (`rouge`). */
  feminine: string;
}

export interface OtherWord extends BaseWord {
  pos: 'adverb' | 'preposition' | 'conjunction' | 'pronoun' | 'determiner' | 'number' | 'interjection';
}

export type Word = Noun | Verb | Adjective | OtherWord;

/** French letters as single precomposed characters (NFC), with - or ' inside, and ' at the end ("l'"). */
const FRENCH_WORD = /^[a-zàâäçéèêëîïôöùûüÿœæ]+(?:['-][a-zàâäçéèêëîïôöùûüÿœæ]+)*'?$/i;
const ID = /^[a-z]+(-[a-z]+)*$/;

/** The id a lemma should have: `café` -> `cafe`, `aujourd'hui` -> `aujourdhui`. */
export function baseId(lemma: string): string {
  return stripAccents(straightApostrophes(lemma)).replace(/'/g, '').toLowerCase();
}

/** The headword as shown to the learner: nouns carry their gender, "un café", "une baguette" ("les vacances" if plural only). */
export function headword(word: Word): string {
  if (word.pos !== 'noun') return word.lemma;
  if (word.pluralOnly) return `les ${word.lemma}`;
  const article = { m: 'un', f: 'une', mf: 'un/une' }[word.gender];
  return `${article} ${word.lemma}`;
}

/** Singular + s; words that end in s, x or z don't change. */
function regularPlural(singular: string): string {
  return /[sxz]$/.test(singular) ? singular : `${singular}s`;
}

/** Every spelling that belongs to a word: the lemma, its listed forms, and the plurals of nouns and adjectives. */
export function wordForms(word: Word): string[] {
  const forms = [word.lemma, ...(word.forms ?? [])];
  if (word.pos === 'verb') forms.push(...word.present);
  if (word.pos === 'adjective') forms.push(word.feminine);
  if (word.pos === 'noun') forms.push(word.plural ?? regularPlural(word.lemma));
  if (word.pos === 'adjective') forms.push(regularPlural(word.lemma), regularPlural(word.feminine));
  return [...new Set(forms)];
}

/**
 * Every problem found in a word list, as readable messages (empty = all good).
 * Checks ids, spelling, meanings, the forms each part of speech needs, and that no
 * spelling belongs to two words (a tapped word shows only one meaning).
 */
export function checkWords(words: readonly Word[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const owners = new Map<string, string>();

  words.forEach((word, index) => {
    const where = `word ${index + 1} (${word.id || '?'})`;
    const add = (message: string) => problems.push(`${where}: ${message}`);

    if (!ID.test(word.id)) add('id must be lowercase letters, with optional -suffix');
    if (seen.has(word.id)) add('duplicate id');
    const isNew = !seen.has(word.id);
    seen.add(word.id);

    if (!FRENCH_WORD.test(word.lemma)) add(`lemma "${word.lemma}" is not a French word`);
    const base = baseId(word.lemma);
    if (word.id !== base && !word.id.startsWith(`${base}-`)) add(`id should be "${base}" (or "${base}-something")`);

    if (word.meanings.length === 0) add('needs at least one meaning');
    if (word.meanings.some((m) => m.trim() === '' || m !== m.trim())) add('meanings must be non-empty and trimmed');

    if (word.forms?.some((f) => !FRENCH_WORD.test(f))) add('forms must be French words');
    if (word.pos === 'verb') {
      if (word.present.length !== 6) add('verbs need 6 present-tense forms');
      if (word.present.some((f) => !FRENCH_WORD.test(f))) add('present-tense forms must be French words');
    }
    if (word.pos === 'noun' && word.plural !== undefined && !FRENCH_WORD.test(word.plural)) add('the plural must be a French word');
    if (word.pos === 'adjective' && !FRENCH_WORD.test(word.feminine)) add('the feminine must be a French word');

    if (!isNew) return;
    for (const form of wordForms(word)) {
      const owner = owners.get(form.toLowerCase());
      if (owner) add(`"${form}" already belongs to "${owner}"`);
      else owners.set(form.toLowerCase(), word.id);
    }
  });

  return problems;
}
