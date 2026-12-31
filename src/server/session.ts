import { hashToken } from './accounts.js';
import { cookieName, readCookie } from './cookies.js';

export const SESSION_COOKIE = 'salut_session';

/** The hash of this browser's session token, or null without one. Anything else never reaches the database. */
export async function sessionHash(cookies: string | null, siteUrl: string): Promise<string | null> {
  const token = readCookie(cookies, cookieName(SESSION_COOKIE, siteUrl));
  return token && /^[\w-]{43}$/.test(token) ? hashToken(token) : null;
}
