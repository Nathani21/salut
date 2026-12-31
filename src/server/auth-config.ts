/** What sign-in needs from the environment. `siteUrl` is an origin: "https://example.com", no slash. */
export interface AuthConfig {
  siteUrl: string;
  clientId: string;
  clientSecret: string;
  databaseUrl: string;
}

/**
 * The sign-in settings, or null when one is missing or wrong, which turns sign-in off. The
 * site's address comes from here and never from the request, whose headers a caller can choose.
 * It must be https, except on localhost.
 */
export function authConfig(env: Record<string, string | undefined>): AuthConfig | null {
  const siteUrl = siteOrigin(env.SITE_URL?.trim() ?? '');
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const databaseUrl = env.DATABASE_URL?.trim();
  if (!siteUrl || !clientId || !clientSecret || !databaseUrl) return null;
  return { siteUrl, clientId, clientSecret, databaseUrl };
}

function siteOrigin(text: string): string | null {
  if (!URL.canParse(text)) return null;
  const url = new URL(text);
  const secure = url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost');
  return secure ? url.origin : null;
}
