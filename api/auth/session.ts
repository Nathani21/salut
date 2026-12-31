// GET /api/auth/session on Vercel. Thin on purpose: the logic and its tests are in src/server/auth-handler.ts.
import { authDeps } from '../../src/server/auth-deps.js';
import { readSession } from '../../src/server/auth-handler.js';

declare const process: { env: Record<string, string | undefined> };

const deps = authDeps(process.env);

export default {
  fetch: (request: Request): Promise<Response> => readSession(request, deps),
};
