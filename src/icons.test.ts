import { describe, expect, it } from 'vitest';

/**
 * The page's icons. They live in public/, which Vite copies to the site root as they are.
 * (Imported assets under 4 KB would be inlined as data: URLs, which the CSP's img-src 'self' blocks.)
 */
const HTML = import.meta.glob('/index.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const html = HTML['/index.html']!;

describe('icons', () => {
  it.each([
    ['icon', '/favicon.png'],
    ['apple-touch-icon', '/apple-touch-icon.png'],
  ])('index.html links a %s from the site root (%s)', (rel, href) => {
    const link = [...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0]).find((tag) => tag.includes(`rel="${rel}"`));
    expect(link).toBeDefined();
    expect(link).toContain(`href="${href}"`);
  });
});
