/** The browser's side of signing in, without the page. Pure. */

/**
 * Whether to show sign-in. Only on localhost for now: it opens to everyone when progress is
 * saved to the account and the account can be deleted.
 */
export function accountsShown(hostname: string): boolean {
  return hostname === 'localhost';
}

/** What to say after coming back from Google, from the address ("?signin=failed"). Null when it went well. */
export function signInMessage(search: string): string | null {
  switch (new URLSearchParams(search).get('signin')) {
    case 'cancelled':
      return 'Sign-in cancelled.';
    case 'failed':
      return 'Sign-in didn\u2019t work. Try again.';
    default:
      return null;
  }
}

/** Whether the learner is signed in, from the server's answer; null when it is anything else. */
export function parseSignedIn(body: unknown): boolean | null {
  if (typeof body !== 'object' || body === null) return null;
  const { ok, signedIn } = body as { ok?: unknown; signedIn?: unknown };
  return ok === true && typeof signedIn === 'boolean' ? signedIn : null;
}
