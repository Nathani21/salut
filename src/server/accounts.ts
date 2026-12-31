/** What sign-in needs from the database. The real one is in `neon-accounts.ts`; tests use a fake. */
export interface AccountStore {
  /**
   * Creates the account on its first sign-in, and a session for it that takes the place of
   * `previousHash`, the session this browser had. All or nothing: if it fails, the old one still works.
   */
  startSession(googleSub: string, tokenHash: string, expiresAt: Date, previousHash: string | null): Promise<void>;
  /** The account a session belongs to, or null when the session is unknown or has expired. */
  findUser(tokenHash: string): Promise<string | null>;
  endSession(tokenHash: string): Promise<void>;
}

/** How long a sign-in lasts. */
export const SESSION_DAYS = 90;

/** What the database keeps of a session token, so reading the database is not enough to sign in. */
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
