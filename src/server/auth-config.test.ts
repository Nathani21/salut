import { describe, expect, it } from 'vitest';
import { authConfig } from './auth-config.js';

const ENV = {
  SITE_URL: 'https://salut.example',
  GOOGLE_CLIENT_ID: 'id',
  GOOGLE_CLIENT_SECRET: 'secret',
  DATABASE_URL: 'postgresql://db',
};

describe('authConfig', () => {
  it('reads the settings, trimmed', () => {
    expect(authConfig({ ...ENV, GOOGLE_CLIENT_ID: ' id ' })).toEqual({
      siteUrl: 'https://salut.example',
      clientId: 'id',
      clientSecret: 'secret',
      databaseUrl: 'postgresql://db',
    });
  });

  it.each(['SITE_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'DATABASE_URL'])('is off without %s', (name) => {
    expect(authConfig({ ...ENV, [name]: undefined })).toBeNull();
    expect(authConfig({ ...ENV, [name]: '  ' })).toBeNull();
  });

  it.each<[string, string | null]>([
    ['http://localhost:3000', 'http://localhost:3000'],
    ['https://salut.example/', 'https://salut.example'],
    ['http://salut.example', null],
    ['http://localhost.evil.example', null],
    ['salut.example', null],
    ['javascript:alert(1)', null],
  ])('takes the address %s as %s', (SITE_URL, siteUrl) => {
    expect(authConfig({ ...ENV, SITE_URL })?.siteUrl ?? null).toBe(siteUrl);
  });
});
