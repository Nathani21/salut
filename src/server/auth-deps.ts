import { authConfig } from './auth-config.js';
import type { AuthDeps } from './auth-handler.js';
import { neonAccounts } from './neon-accounts.js';

/** The real Google and the real database, for the functions in `api/auth/`. Wiring only. */
export function authDeps(env: Record<string, string | undefined>): AuthDeps {
  const config = authConfig(env);
  return { setup: config && { config, accounts: neonAccounts(config.databaseUrl) }, fetch };
}
