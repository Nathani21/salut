import { describe, expect, it } from 'vitest';

/**
 * The security headers live in vercel.json, which no other test reads. These checks keep
 * the Content-Security-Policy strict (nothing from other sites, no inline code) and make
 * sure index.html still works under it.
 */
const FILES = import.meta.glob(['/vercel.json', '/index.html'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

const config = JSON.parse(FILES['/vercel.json']!) as { headers: HeaderRule[] };
const everyPage = config.headers.find((rule) => rule.source === '/(.*)');
const header = (key: string) => everyPage?.headers.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;

/** The CSP as a map: directive name → its sources. */
function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .filter((words) => words[0])
      .map(([name, ...sources]) => [name!, sources]),
  );
}

describe('security headers (vercel.json)', () => {
  it('apply to every path', () => {
    expect(everyPage).toBeDefined();
  });

  it('set a strict Content-Security-Policy', () => {
    const csp = directives(header('Content-Security-Policy') ?? '');
    expect(csp.get('default-src')).toEqual(["'none'"]);
    expect(csp.get('script-src')).toEqual(["'self'"]);
    expect(csp.get('style-src')).toEqual(["'self'"]);
    expect(csp.get('connect-src')).toEqual(["'self'"]); // the page only talks to /api/chat
    expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
    expect(csp.get('base-uri')).toEqual(["'none'"]);
    expect(header('Content-Security-Policy')).not.toMatch(/unsafe|\*|https?:|data:/);
  });

  it.each([
    ['X-Content-Type-Options', 'nosniff'],
    ['X-Frame-Options', 'DENY'],
    ['Referrer-Policy', 'no-referrer'],
  ])('set %s', (key, value) => {
    expect(header(key)).toBe(value);
  });
});

describe('index.html under the CSP', () => {
  const html = FILES['/index.html']!;

  it('has no inline scripts (each script loads a file)', () => {
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    expect(scripts.length).toBeGreaterThan(0);
    for (const [, attrs, body] of scripts) {
      expect(attrs).toMatch(/\bsrc=/);
      expect(body!.trim()).toBe('');
    }
  });

  it('has no inline styles or event handlers', () => {
    expect(html).not.toMatch(/<style\b|\sstyle=|\son[a-z]+=/i);
  });
});