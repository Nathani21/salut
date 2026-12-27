import { describe, expect, it } from 'vitest';
import { parseRoute, type Route } from './routes.js';

describe('parseRoute', () => {
  it.each<[string, Route]>([
    ['#/scene/une-rencontre', { page: 'scene', sceneId: 'une-rencontre' }],
    ['#/scene/a-la-boulangerie', { page: 'scene', sceneId: 'a-la-boulangerie' }],
    ['#/words', { page: 'words' }],
    ['#/words/', { page: 'scenes' }],
    ['#/review', { page: 'review' }],
    ['#/about', { page: 'about' }],
    ['#/', { page: 'scenes' }],
    ['', { page: 'scenes' }],
    ['#/scene/', { page: 'scenes' }],
    ['#/scene/Rencontre', { page: 'scenes' }],
    ['#/scene/a-la-boulangerie/extra', { page: 'scenes' }],
    ['#/scene/<script>', { page: 'scenes' }],
    ['#/about/', { page: 'scenes' }],
    ['#/ABOUT', { page: 'scenes' }],
  ])('%s', (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
  });
});
