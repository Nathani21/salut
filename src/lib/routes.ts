/**
 * Hash routes, so each screen has a link and Back works with no router:
 *   #/               the scene list (also any hash that isn't a known route)
 *   #/scene/<id>     a scene's chat
 *   #/words          the learner's saved words
 *   #/about          what salut is, and privacy
 */

export type Route = { page: 'scenes' } | { page: 'scene'; sceneId: string } | { page: 'words' } | { page: 'about' };

/** The page a hash points to. Malformed scene ids fall back to the scene list. */
export function parseRoute(hash: string): Route {
  if (hash === '#/words') return { page: 'words' };
  if (hash === '#/about') return { page: 'about' };
  const match = /^#\/scene\/([a-z]+(?:-[a-z]+)*)$/.exec(hash);
  return match ? { page: 'scene', sceneId: match[1]! } : { page: 'scenes' };
}
