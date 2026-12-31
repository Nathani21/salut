import { err, ok, type Result } from '../lib/result.js';
import type { AuthConfig } from './auth-config.js';

/**
 * "Sign in with Google": OpenID Connect's authorization code flow, with PKCE. Only the `openid`
 * scope is asked for, so Google tells us its number for the account, and no name or email.
 */

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS: readonly unknown[] = ['https://accounts.google.com', 'accounts.google.com'];

/** The random values of one sign-in attempt, kept in a cookie until Google leads back. */
export interface SignInAttempt {
  /** Comes back in the address: proves this browser started the sign-in. */
  state: string;
  /** Comes back inside the ID token: proves the token was made for this attempt. */
  nonce: string;
  /** Sent with the code: a stolen code is useless without it (PKCE). */
  verifier: string;
}

/** 32 random bytes as 43 URL-safe characters. */
export function randomToken(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export function newAttempt(): SignInAttempt {
  return { state: randomToken(), nonce: randomToken(), verifier: randomToken() };
}

/** The attempt as a cookie value; `parseAttempt` reads it back. */
export function formatAttempt(attempt: SignInAttempt): string {
  return `${attempt.state}.${attempt.nonce}.${attempt.verifier}`;
}

/** The attempt from the cookie, or null when it isn't one of ours. */
export function parseAttempt(value: string | null): SignInAttempt | null {
  const match = /^([\w-]{43})\.([\w-]{43})\.([\w-]{43})$/.exec(value ?? '');
  return match ? { state: match[1]!, nonce: match[2]!, verifier: match[3]! } : null;
}

/** Where Google sends the browser back to. It must be listed, letter for letter, in the Google project. */
export function callbackUrl(siteUrl: string): string {
  return `${siteUrl}/api/auth/callback`;
}

/** Google's sign-in page for this attempt. */
export async function authorizeUrl(config: AuthConfig, attempt: SignInAttempt): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(attempt.verifier));
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: callbackUrl(config.siteUrl),
    response_type: 'code',
    scope: 'openid',
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: base64Url(new Uint8Array(digest)),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return `${AUTHORIZE_URL}?${params}`;
}

export interface ExchangeDeps {
  fetch: typeof fetch;
  /** Milliseconds since 1970. */
  now: () => number;
  timeoutMs?: number;
}

/**
 * Trades Google's code for an ID token and returns the account's number. The errors are for the
 * server's log: they never hold the code, the token or the secret.
 */
export async function exchangeCode(
  config: AuthConfig,
  attempt: SignInAttempt,
  code: string,
  deps: ExchangeDeps,
): Promise<Result<string>> {
  let body: unknown;
  try {
    const response = await deps.fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: callbackUrl(config.siteUrl),
        code_verifier: attempt.verifier,
      }).toString(),
      redirect: 'error',
      signal: AbortSignal.timeout(deps.timeoutMs ?? 10_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return err(`Google refused the code (${response.status})`);
    }
    body = await response.json();
  } catch {
    return err('Google could not be reached, or its answer could not be read');
  }
  const idToken = isObject(body) ? body.id_token : undefined;
  if (typeof idToken !== 'string') return err('Google sent no ID token');
  return readIdToken(idToken, config.clientId, attempt.nonce, deps.now());
}

/**
 * The account's number from an ID token, after checking who made it, who it is for, that it
 * belongs to this attempt and that it hasn't expired. The signature is not checked, which
 * OpenID Connect allows (Core 3.1.3.7, step 6) only because the token came straight from Google
 * over https. Never use this for a token that arrived any other way.
 */
export function readIdToken(idToken: string, clientId: string, nonce: string, now: number): Result<string> {
  const claims = decodeClaims(idToken);
  if (!claims) return err('the ID token could not be read');
  if (!ISSUERS.includes(claims.iss)) return err('the ID token is not from Google');
  if (claims.aud !== clientId) return err('the ID token is for another app');
  if (claims.azp !== undefined && claims.azp !== clientId) return err('the ID token was issued to another app');
  if (claims.nonce !== nonce) return err('the ID token is from another sign-in');
  if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now) return err('the ID token has expired');
  if (typeof claims.sub !== 'string' || claims.sub === '' || claims.sub.length > 255) {
    return err('the ID token names no account');
  }
  return ok(claims.sub);
}

function decodeClaims(idToken: string): Record<string, unknown> | null {
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  try {
    const binary = atob(parts[1]!.replaceAll('-', '+').replaceAll('_', '/'));
    const claims: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    return isObject(claims) ? claims : null;
  } catch {
    return null;
  }
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
