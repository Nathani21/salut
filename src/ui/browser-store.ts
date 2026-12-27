import type { KeyValueStore } from '../lib/storage.js';

/** Where localStorage is looked up: the window in the browser, a fake object in tests. */
export interface StorageScope {
  readonly localStorage?: KeyValueStore | null;
}

/**
 * The browser's localStorage, or null where it can't be used: missing, or blocked so that
 * even reading the property throws (some privacy settings do that).
 */
export function browserStore(scope: StorageScope = globalThis as StorageScope): KeyValueStore | null {
  try {
    return scope.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Runs `changed` when another tab changes what is saved under `key` (browsers don't send this to
 * the tab that made the change). Returns a function that stops listening.
 */
export function onStoreChange(key: string, changed: () => void): () => void {
  const listener = (event: StorageEvent) => {
    if (event.key === key || event.key === null) changed(); // null: everything was cleared
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}
