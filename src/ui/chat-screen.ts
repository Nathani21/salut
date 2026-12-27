import type { Scene } from '../data/scenes.js';
import { WORDS } from '../data/words.js';
import { LIMITS, type Correction, type GlossaryEntry } from '../lib/chat.js';
import { keepPunctuation } from '../lib/french.js';
import { lookupWord, tokenize } from '../lib/gloss.js';
import { correctionsSoFar, wordsMet } from '../lib/scene-notes.js';
import { chatKey, loadJson, removeKey, saveJson } from '../lib/storage.js';
import type { SpeechEnd } from '../lib/speech.js';
import {
  addLearnerTurn,
  addReply,
  currentSuggestions,
  learnerTextProblem,
  parseTranscript,
  removeLastLearnerTurn,
  requestMessages,
  startTranscript,
  type Transcript,
  type Turn,
} from '../lib/transcript.js';
import { WORDS_KEY, addWord, hasWord, parseWordList } from '../lib/word-list.js';
import { sendChat } from './api.js';
import { browserSpeaker } from './browser-speaker.js';
import { browserStore } from './browser-store.js';
import { el, prefersReducedMotion } from './dom.js';

/**
 * The chat screen for one scene: the conversation, and a notes panel beside it (the goal,
 * words met, corrections) that opens as a sheet on smaller screens. Returns a function that
 * closes it: a reply that arrives after the visitor has left (or started over) is dropped,
 * never shown on the wrong screen.
 */
export function renderChat(page: HTMLElement, scene: Scene): () => void {
  const store = browserStore();
  const speaker = browserSpeaker();
  const key = chatKey(scene.id);
  let transcript: Transcript = parseTranscript(loadJson(store, key), scene.id) ?? startTranscript(scene);
  let waiting = false;
  /** Increases whenever an answer in flight should be ignored (leaving, starting over, a newer send). */
  let generation = 0;
  let controller: AbortController | null = null;

  const log = el('ol', { class: 'log', attrs: { role: 'log', 'aria-live': 'polite', 'aria-label': 'Conversation' } });
  const status = el('p', { class: 'status', attrs: { role: 'status' } });
  // Separate from status, so a successful reply doesn't hide it.
  const storageWarning = el('p', {
    class: 'storage-warning',
    text: 'This conversation can\u2019t be saved in this browser (storage is full or blocked), so it will be lost when you leave.',
  });
  storageWarning.hidden = true;
  const done = el(
    'p',
    { class: 'goal-done' },
    'Scene complete! You can keep chatting, or ',
    el('a', { text: 'try another scene', attrs: { href: '#/' } }),
    '.',
  );
  const suggestions = el('div', { class: 'suggestions', attrs: { 'aria-label': 'Suggested replies' } });
  const input = el('input', {
    class: 'composer-input',
    attrs: {
      type: 'text',
      lang: 'fr',
      maxlength: String(LIMITS.maxMessageLength),
      autocomplete: 'off',
      spellcheck: 'false',
      placeholder: 'Write in French…',
      'aria-label': 'Your message',
    },
  });
  const send = el('button', { class: 'send', text: 'Send', attrs: { type: 'submit' } });
  const form = el('form', { class: 'composer' }, input, send);
  const restart = el('button', { class: 'restart', text: 'Start over', attrs: { type: 'button' } });

  // The notes panel: always beside the chat on wide screens, a sheet opened with "Notes" otherwise.
  const goalState = el('p', { class: 'goal-state' });
  const wordCount = el('span', { class: 'count' });
  const wordList = el('ul', { class: 'met-words' });
  const correctionList = el('ul', { class: 'corrections notes-corrections' });
  const notesClose = el('button', { class: 'notes-close', text: 'Close', attrs: { type: 'button' } });
  const notes = el(
    'aside',
    { class: 'notes', attrs: { id: 'scene-notes', 'aria-label': 'Scene notes' } },
    el('div', { class: 'notes-head' }, el('h2', { text: 'Scene notes' }), notesClose),
    el('section', { class: 'notes-section' }, el('h3', { text: 'Goal' }), el('p', { text: scene.task }), goalState),
    el('section', { class: 'notes-section' }, el('h3', {}, 'Words you\u2019ve met ', wordCount), wordList),
    el('section', { class: 'notes-section' }, el('h3', { text: 'Your corrections' }), correctionList),
  );
  const notesToggle = el('button', {
    class: 'notes-toggle',
    text: 'Notes',
    attrs: { type: 'button', 'aria-controls': 'scene-notes', 'aria-expanded': 'false' },
  });

  page.replaceChildren(
    el(
      'div',
      { class: 'chat-layout' },
      el(
        'main',
        { class: 'chat' },
        el(
          'header',
          { class: 'chat-head' },
          el('a', { class: 'back', text: '← Scenes', attrs: { href: '#/' } }),
          el(
            'div',
            { class: 'chat-title' },
            el('h1', { text: scene.title, attrs: { lang: 'fr' } }),
            el('p', { class: 'chat-goal', text: `Goal: ${scene.task}` }),
          ),
          notesToggle,
          restart,
        ),
        el('p', { class: 'hint', text: 'Tap a French word to see what it means and save it, or Listen to hear the line. Stuck? Tap a suggestion, or write in English.' }),
        log,
        el('footer', { class: 'chat-foot' }, storageWarning, status, done, suggestions, form),
      ),
      notes,
    ),
  );

  // Escape closes the sheet wherever focus is, so it still works after tabbing back into the chat.
  // The listener only exists while the sheet is open, and leaving the screen removes it.
  function closeOnEscape(event: KeyboardEvent): void {
    if (event.key === 'Escape') setNotesOpen(false);
  }

  function setNotesOpen(open: boolean): void {
    notes.classList.toggle('open', open);
    notesToggle.setAttribute('aria-expanded', String(open));
    if (open) document.addEventListener('keydown', closeOnEscape);
    else document.removeEventListener('keydown', closeOnEscape);
    (open ? notesClose : notesToggle).focus();
  }
  notesToggle.addEventListener('click', () => setNotesOpen(!notes.classList.contains('open')));
  notesClose.addEventListener('click', () => setNotesOpen(false));

  /** Save the conversation; warn (until a later save works) if the browser won't keep it. */
  function save(): void {
    storageWarning.hidden = saveJson(store, key, transcript);
  }

  function renderNotes(): void {
    goalState.textContent = transcript.goalReached ? 'Done \u2713' : 'In progress';
    goalState.classList.toggle('reached', transcript.goalReached);

    const words = wordsMet(transcript, WORDS);
    wordCount.textContent = words.length > 0 ? `(${words.length})` : '';
    wordList.replaceChildren(
      ...(words.length > 0
        ? words.map((w) =>
            el(
              'li',
              {},
              el('span', { class: 'met-lemma', text: w.lemma, attrs: { lang: 'fr' } }),
              el('span', { class: 'met-meaning', text: w.meaning }),
            ),
          )
        : [el('li', { class: 'empty', text: `Words from ${scene.speaker}\u2019s lines collect here.` })]),
    );

    const corrections = correctionsSoFar(transcript);
    correctionList.replaceChildren(
      ...(corrections.length > 0
        ? corrections.map(correctionItem)
        : [el('li', { class: 'empty', text: `No corrections yet. When ${scene.speaker} corrects you, it shows up here.` })]),
    );
  }

  function render(): void {
    speaker?.stop(); // the lines are rebuilt below, so a line being read would lose its Stop button
    renderNotes();
    log.replaceChildren(...transcript.turns.map(renderTurn));
    done.hidden = !transcript.goalReached;
    suggestions.replaceChildren(
      ...(waiting ? [] : currentSuggestions(transcript)).map((s) => {
        const chip = el(
          'button',
          { class: 'chip', attrs: { type: 'button' } },
          el('span', { class: 'chip-french', text: keepPunctuation(s.french), attrs: { lang: 'fr' } }),
          el('span', { class: 'chip-english', text: s.english }),
        );
        chip.addEventListener('click', () => useSuggestion(s.french));
        return chip;
      }),
    );
    input.disabled = waiting;
    send.disabled = waiting;
    // All the way down: stopping at the last line would leave it under the suggestions and message box.
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }

  function renderTurn(turn: Turn): HTMLLIElement {
    if (turn.role === 'learner') {
      return el(
        'li',
        { class: 'turn learner' },
        el('p', { class: 'speaker', text: 'You' }),
        el('p', { class: 'line', text: turn.text, attrs: { lang: 'fr' } }),
        turn.corrections && turn.corrections.length > 0 && renderCorrections(turn),
      );
    }
    return renderCharacterTurn(turn);
  }

  function renderCorrections(turn: Turn): HTMLElement {
    return el(
      'ul',
      { class: 'corrections', attrs: { 'aria-label': 'Corrections' } },
      ...(turn.corrections ?? []).map(correctionItem),
    );
  }

  function correctionItem(c: Correction): HTMLLIElement {
    return el(
      'li',
      {},
      el('del', { text: c.youWrote, attrs: { lang: 'fr' } }),
      ' → ',
      el('ins', { text: c.better, attrs: { lang: 'fr' } }),
      el('span', { class: 'why', text: c.why }),
    );
  }

  function renderCharacterTurn(turn: Turn): HTMLLIElement {
    const glossary: GlossaryEntry[] = turn.glossary ?? [];
    const gloss = el('p', { class: 'gloss', attrs: { 'aria-live': 'polite' } });
    gloss.hidden = true;
    let shownWord: string | null = null;

    const line = el('p', { class: 'line', attrs: { lang: 'fr' } });
    const tokens = tokenize(keepPunctuation(turn.text));
    for (const [index, token] of tokens.entries()) {
      if (!token.isWord) {
        line.append(token.text);
        continue;
      }
      const word = el('button', { class: 'word', text: token.text, attrs: { type: 'button' } });
      word.addEventListener('click', () => {
        if (shownWord === token.text && !gloss.hidden) {
          gloss.hidden = true;
          shownWord = null;
          return;
        }
        shownWord = token.text;
        const entry = lookupWord(token.text, glossary, WORDS, tokens[index + 1]?.text);
        const parts: (Node | string)[] = [el('strong', { text: entry?.word ?? token.text, attrs: { lang: 'fr' } })];
        if (entry && entry.lemma.toLowerCase() !== entry.word.toLowerCase()) {
          parts.push(el('span', { class: 'lemma', text: ` (${entry.lemma})`, attrs: { lang: 'fr' } }));
        }
        parts.push(entry ? ` \u2014 ${entry.meaning}` : ' \u2014 no meaning saved for this word');
        const note = entry && saveWord(entry, turn);
        if (note) parts.push(' ', el('span', { class: 'gloss-saved', text: note }));
        gloss.replaceChildren(...parts);
        gloss.hidden = false;
      });
      line.append(word);
    }

    const listen = listenButtons(turn.text);
    const english = el('p', { class: 'english', text: turn.translation ?? '' });
    english.hidden = true;
    const toggle = el('button', { class: 'toggle', text: 'Show English', attrs: { type: 'button' } });
    toggle.addEventListener('click', () => {
      english.hidden = !english.hidden;
      toggle.textContent = english.hidden ? 'Show English' : 'Hide English';
    });

    return el(
      'li',
      { class: 'turn character' },
      el('p', { class: 'speaker', text: scene.speaker }),
      line,
      gloss,
      el(
        'div',
        { class: 'turn-actions' },
        ...(listen ? [listen.normal, listen.slow] : []),
        turn.translation ? toggle : null,
      ),
      listen && listen.problem,
      english,
    );
  }

  /** "Listen" and "Slowly" for one line. The one being read turns into "Stop". */
  function listenButtons(text: string) {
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

  /** Add a tapped word to the learner's words. Returns a note to show, or null if it was there already. */
  function saveWord(entry: GlossaryEntry, turn: Turn): string | null {
    const before = parseWordList(loadJson(store, WORDS_KEY)); // read each time: another tab may have added words
    if (hasWord(before, entry.lemma)) return null;
    const after = addWord(
      before,
      { lemma: entry.lemma, meaning: entry.meaning, example: turn.text, exampleEnglish: turn.translation ?? '' },
      Date.now(),
    );
    return after !== before && saveJson(store, WORDS_KEY, after) ? 'Saved to your words' : 'Couldn\u2019t be saved';
  }

  function useSuggestion(french: string): void {
    input.value = french;
    input.focus();
    // "Je m'appelle …": select the gap so typing replaces it.
    const gap = french.indexOf('…');
    if (gap >= 0) input.setSelectionRange(gap, gap + 1);
    else input.setSelectionRange(french.length, french.length);
  }

  async function submit(text: string): Promise<void> {
    if (waiting) return;
    const problem = learnerTextProblem(text);
    if (problem) {
      status.classList.add('error');
      status.textContent = problem;
      input.focus();
      return;
    }

    // Kept so a failed send puts the conversation back exactly as it was.
    const before = transcript;
    transcript = addLearnerTurn(transcript, text);
    input.value = '';
    waiting = true;
    status.classList.remove('error');
    status.textContent = `${scene.speaker} is writing\u2026`;
    save(); // the message is saved while waiting, so leaving or reloading doesn't lose it
    render();

    const mine = ++generation;
    controller = new AbortController();
    const result = await sendChat({ sceneId: scene.id, messages: requestMessages(transcript) }, fetch, controller.signal);
    if (mine !== generation) return; // left the scene, started over, or a newer send: ignore this answer

    waiting = false;
    controller = null;
    status.classList.toggle('error', !result.ok);
    if (result.ok) {
      transcript = addReply(transcript, result.value);
      status.textContent = '';
    } else {
      transcript = before;
      input.value = text;
      status.textContent = `${result.error} Your message is back in the box.`;
    }
    save();
    render();
    input.focus();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void submit(input.value);
  });

  restart.addEventListener('click', () => {
    if (!confirm('Start this scene again? Your conversation here will be cleared.')) return;
    generation++;
    controller?.abort();
    controller = null;
    waiting = false;
    transcript = startTranscript(scene);
    status.classList.remove('error');
    status.textContent = '';
    input.value = '';
    // Delete first: if storage is full, saving the fresh start can fail while removing still works.
    removeKey(store, key);
    save();
    render();
  });

  // A message saved without an answer (the visitor left before it came) goes back in the box.
  // It stays in storage until it's sent again or the scene is started over, so reloading
  // again before resending doesn't lose it.
  const unanswered = removeLastLearnerTurn(transcript);
  if (unanswered) {
    transcript = unanswered.transcript;
    input.value = unanswered.text;
  }

  render();
  if (!transcript.goalReached) input.focus();

  return () => {
    generation++;
    controller?.abort();
    speaker?.stop();
    document.removeEventListener('keydown', closeOnEscape);
  };
}
