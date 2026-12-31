import type { Save } from '../lib/save.js';

/** What saving needs from the database. The real one is in `neon-saves.ts`; tests use a fake. */
export interface SaveStore {
  /** The account's save, or null before its first one. */
  read(userId: string): Promise<{ version: number; save: unknown } | null>;
  /**
   * Writes over `version` (0 for the first save) and returns the new version, or null, changing
   * nothing, when the account's save has another version by now.
   */
  write(userId: string, version: number, save: Save): Promise<number | null>;
}
