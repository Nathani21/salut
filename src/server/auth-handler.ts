import { SESSION_DAYS, hashToken, type AccountStore } from './accounts.js';
import type { AuthConfig } from './auth-config.js';
import { cookieName, readCookie, setCookie } from './cookies.js';
import { authorizeUrl, exchangeCode, formatAttempt, newAttempt, parseAttempt, randomToken } from './google-sign-in.js';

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
const SESSION_COOKIE = 'salut_session';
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
    const previous = await sessionHash(cookies, config);
    if (previous) await accounts.endSession(previous);
    await accounts.startSession(googleSub.value, await hashToken(token), new Date(now() + SESSION_SECONDS * 1000));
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
  const hash = await sessionHash(request.headers.get('cookie'), config);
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
    const hash = await sessionHash(request.headers.get('cookie'), config);
    if (hash) await accounts.endSession(hash);
  } catch (error) {
    // The cookie stays: saying "signed out" while the session still works would be wrong.
    console.error('sign-in:', databaseProblem(error));
    return problem(503, 'Could not sign you out. Try again.');
  }
  return json(200, { ok: true, signedIn: false }, [setCookie(SESSION_COOKIE, '', 0, config.siteUrl)]);
}

/** The hash of this browser's session token, or null without one. Anything else never reaches the database. */
async function sessionHash(cookies: string | null, config: AuthConfig): Promise<string | null> {
  const token = readCookie(cookies, cookieName(SESSION_COOKIE, config.siteUrl));
  return token && /^[\w-]{43}$/.test(token) ? hashToken(token) : null;
}

/** For the log. Only the kind of error: the text of a database error can hold the values it was sent. */
function databaseProblem(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? ` ${String(error.code).slice(0, 20)}` : '';
  return `database problem (${error instanceof Error ? error.name : 'unknown'}${code})`;
}

function redirect(location: string, cookies: string[]): Response {
  return respond(303, null, { Location: location }, cookies);
}

function problem(status: number, error: string, headers: Record<string, string> = {}): Response {
  return respond(status, { ok: false, error }, headers, []);
}

function json(status: number, body: unknown, cookies: string[] = []): Response {
  return respond(status, body, {}, cookies);
}

function respond(status: number, body: unknown, extra: Record<string, string>, cookies: string[]): Response {
  const headers = new Headers({ 'Cache-Control': 'no-store', ...extra });
  if (body !== null) headers.set('Content-Type', 'application/json; charset=utf-8');
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}
