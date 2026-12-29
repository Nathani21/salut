import { keepPunctuation } from '../lib/french.js';
import { dueLabel, dueWords, gradeWord, nextDue, nextInSession, sameCard, startSession, stillToReview } from '../lib/review-session.js';
import { GRADES, review, type Grade } from '../lib/srs.js';
import { loadJson, saveJson } from '../lib/storage.js';
import { WORDS_KEY, parseWordList, type SavedWord } from '../lib/word-list.js';
import { browserSpeaker } from './browser-speaker.js';
import { browserStore, onStoreChange } from './browser-store.js';
import { el, keepFocus } from './dom.js';
import { earnPoint } from './goal.js';
import { listenButtons } from './listen.js';
import { onNewDay } from './new-day.js';

const GRADE_LABELS: Record<Grade, string> = { again: 'Forgot', hard: 'Hard', good: 'Good', easy: 'Easy' };

/**
 * Flashcards for the words due today: the French word, then its meaning and the line it came
 * from, then how well it was remembered. Every grade is saved at once, so leaving halfway loses
 * nothing. Returns a function that closes the page.
 */
export function renderReview(page: HTMLElement): () => void {
  const store = browserStore();
  const speaker = browserSpeaker();
  // Read each time: a word may have been added or removed in another tab.
  const load = () => parseWordList(loadJson(store, WORDS_KEY));

  let queue = startSession(load(), Date.now());
  let reviewed = 0;
  let ended = false;

  const title = el('h1', { class: 'page-title', text: 'Review', attrs: { tabindex: '-1' } });
  const progress = el('p', { class: 'tagline', attrs: { role: 'status' } });
  const problem = el('p', { class: 'listen-problem', attrs: { role: 'alert' } });
  problem.hidden = true;
  const goalNote = el('p', { class: 'goal-note', attrs: { role: 'status' } });
  const body = el('div');

  function show(): void {
    speaker?.stop();
    const words = load();
    queue = stillToReview(queue, words, Date.now());
    const word = words.find((w) => w.lemma === queue[0]);
    ended = !word;
    if (word) showQuestion(word);
    else {
      showEnd();
      title.focus(); // the last card's buttons are gone
    }
  }

  function showQuestion(word: SavedWord): void {
    progress.textContent = `${queue.length} ${queue.length === 1 ? 'word' : 'words'} left. What does it mean?`;
    const listen = listenButtons(speaker, word.lemma);
    const answer = el('div', { class: 'answer' });
    const buttons = el('div', { class: 'review-buttons' });
    const reveal = el('button', { class: 'primary', text: 'Show answer', attrs: { type: 'button' } });
    reveal.addEventListener('click', () => {
      answer.replaceChildren(
        el('p', { text: word.meaning }),
        ...(word.example === ''
          ? []
          : [
              el(
                'div',
                { class: 'word-example' },
                el('span', { text: keepPunctuation(word.example), attrs: { lang: 'fr' } }),
                word.exampleEnglish !== '' && el('span', { class: 'word-english', text: word.exampleEnglish }),
              ),
            ]),
      );
      const grades = GRADES.map((grade) => gradeButton(word, grade));
      buttons.replaceChildren(...grades);
      progress.textContent = 'How well did you remember it?';
      grades[GRADES.indexOf('good')]?.focus();
    });
    buttons.append(reveal);

    body.replaceChildren(
      el(
        'div',
        { class: 'flashcard' },
        el('h2', { text: word.lemma, attrs: { lang: 'fr' } }),
        listen && el('div', { class: 'turn-actions' }, listen.normal, listen.slow),
        listen && listen.problem,
        answer,
      ),
      buttons,
    );
    reveal.focus();
  }

  function gradeButton(word: SavedWord, grade: Grade): HTMLButtonElement {
    const now = Date.now();
    const when = grade === 'again' ? 'again in a moment' : dueLabel(review(word.card, grade, now).due, now);
    const button = el(
      'button',
      { class: 'grade', attrs: { type: 'button' } },
      GRADE_LABELS[grade],
      ' ',
      el('small', { text: when }),
    );
    button.addEventListener('click', () => {
      const words = load();
      const current = words.find((w) => w.lemma === word.lemma);
      if (!current || !sameCard(current.card, word.card)) {
        // Reviewed or removed in another tab, so the dates on these buttons are wrong. show() drops
        // the word if it's done, or shows it again with the right dates.
        show();
        return;
      }
      const saved = saveJson(store, WORDS_KEY, gradeWord(words, word.lemma, grade, Date.now()));
      problem.textContent = 'That answer couldn\u2019t be saved: this browser is blocking storage.';
      problem.hidden = saved;
      if (!saved) return; // stay on the card, so the answer can be given again
      goalNote.textContent = '';
      if (grade !== 'again') {
        reviewed++;
        goalNote.textContent = earnPoint() ?? '';
      }
      queue = nextInSession(queue, grade);
      show();
    });
    return button;
  }

  function showEnd(): void {
    const now = Date.now();
    const words = load();
    const left = dueWords(words, now).length;
    const next = nextDue(words);
    const done = reviewed > 0 ? `You reviewed ${reviewed} ${reviewed === 1 ? 'word' : 'words'}. ` : '';
    if (left > 0) progress.textContent = `${done}${left} more to go today.`;
    else if (next !== null) progress.textContent = `${done}Nothing left for today. Next review ${dueLabel(next, now)}.`;
    else progress.textContent = 'You have no saved words yet. Tap a word in a chat to save it.';

    const more = el('button', { class: 'primary', text: 'Keep going', attrs: { type: 'button' } });
    more.addEventListener('click', () => {
      queue = startSession(load(), Date.now());
      reviewed = 0;
      show();
    });
    body.replaceChildren(
      el(
        'p',
        { class: 'review-start' },
        left > 0 ? more : el('a', { class: 'primary', text: 'Pick a scene', attrs: { href: '#/' } }),
      ),
    );
  }

  page.replaceChildren(
    el(
      'main',
      { class: 'review' },
      el(
        'header',
        { class: 'masthead' },
        el('a', { class: 'back', text: '← Words', attrs: { href: '#/words' } }),
        title,
        progress,
      ),
      problem,
      goalNote,
      body,
    ),
  );
  show();

  // The end screen says what is left for today, so it follows the day and other tabs. An open card
  // is left alone: grading it checks for changes first.
  const refreshEnd = () => {
    if (ended) keepFocus(page, showEnd);
  };
  const stopWatchingDay = onNewDay(() => {
    goalNote.textContent = ''; // it was about yesterday
    refreshEnd();
  });
  const stopWatchingStore = onStoreChange(WORDS_KEY, refreshEnd);

  return () => {
    stopWatchingDay();
    stopWatchingStore();
    speaker?.stop();
  };
}
