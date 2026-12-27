import type { SpeechEnd, Speaker } from '../lib/speech.js';
import { el } from './dom.js';

/** "Listen" and "Slowly" for one text, or null if the browser can't speak. The one being read turns into "Stop". */
export function listenButtons(speaker: Speaker | null, text: string) {
  if (!speaker) return null;
  const problem = el('p', { class: 'listen-problem', attrs: { role: 'status' } });
  problem.hidden = true;

  const button = (label: string, slow: boolean) => {
    const node = el('button', { class: 'toggle', text: label, attrs: { type: 'button' } });
    let reading = false;
    node.addEventListener('click', () => {
      if (reading) {
        speaker.stop();
        return;
      }
      problem.hidden = true;
      speaker.speak(text, slow, (end: SpeechEnd) => {
        reading = false;
        node.textContent = label;
        if (end === 'done') return;
        problem.textContent =
          end === 'no-voice'
            ? 'This browser has no French voice. On Windows, Microsoft Edge has one built in. Or add French in your device\u2019s speech settings and restart.'
            : 'The voice stopped working. Try again.';
        problem.hidden = false;
      });
      // speak() ends straight away when there is no voice; only show Stop if it started.
      if (problem.hidden) {
        reading = true;
        node.textContent = 'Stop';
      }
    });
    return node;
  };
  return { normal: button('Listen', false), slow: button('Slowly', true), problem };
}
