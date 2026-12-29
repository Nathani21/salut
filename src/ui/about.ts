import { el } from './dom.js';
import { REPO_URL } from './shell.js';

/** What salut is, how replies are made, and what happens to what you write. */
export function renderAbout(page: HTMLElement): void {
  page.replaceChildren(
    el(
      'main',
      { class: 'about' },
      el('h1', { class: 'page-title', text: 'About salut' }),
      el(
        'p',
        {
          text: 'salut is a place to practise French by chatting. Pick a scene, in Paris or on the way there, and its character answers you in simple French, with corrections, word meanings and replies you could send next. It is made for people who learned some French once and forgot most of it: you can write in English or broken French and still take part.',
        },
      ),
      el('h2', { text: 'How replies are made' }),
      el('p', {
        text: 'Replies are written by an AI (Google Gemini), so they can contain mistakes, in the French too.',
      }),
      el('h2', { text: 'Privacy' }),
      el(
        'ul',
        {},
        el('li', {
          text: 'Your messages are sent to Google to get each reply, on its free tier, where Google may use them to improve its products. Please don’t type personal information.',
        }),
        el('li', {
          text: 'Conversations are saved only in this browser. “Start over” in a scene deletes that conversation.',
        }),
        el('li', {
          text: 'Words you tap are saved only in this browser too, with the line they came from and how your reviews went. They stay when you start a scene over; remove them on the Words page.',
        }),
        el('li', {
          text: 'Your daily goal and streak are saved only in this browser as well. Clearing the site\u2019s data removes everything.',
        }),
        el('li', {
          text: '\u201cListen\u201d uses the voices of your browser or device. salut picks one that runs on your device when it can; if there are only online French voices, your browser sends the line to the company that makes them.',
        }),
        el('li', {
          text: 'The server doesn’t store or log what you write.',
        }),
        el('li', {
          text: 'To share the free daily messages fairly, the server counts messages per visitor using a hash of your IP address (never the address itself), kept for up to a day.',
        }),
      ),
      el('h2', { text: 'Source code' }),
      el(
        'p',
        {},
        'salut is open source under the MIT license: ',
        el('a', { text: 'github.com/Nathani21/salut', attrs: { href: REPO_URL, rel: 'noopener' } }),
        '.',
      ),
    ),
  );
}
