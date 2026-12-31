import { SESSION_DAYS, hashToken, type AccountStore } from './accounts.js';
import type { AuthConfig } from './auth-config.js';
import { cookieName, readCookie, setCookie } from './cookies.js';
import { authorizeUrl, exchangeCode, formatAttempt, newAttempt, parseAttempt, randomToken } from './google-sign-in.js';
import { databaseProblem, json, problem, redirect } from './responses.js';
import { SESSION_COOKIE, sessionHash } from './session.js';

/**
 * The four sign-in endpoints. Everything from outside is passed in (`AuthDeps`), so they are
 * tested with a fake Google and a fake database.
 */
export interface AuthDeps {
  /** Null when sign-in isn't set up on this server: then nobody is signed in. */
  setup: { config: AuthConfig; accounts: AccountStore } | null;
  fetch: typeof fetch;
  now?: () => number;
}

const ATTEMPT_COOKIE = 'salut_signin';
const ATTEMPT_SECONDS = 10 * 60;
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;

/** GET /api/auth/google: remembers this attempt in a cookie and goes to Google. */
export async function startSignIn(request: Request, deps: AuthDeps): Promise<Response> {
  if (request.method !== 'GET') return problem(405, 'Use GET.', { Allow: 'GET' });
  if (!deps.setup) return problem(503, 'Sign-in is not set up yet.');
  const { config } = deps.setup;
  const attempt = newAttempt();
  return redirect(await authorizeUrl(config, attempt), [
    setCookie(ATTEMPT_COOKIE, formatAttempt(attempt), ATTEMPT_SECONDS, config.siteUrl),
  ]);
}

/**
 * GET /api/auth/callback: where Google leads back to. Ends on the site, signed in or with
 * `?signin=cancelled` or `?signin=failed`. The attempt's cookie is deleted either way.
 */
export async function finishSignIn(request: Request, deps: AuthDeps): Promise<Response> {
  if (request.method !== 'GET') return problem(405, 'Use GET.', { Allow: 'GET' });
  if (!deps.setup) return problem(503, 'Sign-in is not set up yet.');
  const { config, accounts } = deps.setup;
  const forget = setCookie(ATTEMPT_COOKIE, '', 0, config.siteUrl);
  const failed = (reason: string): Response => {
    console.error('sign-in:', reason);
    return redirect(`${config.siteUrl}/?signin=failed`, [forget]);
  };

  const cookies = request.headers.get('cookie');
  const attempt = parseAttempt(readCookie(cookies, cookieName(ATTEMPT_COOKIE, config.siteUrl)));
  const params = new URL(request.url).searchParams;
  // Without this check another site could sign a visitor in to an account that isn't theirs.
  if (!attempt || params.get('state') !== attempt.state) return failed('the answer matches no attempt in this browser');
  if (params.get('error') === 'access_denied') return redirect(`${config.siteUrl}/?signin=cancelled`, [forget]);
  const code = params.get('code');
  if (!code) return failed('Google sent no code');

  const now = deps.now ?? Date.now;
  const googleSub = await exchangeCode(config, attempt, code, { fetch: deps.fetch, now });
  if (!googleSub.ok) return failed(googleSub.error);

  const token = randomToken(); // always a new one, so nobody can plant a session they already know
  try {
    const previous = await sessionHash(cookies, config.siteUrl);
    const expiresAt = new Date(now() + SESSION_SECONDS * 1000);
    await accounts.startSession(googleSub.value, await hashToken(token), expiresAt, previous);
  } catch (error) {
    return failed(databaseProblem(error));
  }
  return redirect(`${config.siteUrl}/`, [forget, setCookie(SESSION_COOKIE, token, SESSION_SECONDS, config.siteUrl)]);
}

/** GET /api/auth/session: whether this browser is signed in. */
export async function readSession(request: Request, deps: AuthDeps): Promise<Response> {
  if (request.method !== 'GET') return problem(405, 'Use GET.', { Allow: 'GET' });
  if (!deps.setup) return json(200, { ok: true, signedIn: false });
  const { config, accounts } = deps.setup;
  const hash = await sessionHash(request.headers.get('cookie'), config.siteUrl);
  if (!hash) return json(200, { ok: true, signedIn: false });
  try {
    return json(200, { ok: true, signedIn: (await accounts.findUser(hash)) !== null });
  } catch (error) {
    console.error('sign-in:', databaseProblem(error));
    return problem(503, 'Could not check your sign-in. Try again later.');
  }
}

/** POST /api/auth/signout: ends the session here and in the database. Only from our own pages. */
export async function signOut(request: Request, deps: AuthDeps): Promise<Response> {
  if (request.method !== 'POST') return problem(405, 'Use POST.', { Allow: 'POST' });
  if (!deps.setup) return problem(503, 'Sign-in is not set up yet.');
  const { config, accounts } = deps.setup;
  if (request.headers.get('origin') !== config.siteUrl) return problem(403, 'Sign out from the site itself.');
  try {
    const hash = await sessionHash(request.headers.get('cookie'), config.siteUrl);
    if (hash) await accounts.endSession(hash);
  } catch (error) {
    // The cookie stays: saying "signed out" while the session still works would be wrong.
    console.error('sign-in:', databaseProblem(error));
    return problem(503, 'Could not sign you out. Try again.');
  }
  return json(200, { ok: true, signedIn: false }, [setCookie(SESSION_COOKIE, '', 0, config.siteUrl)]);
}
