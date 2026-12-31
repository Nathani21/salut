import { neon } from '@neondatabase/serverless';
import type { SaveStore } from './saves.js';

/** Saves in Neon Postgres (see `db/002-saves.sql`). Only queries here, with every value a parameter. */
export function neonSaves(databaseUrl: string): SaveStore {
  const sql = neon(databaseUrl);
  return {
    async read(userId) {
      const rows = await sql`select version, data::text as data from saves where user_id = ${userId}`;
      const row = rows[0];
      return row ? { version: Number(row.version), save: JSON.parse(String(row.data)) } : null;
    },

    // Checking the version and writing are one statement: of two devices at the same moment, one wins.
    async write(userId, version, save) {
      const data = JSON.stringify(save);
      const rows =
        version === 0
          ? await sql`
              insert into saves (user_id, data) values (${userId}, ${data}::json)
              on conflict (user_id) do nothing
              returning version`
          : await sql`
              update saves set data = ${data}::json, version = version + 1, updated_at = now()
              where user_id = ${userId} and version = ${version}
              returning version`;
      return rows[0] ? Number(rows[0].version) : null;
    },
  };
}
