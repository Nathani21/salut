import type { AccountStore } from './accounts.js';
import { authConfig, type AuthConfig } from './auth-config.js';
import type { AuthDeps } from './auth-handler.js';
import { neonAccounts } from './neon-accounts.js';
import { neonSaves } from './neon-saves.js';
import type { SaveStore } from './saves.js';

/** The real Google and the real database, for the functions in `api/`. Wiring only. */
export function authDeps(env: Record<string, string | undefined>): AuthDeps {
  return { setup: accountSetup(env), fetch };
}

/** The settings with the database behind them, or null when accounts aren't set up. */
export function accountSetup(
  env: Record<string, string | undefined>,
): { config: AuthConfig; accounts: AccountStore; saves: SaveStore } | null {
  const config = authConfig(env);
  if (!config) return null;
  return { config, accounts: neonAccounts(config.databaseUrl), saves: neonSaves(config.databaseUrl) };
}
