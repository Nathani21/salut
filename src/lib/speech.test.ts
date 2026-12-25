import { describe, expect, it } from 'vitest';
import { NORMAL_RATE, SLOW_RATE, VOICE_WAIT_MS, createSpeaker, pickFrenchVoice, type SpeechEnd, type Utterance, type Voice } from './speech.js';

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
  const listeners = new Set<() => void>();
  const timers = new Set<() => void>();
  const speaker = createSpeaker<Voice, FakeUtterance>(
    {
      getVoices: () => {
        counts.voiceLoads++;
        return voices;
      },
      speak: (utterance) => void spoken.push(utterance),
      cancel: () => void counts.cancels++,
      addEventListener: (_, listener) => void listeners.add(listener),
      removeEventListener: (_, listener) => void listeners.delete(listener),
    },
    (text) => ({ text, voice: null, lang: '', rate: 1, onend: null, onerror: null }),
    (run, ms) => {
      expect(ms).toBe(VOICE_WAIT_MS);
      timers.add(run);
      return () => void timers.delete(run);
    },
  );
  /** The browser adds voices and says so. */
  const load = (...added: Voice[]) => {
    voices.push(...added);
    for (const listener of [...listeners]) listener();
  };
  /** The wait for voices runs out. */
  const timeOut = () => {
    for (const run of [...timers]) {
      timers.delete(run);
      run();
    }
  };
  const pending = () => listeners.size + timers.size;
  return { speaker, spoken, ends, counts, voices, load, timeOut, pending, onEnd: (end: SpeechEnd) => void ends.push(end) };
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
    const { speaker, spoken, ends, timeOut, pending, onEnd } = setup([local('en-US')]);
    speaker.speak('Bonjour !', false, onEnd);
    expect(ends).toEqual([]); // the list may still be loading
    timeOut();
    expect(spoken).toEqual([]);
    expect(ends).toEqual(['no-voice']);
    expect(pending()).toBe(0);
  });

  it('answers at once after a full wait found voices but none French', () => {
    const { speaker, ends, timeOut, onEnd } = setup([local('en-US')]);
    speaker.speak('Un', false, onEnd);
    timeOut();
    speaker.speak('Deux', false, onEnd);
    expect(ends).toEqual(['no-voice', 'no-voice']);
  });

  it('waits again if the list was still empty', () => {
    const { speaker, spoken, ends, load, timeOut, onEnd } = setup([]);
    speaker.speak('Un', false, onEnd);
    timeOut();
    speaker.speak('Deux', false, onEnd);
    expect(ends).toEqual(['no-voice']);
    load(local('fr-FR'));
    expect(spoken.map((u) => u.text)).toEqual(['Deux']);
  });

  it('reads the line once when voices load late, even in several steps', () => {
    const { speaker, spoken, ends, load, timeOut, pending, onEnd } = setup([]);
    speaker.speak('Bonjour !', true, onEnd);
    load(local('en-US'));
    expect(spoken).toEqual([]);
    load(local('fr-FR'));
    load(local('fr-CA'));
    timeOut();
    expect(spoken.map((u) => [u.text, u.rate])).toEqual([['Bonjour !', SLOW_RATE]]);
    expect(pending()).toBe(0);
    expect(ends).toEqual([]);
    spoken[0]?.onend?.(undefined as never);
    expect(ends).toEqual(['done']);
  });

  it('finds a late voice when the browser sends no event', () => {
    const { speaker, spoken, ends, voices, timeOut, onEnd } = setup([]);
    speaker.speak('Bonjour !', false, onEnd);
    voices.push(local('fr-FR'));
    timeOut();
    expect(spoken).toHaveLength(1);
    expect(ends).toEqual([]);
  });

  it('stays silent if stopped while waiting', () => {
    const { speaker, spoken, ends, load, timeOut, pending, onEnd } = setup([]);
    speaker.speak('Bonjour !', false, onEnd);
    speaker.stop();
    expect(pending()).toBe(0);
    load(local('fr-FR'));
    timeOut();
    expect(spoken).toEqual([]);
    expect(ends).toEqual(['done']);
  });

  it('reads only the second line if tapped twice while waiting', () => {
    const { speaker, spoken, ends, load, onEnd } = setup([]);
    speaker.speak('Un', false, onEnd);
    speaker.speak('Deux', false, onEnd);
    load(local('fr-FR'));
    expect(spoken.map((u) => u.text)).toEqual(['Deux']);
    expect(ends).toEqual(['done']);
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
