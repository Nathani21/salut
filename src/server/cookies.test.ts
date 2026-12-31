import { describe, expect, it } from 'vitest';
import { cookieName, readCookie, setCookie } from './cookies.js';

describe('readCookie', () => {
  it.each<[string | null, string, string | null]>([
    ['a=1; b=2', 'b', '2'],
    ['a=1;b=2', 'b', '2'],
    ['b=x=y', 'b', 'x=y'],
    ['ab=1', 'b', null],
    ['b', 'b', null],
    ['', 'b', null],
    [null, 'b', null],
  ])('in %j, %s is %j', (header, name, value) => {
    expect(readCookie(header, name)).toBe(value);
  });
});

describe('setCookie', () => {
  it('is Secure with the __Host- prefix on https', () => {
    expect(setCookie('s', 'v', 60, 'https://salut.example')).toBe(
      '__Host-s=v; Path=/; Max-Age=60; HttpOnly; SameSite=Lax; Secure',
    );
    expect(cookieName('s', 'https://salut.example')).toBe('__Host-s');
  });

  it('is plain on localhost', () => {
    expect(setCookie('s', '', 0, 'http://localhost:3000')).toBe('s=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
  });
});
