import { describe, expect, it } from 'vitest';
import { parseRoute, type Route } from './routes.js';

describe('parseRoute', () => {
  it.each<[string, Route]>([
    ['#/scene/salve-forum', { page: 'scene', sceneId: 'salve-forum' }],
    ['#/scene/in-foro', { page: 'scene', sceneId: 'in-foro' }],
    ['#/about', { page: 'about' }],
    ['#/', { page: 'scenes' }],
    ['', { page: 'scenes' }],
    ['#/scene/', { page: 'scenes' }],
    ['#/scene/Salve', { page: 'scenes' }],
    ['#/scene/in-foro/extra', { page: 'scenes' }],
    ['#/scene/<script>', { page: 'scenes' }],
    ['#/about/', { page: 'scenes' }],
    ['#/ABOUT', { page: 'scenes' }],
  ])('%s', (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
  });
});
