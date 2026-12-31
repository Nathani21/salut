import { accountsShown, parseSignedIn, signInMessage } from '../lib/account.js';
import { el } from './dom.js';

/**
 * "Sign in with Google" or "Sign out", for the sidebar; null while accounts are hidden, and then
 * the server isn't asked anything. Made once and kept for as long as the app is open.
 */
export function createAccount(): HTMLElement | null {
  if (!accountsShown(location.hostname)) return null;

  const action = el('div');
  const note = el('p', { class: 'account-note', text: signInMessage(location.search) ?? '', attrs: { role: 'status' } });
  const account = el('div', { class: 'account', attrs: { role: 'group', 'aria-label': 'Account' } }, action, note);
  // The message is shown once: without this it would come back on every reload.
  if (new URLSearchParams(location.search).has('signin')) history.replaceState(null, '', location.pathname + location.hash);

  function render(signedIn: boolean): void {
    if (!signedIn) {
      action.replaceChildren(el('a', { class: 'account-action', text: 'Sign in with Google', attrs: { href: '/api/auth/google' } }));
      return;
    }
    const button = el('button', { class: 'account-action', text: 'Sign out', attrs: { type: 'button' } });
    button.addEventListener('click', () => void signOut(button));
    action.replaceChildren(el('span', { text: 'Signed in' }), button);
  }

  async function signOut(button: HTMLButtonElement): Promise<void> {
    const screen = location.hash;
    button.disabled = true;
    note.textContent = '';
    if ((await ask('/api/auth/signout', 'POST')) === false) {
      const focused = document.activeElement;
      render(false);
      // The button is gone, so its focus goes to the link, unless the learner has moved on meanwhile.
      const stayed = location.hash === screen && (focused === button || focused === document.body);
      if (stayed) action.querySelector('a')?.focus();
    } else {
      button.disabled = false;
      note.textContent = 'Could not sign you out. Try again.';
    }
  }

  void ask('/api/auth/session', 'GET').then((signedIn) => {
    if (signedIn === null) note.textContent = 'Could not check your sign-in.';
    else render(signedIn);
  });
  return account;
}

/** Whether the learner is signed in after this request, or null when it failed. */
async function ask(url: string, method: 'GET' | 'POST'): Promise<boolean | null> {
  try {
    const response = await fetch(url, { method });
    return response.ok ? parseSignedIn(await response.json()) : null;
  } catch {
    return null;
  }
}
