import { el } from './dom.js';

export type Section = 'scenes' | 'words' | 'about';

export const REPO_URL = 'https://github.com/Nathani21/salut';

/**
 * The app frame: a sidebar with the wordmark and the sections (a bar along the top on
 * phones), and the page area that each screen renders into, which this returns. `focus`
 * (the chat) leaves only the goal of that bar on phones, where the chat has its own header.
 * `goal` is today's goal and streak, and `account` the sign-in (null while hidden); both are kept
 * from page to page.
 */
export function renderShell(
  root: HTMLElement,
  active: Section,
  focus: boolean,
  goal: HTMLElement,
  account: HTMLElement | null,
): HTMLElement {
  const link = (section: Section, href: string, label: string) =>
    el('a', {
      class: 'nav-link',
      text: label,
      attrs: active === section ? { href, 'aria-current': 'page' } : { href },
    });

  const page = el('div', { class: 'page' });
  root.replaceChildren(
    el(
      'div',
      { class: focus ? 'shell focus' : 'shell' },
      el(
        'header',
        { class: 'sidebar' },
        el('a', { class: 'brand', text: 'salut', attrs: { href: '#/', lang: 'fr' } }),
        el(
          'nav',
          { attrs: { 'aria-label': 'Sections' } },
          el(
            'ul',
            { class: 'nav' },
            el('li', {}, link('scenes', '#/', 'Scenes')),
            el('li', {}, link('words', '#/words', 'Words')),
            el('li', {}, link('about', '#/about', 'About')),
          ),
        ),
        goal,
        account,
        el('a', { class: 'sidebar-foot', text: 'Open source on GitHub', attrs: { href: REPO_URL, rel: 'noopener' } }),
      ),
      page,
    ),
  );
  return page;
}
