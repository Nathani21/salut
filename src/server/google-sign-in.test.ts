import { describe, expect, it } from 'vitest';
import {
  authorizeUrl,
  exchangeCode,
  formatAttempt,
  newAttempt,
  parseAttempt,
  readIdToken,
  type SignInAttempt,
} from './google-sign-in.js';

const CONFIG = { siteUrl: 'https://salut.example', clientId: 'my-app', clientSecret: 'shh-secret', databaseUrl: 'db' };
const NOW = Date.UTC(2027, 0, 1);
// The verifier and its challenge are the example of RFC 7636, appendix B.
const ATTEMPT: SignInAttempt = {
  state: 's'.repeat(43),
  nonce: 'n'.repeat(43),
  verifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
};
const CLAIMS = { iss: 'https://accounts.google.com', aud: 'my-app', sub: '1234', nonce: ATTEMPT.nonce, exp: NOW / 1000 + 60 };

function token(claims: unknown): string {
  const part = (value: unknown) => btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  return `${part({ alg: 'RS256' })}.${part(claims)}.signature`;
}

const read = (claims: unknown) => readIdToken(token(claims), 'my-app', ATTEMPT.nonce, NOW);

describe('a sign-in attempt', () => {
  it('has three different random values, and survives the cookie', () => {
    const attempt = newAttempt();
    expect(new Set([attempt.state, attempt.nonce, attempt.verifier]).size).toBe(3);
    expect(newAttempt().state).not.toBe(attempt.state);
    expect(parseAttempt(formatAttempt(attempt))).toEqual(attempt);
  });

  it.each([null, '', 'a.b.c', 'x'.repeat(131), `${formatAttempt(ATTEMPT)}.more`])('is not read from %j', (value) => {
    expect(parseAttempt(value)).toBeNull();
  });
});

describe('authorizeUrl', () => {
  it("asks for the account's number only, and sends the hash of the verifier, never the verifier", async () => {
    const url = new URL(await authorizeUrl(CONFIG, ATTEMPT));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'my-app',
      redirect_uri: 'https://salut.example/api/auth/callback',
      response_type: 'code',
      scope: 'openid',
      state: ATTEMPT.state,
      nonce: ATTEMPT.nonce,
      code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
  });
});

describe('readIdToken', () => {
  it("returns the account's number", () => {
    expect(read(CLAIMS)).toEqual({ ok: true, value: '1234' });
    expect(read({ ...CLAIMS, iss: 'accounts.google.com', azp: 'my-app' }).ok).toBe(true);
  });

  it.each<[string, Record<string, unknown>]>([
    ['another issuer', { iss: 'https://evil.example' }],
    ['another app', { aud: 'other-app' }],
    ['several apps', { aud: ['my-app', 'other-app'] }],
    ['a token issued to another app', { azp: 'other-app' }],
    ['another attempt', { nonce: 'other' }],
    ['no nonce', { nonce: undefined }],
    ['an expired token', { exp: NOW / 1000 }],
    ['no expiry', { exp: undefined }],
    ['no account', { sub: undefined }],
    ['an empty account', { sub: '' }],
    ['a number for an account', { sub: 1234 }],
    ['a huge account', { sub: '1'.repeat(256) }],
  ])('rejects %s', (_, change) => {
    expect(read({ ...CLAIMS, ...change }).ok).toBe(false);
  });

  it.each(['', 'a.b', 'a.%%%.c', `a.${btoa('[]')}.c`, `a.${btoa('null')}.c`])('rejects the broken token %j', (broken) => {
    expect(readIdToken(broken, 'my-app', ATTEMPT.nonce, NOW).ok).toBe(false);
  });
});

describe('exchangeCode', () => {
  const exchange = (answer: () => Promise<Response>, calls: [string, RequestInit][] = []) =>
    exchangeCode(CONFIG, ATTEMPT, 'the-code', {
      fetch: ((url: string, init: RequestInit) => {
        calls.push([url, init]);
        return answer();
      }) as typeof fetch,
      now: () => NOW,
    });

  it('sends the code, the secret and the verifier to Google, in the body', async () => {
    const calls: [string, RequestInit][] = [];
    expect(await exchange(async () => Response.json({ id_token: token(CLAIMS) }), calls)).toEqual({ ok: true, value: '1234' });
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toBe('https://oauth2.googleapis.com/token');
    expect(Object.fromEntries(new URLSearchParams(calls[0]![1].body as string))).toEqual({
      grant_type: 'authorization_code',
      code: 'the-code',
      client_id: 'my-app',
      client_secret: 'shh-secret',
      redirect_uri: 'https://salut.example/api/auth/callback',
      code_verifier: ATTEMPT.verifier,
    });
  });

  it.each<[string, () => Promise<Response>]>([
    ['a refusal', async () => Response.json({ error: 'invalid_grant the-code' }, { status: 400 })],
    ['no token', async () => Response.json({})],
    ['a list', async () => Response.json([])],
    ['not JSON', async () => new Response('<html>')],
    ['no connection', () => Promise.reject(new Error('the-code shh-secret'))],
    ['a bad token', async () => Response.json({ id_token: token({ ...CLAIMS, aud: 'other-app' }) })],
  ])('fails on %s, without the code or the secret in the error', async (_, answer) => {
    const result = await exchange(answer);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toMatch(/the-code|shh-secret/);
  });
});
