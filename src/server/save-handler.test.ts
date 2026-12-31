import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Save } from '../lib/save.js';
import { hashToken, type AccountStore } from './accounts.js';
import { MAX_SAVE_BYTES, handleSave, type SaveDeps } from './save-handler.js';
import type { SaveStore } from './saves.js';

const SITE = 'https://salut.example';
const CONFIG = { siteUrl: SITE, clientId: 'c', clientSecret: 's', databaseUrl: 'd' };
const NATHAN = `__Host-salut_session=${'n'.repeat(43)}`;
const INES = `__Host-salut_session=${'i'.repeat(43)}`;
const save = (points: number): Save => ({ words: [], removed: [], progress: { day: 5, points, streak: 0, lastGoalDay: null } });

/** Two signed-in people and a fake database that follows the rules of `SaveStore`. */
async function world(change: Partial<SaveStore> = {}): Promise<{ deps: SaveDeps; rows: Map<string, { version: number; save: unknown }> }> {
  const users = new Map([
    [await hashToken('n'.repeat(43)), 'nathan'],
    [await hashToken('i'.repeat(43)), 'ines'],
  ]);
  const rows = new Map<string, { version: number; save: unknown }>();
  const accounts: AccountStore = {
    startSession: async () => {},
    findUser: async (hash) => users.get(hash) ?? null,
    endSession: async () => {},
  };
  const saves: SaveStore = {
    read: async (user) => rows.get(user) ?? null,
    async write(user, version, data) {
      if ((rows.get(user)?.version ?? 0) !== version) return null;
      rows.set(user, { version: version + 1, save: data });
      return version + 1;
    },
    ...change,
  };
  return { deps: { setup: { config: CONFIG, accounts, saves } }, rows };
}

const get = (cookie: string) => new Request(`${SITE}/api/save`, { headers: { cookie } });
const put = (cookie: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${SITE}/api/save`, {
    method: 'PUT',
    headers: { cookie, origin: SITE, 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
async function ask(request: Request, deps: SaveDeps): Promise<[number, unknown]> {
  const response = await handleSave(request, deps);
  expect(response.headers.get('cache-control')).toBe('no-store');
  return [response.status, await response.json()];
}

const realError = console.error;
let log: unknown[][] = [];
beforeEach(() => {
  log = [];
  console.error = (...args: unknown[]) => void log.push(args);
});
afterEach(() => {
  console.error = realError;
});

describe('handleSave', () => {
  it('starts empty, then gives back what was saved', async () => {
    const { deps } = await world();
    expect(await ask(get(NATHAN), deps)).toEqual([200, { ok: true, version: 0, save: null }]);
    expect(await ask(put(NATHAN, { version: 0, save: save(1) }), deps)).toEqual([200, { ok: true, version: 1 }]);
    expect(await ask(put(NATHAN, { version: 1, save: save(2) }), deps)).toEqual([200, { ok: true, version: 2 }]);
    expect(await ask(get(NATHAN), deps)).toEqual([200, { ok: true, version: 2, save: save(2) }]);
  });

  it('keeps accounts apart', async () => {
    const { deps, rows } = await world();
    await ask(put(NATHAN, { version: 0, save: save(1), userId: 'ines' }), deps);
    expect(await ask(get(INES), deps)).toEqual([200, { ok: true, version: 0, save: null }]);
    expect([...rows.keys()]).toEqual(['nathan']);
  });

  it('refuses to write over a version this device has not read', async () => {
    const { deps, rows } = await world();
    await ask(put(NATHAN, { version: 0, save: save(1) }), deps);
    for (const version of [0, 2]) {
      expect((await ask(put(NATHAN, { version, save: save(9) }), deps))[0]).toBe(409);
    }
    expect(rows.get('nathan')).toEqual({ version: 1, save: save(1) });
  });

  it.each(['', '__Host-salut_session=short', `__Host-salut_session=${'x'.repeat(43)}`])(
    'answers 401 with the cookie "%s"',
    async (cookie) => {
      const { deps, rows } = await world();
      expect((await ask(get(cookie), deps))[0]).toBe(401);
      expect((await ask(put(cookie, { version: 0, save: save(1) }), deps))[0]).toBe(401);
      expect(rows.size).toBe(0);
    },
  );

  it.each<[string, unknown]>([
    ['not JSON', '{'],
    ['null', 'null'],
    ['no version', { save: save(1) }],
    ['a negative version', { version: -1, save: save(1) }],
    ['half a version', { version: 0.5, save: save(1) }],
    ['a version too big for the database', { version: 2 ** 31, save: save(1) }],
    ['no save', { version: 0 }],
    ['a broken save', { version: 0, save: { ...save(1), words: [{ lemma: 'un pain' }] } }],
  ])('answers 400 to %s, and saves nothing', async (_, body) => {
    const { deps, rows } = await world();
    expect((await ask(put(NATHAN, body), deps))[0]).toBe(400);
    expect(rows.size).toBe(0);
  });

  it('only saves from our own pages, in JSON, up to a size', async () => {
    const { deps, rows } = await world();
    const body = { version: 0, save: save(1) };
    expect((await ask(put(NATHAN, body, { origin: 'https://evil.example' }), deps))[0]).toBe(403);
    expect((await ask(put(NATHAN, body, { 'content-type': 'text/plain' }), deps))[0]).toBe(415);
    expect((await ask(put(NATHAN, ' '.repeat(MAX_SAVE_BYTES + 1)), deps))[0]).toBe(413);
    expect(rows.size).toBe(0);
  });

  it('has room for a full list with every text at its longest', async () => {
    const french = (length: number) => '\u00e9t\u00e9 '.repeat(length).slice(0, length);
    const card = { reps: 12, interval: 365, ease: 2.36, lapses: 10, due: 1_798_735_272_761 };
    const words = Array.from({ length: 1000 }, (_, i) => ({
      lemma: `${i} ${french(75)}`,
      meaning: 'm'.repeat(300),
      example: french(1000),
      exampleEnglish: 'e'.repeat(1000),
      addedAt: 1_798_735_272_761,
      card,
    }));
    const removed = Array.from({ length: 1000 }, (_, i) => ({ key: `${i} ${french(75)}`, at: 1_798_735_272_761 }));
    const { deps } = await world();
    expect(await ask(put(NATHAN, { version: 0, save: { ...save(1), words, removed } }), deps)).toEqual([200, { ok: true, version: 1 }]);
  });

  it('answers 405 to other methods, and 503 when accounts are not set up', async () => {
    const { deps } = await world();
    const response = await handleSave(new Request(`${SITE}/api/save`, { method: 'DELETE' }), deps);
    expect([response.status, response.headers.get('allow')]).toEqual([405, 'GET, PUT']);
    expect((await ask(get(NATHAN), { setup: null }))[0]).toBe(503);
  });

  it('answers 503 when the database fails, and logs only the kind of error', async () => {
    const { deps } = await world({ read: () => Promise.reject(new Error('un pain, nathan')) });
    expect((await ask(get(NATHAN), deps))[0]).toBe(503);
    expect(log).toEqual([['save:', 'database problem (Error)']]);
  });
});
