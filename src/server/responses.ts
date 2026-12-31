/** Answers shared by the account endpoints. Nothing about an account may be kept by a cache. */

export function redirect(location: string, cookies: string[]): Response {
  return respond(303, null, { Location: location }, cookies);
}

/** An error, with a message the page can show as it is. */
export function problem(status: number, error: string, headers: Record<string, string> = {}): Response {
  return respond(status, { ok: false, error }, headers, []);
}

export function json(status: number, body: unknown, cookies: string[] = []): Response {
  return respond(status, body, {}, cookies);
}

function respond(status: number, body: unknown, extra: Record<string, string>, cookies: string[]): Response {
  const headers = new Headers({ 'Cache-Control': 'no-store', ...extra });
  if (body !== null) headers.set('Content-Type', 'application/json; charset=utf-8');
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}

/** For the log. Only the kind of error: the text of a database error can hold the values it was sent. */
export function databaseProblem(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? ` ${String(error.code).slice(0, 20)}` : '';
  return `database problem (${error instanceof Error ? error.name : 'unknown'}${code})`;
}
