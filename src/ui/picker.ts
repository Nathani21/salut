import { SCENES } from '../data/scenes.js';
import { chatKey, loadJson } from '../lib/storage.js';
import { parseTranscript } from '../lib/transcript.js';
import { browserStore } from './browser-store.js';
import { el } from './dom.js';

/** The home screen: a card for each scene, across the width of the page. */
export function renderPicker(page: HTMLElement): void {
  const store = browserStore();

  const cards = SCENES.map((scene) => {
    const saved = parseTranscript(loadJson(store, chatKey(scene.id)), scene.id);
    const badge = saved?.goalReached ? 'Done ✓' : saved && saved.turns.length > 1 ? 'In progress' : null;
    return el(
      'li',
      {},
      el(
        'a',
        { class: 'scene-card', attrs: { href: `#/scene/${scene.id}` } },
        el('span', { class: 'scene-title', text: scene.title, attrs: { lang: 'fr' } }),
        badge && el('span', { class: 'badge', text: badge }),
        el('span', { class: 'scene-subtitle', text: scene.subtitle }),
        el('span', { class: 'scene-goal', text: `Goal: ${scene.task}` }),
      ),
    );
  });

  page.replaceChildren(
    el(
      'main',
      { class: 'picker' },
      el(
        'header',
        { class: 'masthead' },
        el('h1', { class: 'page-title', text: 'Pick a scene' }),
        el('p', { class: 'tagline', text: 'Get your French back by using it. Each scene is a short conversation with one goal.' }),
      ),
      el('ol', { class: 'scene-list' }, ...cards),
      el(
        'p',
        { class: 'fine-print' },
        'Replies are written by an AI (Google Gemini), so they can contain mistakes. Your messages are sent to Google; please don\u2019t type personal information. ',
        el('a', { text: 'About and privacy', attrs: { href: '#/about' } }),
      ),
    ),
  );
}
