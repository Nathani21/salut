import { describe, expect, it } from 'vitest';
import { lookupWord, tokenize } from '../lib/gloss.js';
import { SCENES, findScene } from './scenes.js';
import { WORDS } from './words.js';

/** Names in openings and starters: they have no meaning to look up. */
const NAMES = ['Inès', 'Louvre'];

describe('the scenes', () => {
  it('have unique, URL-friendly ids', () => {
    const ids = SCENES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it('have every text filled in, trimmed and NFC-normalised', () => {
    for (const scene of SCENES) {
      const texts = [
        scene.title,
        scene.subtitle,
        scene.speaker,
        scene.character,
        scene.setting,
        scene.goal,
        scene.task,
        scene.opening.french,
        scene.opening.english,
        ...scene.focus.flatMap((p) => [p.french, p.english]),
        ...scene.starters.flatMap((p) => [p.french, p.english]),
      ];
      for (const text of texts) {
        expect(text.trim()).toBe(text);
        expect(text).not.toBe('');
        expect(text.normalize('NFC')).toBe(text);
      }
    }
  });

  it('each practise 3 to 10 focus phrases', () => {
    for (const scene of SCENES) {
      expect(scene.focus.length).toBeGreaterThanOrEqual(3);
      expect(scene.focus.length).toBeLessThanOrEqual(10);
    }
  });

  it('each offer 2 or 3 starter replies', () => {
    for (const scene of SCENES) {
      expect(scene.starters.length).toBeGreaterThanOrEqual(2);
      expect(scene.starters.length).toBeLessThanOrEqual(3);
    }
  });
});

describe("the scenes' French", () => {
  // These lines come with no glossary, so a tapped word can only be explained by the word list.
  it.each(SCENES.map((scene) => [scene.id, scene] as const))('%s: every word in its opening and starters has a meaning', (_, scene) => {
    const lines = [scene.opening, ...scene.starters].map((p) => p.french);
    const unknown = lines
      .flatMap(tokenize)
      .filter((t) => t.isWord && !NAMES.includes(t.text) && !lookupWord(t.text, [], WORDS))
      .map((t) => t.text);
    expect(unknown).toEqual([]);
  });

  it.each(SCENES.map((scene) => [scene.id, scene] as const))('%s: the opening keeps to its tu or vous', (_, scene) => {
    const words = tokenize(scene.opening.french.toLowerCase()).map((t) => t.text);
    const other = scene.address === 'tu' ? ['vous', 'votre', 'vos'] : ['tu', "t'", 'toi', 'ton', 'ta', 'tes'];
    expect(words.filter((w) => other.includes(w))).toEqual([]);
  });
});

describe('the pharmacy', () => {
  it('tells the AI to name no medicines or doses, and asks the learner only to play an illness', () => {
    const scene = findScene('a-la-pharmacie');
    expect(scene?.character).toContain('never names medicines or doses');
    expect(scene?.task).toMatch(/^Play someone/);
  });
});

describe('findScene', () => {
  it('finds a scene by id', () => {
    expect(findScene('a-la-boulangerie')?.title).toBe('À la boulangerie');
  });

  it('returns undefined for an unknown id', () => {
    expect(findScene('mars')).toBeUndefined();
  });
});
