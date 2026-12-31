import { describe, expect, it } from 'vitest';
import { accountsShown, parseSignedIn, signInMessage } from './account.js';

describe('accountsShown', () => {
  it.each([
    ['localhost', true],
    ['salut-nathani.vercel.app', false],
    ['localhost.evil.example', false],
    ['', false],
  ])('on "%s": %s', (hostname, shown) => {
    expect(accountsShown(hostname)).toBe(shown);
  });
});

describe('signInMessage', () => {
  it.each<[string, string | null]>([
    ['?signin=cancelled', 'Sign-in cancelled.'],
    ['?signin=failed', 'Sign-in didn\u2019t work. Try again.'],
    ['?signin=<b>hi</b>', null],
    ['?other=failed', null],
    ['', null],
  ])('for "%s" is %s', (search, message) => {
    expect(signInMessage(search)).toBe(message);
  });
});

describe('parseSignedIn', () => {
  it.each<[unknown, boolean | null]>([
    [{ ok: true, signedIn: true }, true],
    [{ ok: true, signedIn: false }, false],
    [{ ok: false, signedIn: true }, null],
    [{ ok: true, signedIn: 'yes' }, null],
    [{ ok: false, error: 'no' }, null],
    [null, null],
    ['yes', null],
  ])('reads %j as %s', (body, signedIn) => {
    expect(parseSignedIn(body)).toBe(signedIn);
  });
});
