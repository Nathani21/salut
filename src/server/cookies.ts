/** Reading and writing the two sign-in cookies. Pure. */

/** The value of a cookie in a `Cookie` header, or null. */
export function readCookie(header: string | null, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}

/**
 * On https the "__Host-" prefix makes the browser refuse the cookie unless it is Secure and was
 * set by this exact host. Localhost has no https, so the plain name is used there.
 */
export function cookieName(name: string, siteUrl: string): string {
  return isHttps(siteUrl) ? `__Host-${name}` : name;
}

/**
 * A `Set-Cookie` value that page scripts can't read. SameSite=Lax still sends it when Google
 * leads back to the site, but not with other sites' forms or requests. `maxAge` 0 deletes it.
 */
export function setCookie(name: string, value: string, maxAge: number, siteUrl: string): string {
  const secure = isHttps(siteUrl) ? '; Secure' : '';
  return `${cookieName(name, siteUrl)}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}

function isHttps(siteUrl: string): boolean {
  return siteUrl.startsWith('https:');
}
