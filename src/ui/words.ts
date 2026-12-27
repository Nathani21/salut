import { keepPunctuation } from '../lib/french.js';
import { dueLabel, dueWords, nextDue } from '../lib/review-session.js';
import { loadJson, saveJson } from '../lib/storage.js';
import { WORDS_KEY, parseWordList, removeWord } from '../lib/word-list.js';
import { browserStore, onStoreChange } from './browser-store.js';
import { el, keepFocus } from './dom.js';
import { onNewDay } from './new-day.js';

/** The learner's saved words, newest first, each with the line it came from. Returns a function that closes the page. */
export function renderWords(page: HTMLElement): () => void {
  const store = browserStore();
  // Read from storage each time, so words saved earlier in another tab are kept.
  const load = () => parseWordList(loadJson(store, WORDS_KEY));

  const title = el('h1', { class: 'page-title', text: 'Your words', attrs: { tabindex: '-1' } });
  const summary = el('p', { class: 'tagline', attrs: { role: 'status' } });
  const start = el('p', { class: 'review-start' });
  const list = el('ul', { class: 'word-cards' });

  function render(): void {
    const saved = load();
    const now = Date.now();
    const due = dueWords(saved, now).length;
    const next = nextDue(saved);
    start.hidden = next === null;
    if (due > 0) {
      start.replaceChildren(
        el('a', { class: 'primary', text: `Review ${due} ${due === 1 ? 'word' : 'words'}`, attrs: { href: '#/review' } }),
      );
    } else if (next !== null) {
      start.textContent = `Nothing to review today. Next review ${dueLabel(next, now)}.`;
    }

    const words = [...saved].reverse();
    summary.textContent =
      words.length === 0
        ? 'Nothing here yet. Tap a word in a chat to see its meaning, and it\u2019s saved here.'
        : `${words.length} ${words.length === 1 ? 'word' : 'words'}. Tap a word in a chat to add it.`;
    list.replaceChildren(
      ...words.map((word) => {
        const remove = el('button', {
          class: 'word-remove',
          text: 'Remove',
          attrs: { type: 'button', 'aria-label': `Remove ${word.lemma}` },
        });
        remove.addEventListener('click', () => {
          if (!saveJson(store, WORDS_KEY, removeWord(load(), word.lemma))) {
            summary.textContent = 'That word couldn\u2019t be removed: this browser is blocking storage.';
            return;
          }
          render();
          title.focus(); // the button is gone, so give keyboard users a place to go on from
        });
        return el(
          'li',
          { class: 'word-card' },
          el('span', { class: 'word-lemma', text: word.lemma, attrs: { lang: 'fr' } }),
          remove,
          el('span', { class: 'word-meaning', text: word.meaning }),
          el('span', { class: 'word-due', text: `Review ${dueLabel(word.card.due, now)}` }),
          word.example !== '' &&
            el(
              'span',
              { class: 'word-example' },
              el('span', { text: keepPunctuation(word.example), attrs: { lang: 'fr' } }),
              word.exampleEnglish !== '' && el('span', { class: 'word-english', text: word.exampleEnglish }),
            ),
        );
      }),
    );
  }

  render();
  page.replaceChildren(el('main', { class: 'words' }, el('header', { class: 'masthead' }, title, summary, start), list));
  const refresh = () => keepFocus(page, render);
  const stopWatchingDay = onNewDay(refresh);
  const stopWatchingStore = onStoreChange(WORDS_KEY, refresh);
  return () => {
    stopWatchingDay();
    stopWatchingStore();
  };
}
