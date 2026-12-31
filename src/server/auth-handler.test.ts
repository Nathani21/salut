import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SESSION_DAYS, hashToken, type AccountStore } from './accounts.js';
import { finishSignIn, readSession, signOut, startSignIn, type AuthDeps } from './auth-handler.js';

const SITE = 'https://salut.example';
const CONFIG = { siteUrl: SITE, clientId: 'my-app', clientSecret: 'shh-secret', databaseUrl: 'postgresql://shh-db' };
const NOW = Date.UTC(2027, 0, 1);
const DAY = 24 * 60 * 60 * 1000;

interface World {
  deps: AuthDeps;
  sessions: Map<string, { user: string; expiresAt: Date }>;
  google: { sub: string; calls: number; nonce: string; status: number };
}

/** A fake Google that signs in `google.sub`, and a fake database. */
function world(change: Partial<AccountStore> = {}): World {
  const sessions: World['sessions'] = new Map();
  const google = { sub: '1234', calls: 0, nonce: '', status: 200 };
  const accounts: AccountStore = {
    async startSession(user, hash, expiresAt, previousHash) {
      if (previousHash !== null) sessions.delete(previousHash);
      sessions.set(hash, { user, expiresAt });
    },
    findUser: async (hash) => sessions.get(hash)?.user ?? null,
    async endSession(hash) {
      sessions.delete(hash);
    },
    ...change,
  };
  const claims = () => ({ iss: 'https://accounts.google.com', aud: 'my-app', sub: google.sub, nonce: google.nonce, exp: NOW / 1000 + 60 });
  const fetchFn = async () => {
    google.calls += 1;
    return Response.json({ id_token: `h.${btoa(JSON.stringify(claims()))}.s` }, { status: google.status });
  };
  return { deps: { setup: { config: CONFIG, accounts }, fetch: fetchFn as unknown as typeof fetch, now: () => NOW }, sessions, google };
}

const get = (path: string, cookie = '') => new Request(SITE + path, { headers: { cookie } });
const post = (cookie: string, origin: string | null = SITE) =>
  new Request(`${SITE}/api/auth/signout`, { method: 'POST', headers: { cookie, ...(origin === null ? {} : { origin }) } });
/** "name=value" of the cookie a response sets, as the browser would send it back. */
const sent = (response: Response, name: string) =>
  response.headers.getSetCookie().find((c) => c.startsWith(`${name}=`))?.split(';')[0] ?? null;

/** Starts a sign-in; returns the attempt's cookie and the state Google would send back. */
async function start(w: World) {
  const response = await startSignIn(get('/api/auth/google'), w.deps);
  const params = new URL(response.headers.get('location')!).searchParams;
  w.google.nonce = params.get('nonce')!;
  return { response, state: params.get('state')!, cookie: sent(response, '__Host-salut_signin')! };
}

/** A whole sign-in; returns the session cookie. */
async function signIn(w: World, already = ''): Promise<string> {
  const { state, cookie } = await start(w);
  const response = await finishSignIn(get(`/api/auth/callback?state=${state}&code=c`, `${cookie}; ${already}`), w.deps);
  expect(response.headers.get('location')).toBe(`${SITE}/`);
  return sent(response, '__Host-salut_session')!;
}

const signedIn = async (w: World, cookie: string) => (await readSession(get('/api/auth/session', cookie), w.deps)).json();

const realError = console.error;
let log: unknown[][] = [];
beforeEach(() => {
  log = [];
  console.error = (...args: unknown[]) => void log.push(args);
});
afterEach(() => {
  console.error = realError;
  expect(JSON.stringify(log)).not.toMatch(/shh|1234/); // no secret and no account in the log
});

describe('signing in', () => {
  it('goes to Google and keeps the attempt in a cookie that scripts cannot read', async () => {
    const { response } = await start(world());
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toMatch(/^https:\/\/accounts\.google\.com\//);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.getSetCookie()).toHaveLength(1);
    expect(response.headers.getSetCookie()[0]).toMatch(/; Path=\/; Max-Age=600; HttpOnly; SameSite=Lax; Secure$/);
  });

  it('ends signed in, with only the hash of the token in the database', async () => {
    const w = world();
    const cookie = await signIn(w);
    const token = cookie.split('=')[1]!;
    expect(token).toHaveLength(43);
    expect([...w.sessions]).toEqual([
      [await hashToken(token), { user: '1234', expiresAt: new Date(NOW + SESSION_DAYS * DAY) }],
    ]);
    expect(await signedIn(w, cookie)).toEqual({ ok: true, signedIn: true });
  });

  it("deletes the attempt's cookie when it ends", async () => {
    const w = world();
    const { state, cookie } = await start(w);
    const response = await finishSignIn(get(`/api/auth/callback?state=${state}&code=c`, cookie), w.deps);
    expect(response.headers.getSetCookie()).toHaveLength(2);
    expect(response.headers.getSetCookie()[0]).toMatch(/^__Host-salut_signin=; Path=\/; Max-Age=0;/);
  });

  it('replaces the session this browser had', async () => {
    const w = world();
    const first = await signIn(w);
    w.google.sub = '5678';
    const second = await signIn(w, first);
    expect(second).not.toBe(first);
    expect([...w.sessions.values()].map((s) => s.user)).toEqual(['5678']);
  });
});

describe('a sign-in that goes wrong', () => {
  it('leaves the session this browser had, when the new one cannot be saved', async () => {
    const w = world();
    const first = await signIn(w);
    const setup = w.deps.setup!;
    const broken: AuthDeps = {
      ...w.deps,
      setup: { ...setup, accounts: { ...setup.accounts, startSession: () => Promise.reject(new Error('shh')) } },
    };
    const { state, cookie } = await start(w);
    const response = await finishSignIn(get(`/api/auth/callback?state=${state}&code=c`, `${cookie}; ${first}`), broken);
    expect(response.headers.get('location')).toBe(`${SITE}/?signin=failed`);
    expect(sent(response, '__Host-salut_session')).toBeNull();
    expect(await signedIn(w, first)).toEqual({ ok: true, signedIn: true });
  });

  async function fails(w: World, path: string, cookie: string, result = 'failed') {
    const response = await finishSignIn(get(path, cookie), w.deps);
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe(`${SITE}/?signin=${result}`);
    expect(sent(response, '__Host-salut_session')).toBeNull();
    expect(w.sessions.size).toBe(0);
  }

  it('asks Google nothing when the answer belongs to no attempt in this browser', async () => {
    const w = world();
    const { state, cookie } = await start(w);
    await fails(w, `/api/auth/callback?state=${state}&code=c`, '');
    await fails(w, '/api/auth/callback?state=other&code=c', cookie);
    await fails(w, '/api/auth/callback?code=c', cookie);
    await fails(w, '/api/auth/callback?error=access_denied', cookie);
    await fails(w, `/api/auth/callback?state=${state}`, cookie);
    expect(w.google.calls).toBe(0);
  });

  it('says when the learner cancelled', async () => {
    const w = world();
    const { state, cookie } = await start(w);
    await fails(w, `/api/auth/callback?state=${state}&error=access_denied`, cookie, 'cancelled');
  });

  it('fails when Google refuses, or its token is for another attempt', async () => {
    const w = world();
    const { state, cookie } = await start(w);
    w.google.status = 400;
    await fails(w, `/api/auth/callback?state=${state}&code=c`, cookie);
    w.google.status = 200;
    w.google.nonce = 'another';
    await fails(w, `/api/auth/callback?state=${state}&code=c`, cookie);
  });

  it('fails when the database does, logging the kind of error only', async () => {
    const w = world({ startSession: () => Promise.reject(Object.assign(new Error('shh 1234'), { code: '08006' })) });
    const { state, cookie } = await start(w);
    await fails(w, `/api/auth/callback?state=${state}&code=c`, cookie);
    expect(log).toEqual([['sign-in:', 'database problem (Error 08006)']]);
  });
});

describe('readSession', () => {
  it.each(['', '__Host-salut_session=short', `salut_session=${'x'.repeat(43)}`])(
    'is signed out with the cookie "%s", without asking the database',
    async (cookie) => {
      const w = world({ findUser: () => Promise.reject(new Error('asked')) });
      expect(await signedIn(w, cookie)).toEqual({ ok: true, signedIn: false });
    },
  );

  it('is signed out with an unknown session', async () => {
    expect(await signedIn(world(), `__Host-salut_session=${'x'.repeat(43)}`)).toEqual({ ok: true, signedIn: false });
  });

  it('says so when the database fails, instead of "signed out"', async () => {
    const w = world({ findUser: () => Promise.reject(new Error('shh')) });
    expect((await readSession(get('/', `__Host-salut_session=${'x'.repeat(43)}`), w.deps)).status).toBe(503);
  });
});

describe('signOut', () => {
  it('ends this session and deletes the cookie, leaving other sessions alone', async () => {
    const w = world();
    const laptop = await signIn(w);
    const phone = await signIn(w);
    const response = await signOut(post(laptop), w.deps);
    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()[0]).toMatch(/^__Host-salut_session=; Path=\/; Max-Age=0;/);
    expect(await signedIn(w, laptop)).toEqual({ ok: true, signedIn: false });
    expect(await signedIn(w, phone)).toEqual({ ok: true, signedIn: true });
  });

  it.each([null, 'null', 'https://evil.example', 'http://salut.example'])('refuses the origin %s', async (origin) => {
    const w = world();
    const cookie = await signIn(w);
    expect((await signOut(post(cookie, origin), w.deps)).status).toBe(403);
    expect(w.sessions.size).toBe(1);
  });

  it('keeps the cookie when the database fails', async () => {
    const w = world({ endSession: () => Promise.reject(new Error('shh')) });
    const response = await signOut(post(`__Host-salut_session=${'x'.repeat(43)}`), w.deps);
    expect(response.status).toBe(503);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});

describe('every endpoint', () => {
  it('answers only its own method', async () => {
    const { deps } = world();
    for (const handler of [startSignIn, finishSignIn, readSession]) {
      const response = await handler(post(''), deps);
      expect([response.status, response.headers.get('allow')]).toEqual([405, 'GET']);
    }
    const response = await signOut(get('/'), deps);
    expect([response.status, response.headers.get('allow')]).toEqual([405, 'POST']);
  });

  it('is off when sign-in is not set up: nobody is signed in', async () => {
    const deps = { ...world().deps, setup: null };
    expect((await startSignIn(get('/'), deps)).status).toBe(503);
    expect((await finishSignIn(get('/'), deps)).status).toBe(503);
    expect((await signOut(post(''), deps)).status).toBe(503);
    expect(await (await readSession(get('/'), deps)).json()).toEqual({ ok: true, signedIn: false });
  });
});
