import { parseSave } from '../lib/save.js';
import type { AccountStore } from './accounts.js';
import type { AuthConfig } from './auth-config.js';
import { isJsonContentType, readLimitedText } from './chat-handler.js';
import { databaseProblem, json, problem } from './responses.js';
import type { SaveStore } from './saves.js';
import { sessionHash } from './session.js';

export interface SaveDeps {
  /** Null when accounts aren't set up on this server. */
  setup: { config: AuthConfig; accounts: AccountStore; saves: SaveStore } | null;
}

/** Room for a full word list with every text at its longest, in French. Vercel itself stops at 4.5 MB. */
export const MAX_SAVE_BYTES = 4_000_000;

/**
 * /api/save, for the signed-in account and no other: the request can't name an account.
 * - GET: `{ version, save }`, or version 0 and null before the first save
 * - PUT `{ version, save }`: writes over that version. 409 when another device was first: the page
 *   then reads again, merges and retries, so no device overwrites changes it hasn't seen
 */
export async function handleSave(request: Request, deps: SaveDeps): Promise<Response> {
  const { method } = request;
  if (method !== 'GET' && method !== 'PUT') return problem(405, 'Use GET or PUT.', { Allow: 'GET, PUT' });
  if (!deps.setup) return problem(503, 'Accounts are not set up yet.');
  const { config, accounts, saves } = deps.setup;
  if (method === 'PUT') {
    if (request.headers.get('origin') !== config.siteUrl) return problem(403, 'Save from the site itself.');
    if (!isJsonContentType(request.headers.get('content-type'))) return problem(415, 'Send JSON.');
  }

  try {
    const hash = await sessionHash(request.headers.get('cookie'), config.siteUrl);
    const userId = hash && (await accounts.findUser(hash));
    if (!userId) return problem(401, 'You are signed out.');

    if (method === 'GET') {
      const found = await saves.read(userId);
      return json(200, { ok: true, version: found?.version ?? 0, save: found?.save ?? null });
    }

    const raw = await readLimitedText(request.body, MAX_SAVE_BYTES);
    if (raw === null) return problem(413, 'Your words take too much room to save.');
    const body = parseBody(raw);
    if (!body) return problem(400, 'The request was not valid.');
    const save = parseSave(body.save);
    if (!save.ok) return problem(400, save.error);
    const version = await saves.write(userId, body.version, save.value);
    if (version === null) return problem(409, 'Another device saved first.');
    return json(200, { ok: true, version });
  } catch (error) {
    console.error('save:', databaseProblem(error));
    return problem(503, 'Could not reach your account. Try again later.');
  }
}

function parseBody(raw: string): { version: number; save: unknown } | null {
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof body !== 'object' || body === null) return null;
  const { version, save } = body as { version?: unknown; save?: unknown };
  // The most a Postgres integer can hold, so a bigger number is a bad request and not a database error.
  const valid = typeof version === 'number' && Number.isInteger(version) && version >= 0 && version < 2 ** 31;
  return valid ? { version, save } : null;
}
