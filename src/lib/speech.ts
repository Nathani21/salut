/**
 * Reading French lines out loud with the voices built into the browser or device.
 * The browser's speech parts are passed in, so this is tested with fakes.
 */

/** The parts of a SpeechSynthesisVoice used here. */
export interface Voice {
  lang: string;
  /** True when the voice runs on the device; false when the text is sent to an online service. */
  localService: boolean;
}

/** The parts of a SpeechSynthesisUtterance used here. */
export interface Utterance<V extends Voice> {
  voice: V | null;
  lang: string;
  rate: number;
  onend: ((event: never) => void) | null;
  onerror: ((event: never) => void) | null;
}

/** The parts of window.speechSynthesis used here. */
export interface Synth<V extends Voice, U extends Utterance<V>> {
  getVoices(): V[];
  speak(utterance: U): void;
  cancel(): void;
  /** Missing on some older browsers, where the timeout alone ends the wait for voices. */
  addEventListener?(type: 'voiceschanged', listener: () => void): void;
  removeEventListener?(type: 'voiceschanged', listener: () => void): void;
}

/** Run something later; returns a function that calls it off. */
export type Delay = (run: () => void, ms: number) => () => void;

const browserDelay: Delay = (run, ms) => {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
};

/** How a reading ended: finished or stopped, failed, or never started because no French voice is installed. */
export type SpeechEnd = 'done' | 'failed' | 'no-voice';

export interface Speaker {
  /** Read a line, stopping any other. `onEnd` is called exactly once, whatever happens. */
  speak(text: string, slow: boolean, onEnd: (end: SpeechEnd) => void): void;
  /** Stop reading, if anything is being read. */
  stop(): void;
}

export const NORMAL_RATE = 0.95;
export const SLOW_RATE = 0.6;
/** How long a tap waits for a French voice while the browser is still loading its list. */
export const VOICE_WAIT_MS = 2000;

/**
 * The best French voice, or null. Voices on the device come first, because an online voice
 * sends the text to its maker; then French from France before other French (fr-CA, fr-BE).
 * Some Android browsers write the language as fr_FR.
 */
export function pickFrenchVoice<V extends Voice>(voices: readonly V[]): V | null {
  const score = (voice: V) => (voice.localService ? 2 : 0) + (/^fr[-_]fr\b/i.test(voice.lang) ? 1 : 0);
  return voices
    .filter((voice) => /^fr(?:[-_]|$)/i.test(voice.lang))
    .reduce<V | null>((best, voice) => (best === null || score(voice) > score(best) ? voice : best), null);
}

export function createSpeaker<V extends Voice, U extends Utterance<V>>(
  synth: Synth<V, U>,
  makeUtterance: (text: string) => U,
  delay: Delay = browserDelay,
): Speaker {
  /** One tap on Listen, from waiting for a voice to the end of the line. */
  interface Reading {
    onEnd: (end: SpeechEnd) => void;
    /** Stops waiting for voices, while it is waiting. */
    stopWaiting: () => void;
    /** Kept so the browser doesn't discard the line halfway. */
    utterance: U | null;
  }
  let current: Reading | null = null;
  /** True once a full wait has passed with voices listed but none French, so later taps answer at once. */
  let listIsComplete = false;

  synth.getVoices(); // some browsers only start loading voices when first asked

  /** Report the end of one reading, once. Late events from a line already replaced are ignored. */
  function finish(reading: Reading, end: SpeechEnd): void {
    if (current !== reading) return;
    current = null;
    reading.stopWaiting();
    reading.onEnd(end);
  }

  function stop(): void {
    if (!current) return;
    finish(current, 'done');
    synth.cancel();
  }

  function read(reading: Reading, voice: V, text: string, slow: boolean): void {
    const utterance = makeUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = slow ? SLOW_RATE : NORMAL_RATE;
    utterance.onend = () => finish(reading, 'done');
    utterance.onerror = () => finish(reading, 'failed');
    reading.utterance = utterance;
    synth.speak(utterance);
  }

  /** Browsers can load their voices late, so give a French one a moment to appear. */
  function waitForVoice(reading: Reading, text: string, slow: boolean): void {
    const check = () => {
      const voice = pickFrenchVoice(synth.getVoices());
      if (!voice || current !== reading) return;
      reading.stopWaiting();
      read(reading, voice, text, slow);
    };
    const cancelDelay = delay(() => {
      check(); // for browsers that don't send voiceschanged
      if (reading.utterance) return;
      listIsComplete = synth.getVoices().length > 0;
      finish(reading, 'no-voice');
    }, VOICE_WAIT_MS);
    synth.addEventListener?.('voiceschanged', check);
    reading.stopWaiting = () => {
      cancelDelay();
      synth.removeEventListener?.('voiceschanged', check);
    };
  }

  return {
    stop,
    speak(text, slow, onEnd) {
      stop();
      const reading: Reading = { onEnd, stopWaiting: () => {}, utterance: null };
      current = reading;
      const voice = pickFrenchVoice(synth.getVoices());
      if (voice) read(reading, voice, text, slow);
      else if (listIsComplete) finish(reading, 'no-voice');
      else waitForVoice(reading, text, slow);
    },
  };
}
