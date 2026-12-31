import { neon } from '@neondatabase/serverless';
import type { AccountStore } from './accounts.js';

/**
 * Accounts in Neon Postgres, over HTTP (see `db/001-accounts.sql`). Only queries here: the rules
 * and their tests are in `auth-handler.ts`. Values in the templates are sent as parameters,
 * never as part of the SQL.
 */
export function neonAccounts(databaseUrl: string): AccountStore {
  const sql = neon(databaseUrl);
  return {
    async startSession(googleSub, tokenHash, expiresAt, previousHash) {
      // One statement, so all of it happens or none of it. The update changes
      // nothing: it makes Postgres return the id of an account that already exists.
      await sql`
        with account as (
          insert into users (google_sub) values (${googleSub})
          on conflict (google_sub) do update set google_sub = excluded.google_sub
          returning id
        ), ended as (
          delete from sessions where expires_at <= now() or token_hash = ${previousHash}::text
        )
        insert into sessions (token_hash, user_id, expires_at)
        select ${tokenHash}, id, ${expiresAt.toISOString()}::timestamptz from account`;
    },

    async findUser(tokenHash) {
      const rows = await sql`select user_id from sessions where token_hash = ${tokenHash} and expires_at > now()`;
      const id: unknown = rows[0]?.user_id;
      return typeof id === 'string' ? id : null;
    },

    async endSession(tokenHash) {
      await sql`delete from sessions where token_hash = ${tokenHash}`;
    },
  };
}
