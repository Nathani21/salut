// GET and PUT /api/save on Vercel. Thin on purpose: the logic and its tests are in src/server/save-handler.ts.
import { accountSetup } from '../src/server/auth-deps.js';
import { handleSave } from '../src/server/save-handler.js';

declare const process: { env: Record<string, string | undefined> };

const setup = accountSetup(process.env);

export default {
  fetch: (request: Request): Promise<Response> => handleSave(request, { setup }),
};
