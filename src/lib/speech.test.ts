import { describe, expect, it } from 'vitest';
import { NORMAL_RATE, SLOW_RATE, createSpeaker, pickFrenchVoice, type SpeechEnd, type Utterance, type Voice } from './speech.js';

const local = (lang: string): Voice => ({ lang, localService: true });
const online = (lang: string): Voice => ({ lang, localService: false });

describe('pickFrenchVoice', () => {
  it('returns null when there is no French voice', () => {
    expect(pickFrenchVoice([])).toBe(null);
    expect(pickFrenchVoice([local('en-GB'), local('fy-NL'), local('frr')])).toBe(null);
  });

  it.each([['fr'], ['fr-FR'], ['fr_FR'], ['FR-ca']])('accepts %s', (lang) => {
    expect(pickFrenchVoice([local('en-US'), local(lang)])?.lang).toBe(lang);
  });

  it('prefers French from France', () => {
    expect(pickFrenchVoice([local('fr-CA'), local('fr_FR'), local('fr-BE')])?.lang).toBe('fr_FR');
  });

  it('prefers a voice on the device to an online one, even from France', () => {
    expect(pickFrenchVoice([online('fr-FR'), local('fr-CA')])).toEqual(local('fr-CA'));
  });

  it('uses an online voice when it is the only French one', () => {
    expect(pickFrenchVoice([local('en-US'), online('fr-FR')])).toEqual(online('fr-FR'));
  });

  it('keeps the first of equal voices', () => {
    const first = local('fr-FR');
    expect(pickFrenchVoice([first, local('fr-FR')])).toBe(first);
  });
});

type FakeUtterance = Utterance<Voice> & { text: string };

/** A speaker on a fake browser that records what it is asked to say. */
function setup(voices: Voice[] = [local('fr-FR')]) {
  const spoken: FakeUtterance[] = [];
  const ends: SpeechEnd[] = [];
  const counts = { cancels: 0, voiceLoads: 0 };
  const speaker = createSpeaker<Voice, FakeUtterance>(
    {
      getVoices: () => {
        counts.voiceLoads++;
        return voices;
      },
      speak: (utterance) => void spoken.push(utterance),
      cancel: () => void counts.cancels++,
    },
    (text) => ({ text, voice: null, lang: '', rate: 1, onend: null, onerror: null }),
  );
  return { speaker, spoken, ends, counts, voices, onEnd: (end: SpeechEnd) => void ends.push(end) };
}

describe('createSpeaker', () => {
  it('asks for the voices straight away, so they are loaded by the first tap', () => {
    expect(setup().counts.voiceLoads).toBe(1);
  });

  it('reads the text with the French voice', () => {
    const { speaker, spoken, ends, onEnd } = setup([local('en-US'), local('fr-FR')]);
    speaker.speak('Bonjour !', false, onEnd);
    expect(spoken).toHaveLength(1);
    expect(spoken[0]?.text).toBe('Bonjour !');
    expect(spoken[0]?.voice?.lang).toBe('fr-FR');
    expect(spoken[0]?.lang).toBe('fr-FR');
    expect(spoken[0]?.rate).toBe(NORMAL_RATE);
    expect(ends).toEqual([]);
  });

  it('reads slowly when asked', () => {
    const { speaker, spoken, onEnd } = setup();
    speaker.speak('Bonjour !', true, onEnd);
    expect(spoken[0]?.rate).toBe(SLOW_RATE);
  });

  it('says nothing without a French voice, rather than reading French with an English one', () => {
    const { speaker, spoken, ends, onEnd } = setup([local('en-US')]);
    speaker.speak('Bonjour !', false, onEnd);
    expect(spoken).toEqual([]);
    expect(ends).toEqual(['no-voice']);
  });

  it('finds a voice that was added after the start', () => {
    const { speaker, spoken, voices, onEnd } = setup([]);
    voices.push(local('fr-FR'));
    speaker.speak('Bonjour !', false, onEnd);
    expect(spoken).toHaveLength(1);
  });

  it.each<[string, 'onend' | 'onerror', SpeechEnd]>([
    ['finishes', 'onend', 'done'],
    ['fails', 'onerror', 'failed'],
  ])('reports once when a line %s', (_, event, end) => {
    const { speaker, spoken, ends, onEnd } = setup();
    speaker.speak('Bonjour !', false, onEnd);
    spoken[0]?.[event]?.(undefined as never);
    spoken[0]?.onend?.(undefined as never);
    expect(ends).toEqual([end]);
  });

  it('stops, and ignores the error the browser then sends', () => {
    const { speaker, spoken, ends, counts, onEnd } = setup();
    speaker.speak('Bonjour !', false, onEnd);
    speaker.stop();
    spoken[0]?.onerror?.(undefined as never);
    expect(counts.cancels).toBe(1);
    expect(ends).toEqual(['done']);
  });

  it('does nothing when asked to stop in silence', () => {
    const { speaker, counts } = setup();
    speaker.stop();
    expect(counts.cancels).toBe(0);
  });

  it('ends the first line when a second starts, whose own end still counts', () => {
    const { speaker, spoken, counts } = setup();
    const log: string[] = [];
    speaker.speak('Un', false, (end) => void log.push(`un ${end}`));
    speaker.speak('Deux', false, (end) => void log.push(`deux ${end}`));
    expect(counts.cancels).toBe(1);
    spoken[0]?.onerror?.(undefined as never); // late event from the replaced line
    expect(log).toEqual(['un done']);
    spoken[1]?.onend?.(undefined as never);
    expect(log).toEqual(['un done', 'deux done']);
  });
});
