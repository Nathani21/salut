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
}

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
): Speaker {
  /** The line being read. Holding it also stops the browser from discarding it halfway. */
  let current: { utterance: U; onEnd: (end: SpeechEnd) => void } | null = null;

  synth.getVoices(); // some browsers only start loading voices when first asked

  /** Report the end of one reading, once. Late events from a line already replaced are ignored. */
  function finish(utterance: U, end: SpeechEnd): void {
    if (current?.utterance !== utterance) return;
    const { onEnd } = current;
    current = null;
    onEnd(end);
  }

  function stop(): void {
    if (!current) return;
    finish(current.utterance, 'done');
    synth.cancel();
  }

  return {
    stop,
    speak(text, slow, onEnd) {
      stop();
      const voice = pickFrenchVoice(synth.getVoices());
      if (!voice) {
        onEnd('no-voice');
        return;
      }
      const utterance = makeUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = slow ? SLOW_RATE : NORMAL_RATE;
      utterance.onend = () => finish(utterance, 'done');
      utterance.onerror = () => finish(utterance, 'failed');
      current = { utterance, onEnd };
      synth.speak(utterance);
    },
  };
}
