/** French text helpers. Pure; accented letters are handled precomposed (é) or with a combining mark (e + U+0301). */

/** Remove accents and split ligatures ("cœur" -> "coeur", "déjà" -> "deja"), keeping every other character. */
export function stripAccents(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE');
}

/** Curly apostrophes become straight ones, so "l’eau" and "l'eau" are the same text. */
export function straightApostrophes(text: string): string {
  return text.replace(/[\u2019\u02bc]/g, "'");
}

/**
 * French puts a space before ! ? : ; and inside « ». Make those spaces non-breaking, so the
 * mark never starts a new line on its own. For display only: saved and sent text is unchanged.
 */
export function keepPunctuation(text: string): string {
  return text.replace(/ ([!?:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
}
