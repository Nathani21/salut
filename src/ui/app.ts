import { findScene } from '../data/scenes.js';
import { parseRoute } from '../lib/routes.js';
import { createAccount } from './account.js';
import { renderAbout } from './about.js';
import { renderChat } from './chat-screen.js';
import { createGoal } from './goal.js';
import { renderPicker } from './picker.js';
import { renderReview } from './review.js';
import { renderShell } from './shell.js';
import { renderWords } from './words.js';

/** Shows the page for the current hash (see `src/lib/routes.ts`) and follows hash changes. */
export function startApp(root: HTMLElement): void {
  let close: (() => void) | null = null;
  const goal = createGoal();
  const account = createAccount();

  function show(): void {
    close?.();
    close = null;
    window.scrollTo(0, 0); // before the page is built: a chat then scrolls down to its latest line
    const route = parseRoute(location.hash);
    const scene = route.page === 'scene' ? findScene(route.sceneId) : undefined;
    if (scene) {
      document.title = `${scene.title} — salut`;
      close = renderChat(renderShell(root, 'scenes', true, goal, account), scene);
    } else if (route.page === 'words') {
      document.title = 'Your words — salut';
      close = renderWords(renderShell(root, 'words', false, goal, account));
    } else if (route.page === 'review') {
      document.title = 'Review — salut';
      close = renderReview(renderShell(root, 'words', false, goal, account));
    } else if (route.page === 'about') {
      document.title = 'About — salut';
      renderAbout(renderShell(root, 'about', false, goal, account));
    } else {
      document.title = 'salut — chat in French';
      renderPicker(renderShell(root, 'scenes', false, goal, account));
    }
  }

  window.addEventListener('hashchange', show);
  show();
}
