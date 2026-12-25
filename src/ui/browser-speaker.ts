import { createSpeaker, type Speaker } from '../lib/speech.js';

/** A speaker using the browser's own voices, or null where the browser can't read text out loud. */
export function browserSpeaker(): Speaker | null {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return null;
  return createSpeaker<SpeechSynthesisVoice, SpeechSynthesisUtterance>(
    window.speechSynthesis,
    (text) => new SpeechSynthesisUtterance(text),
  );
}
