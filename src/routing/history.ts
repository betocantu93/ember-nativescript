// The browser's history as the routing tree uses it, and a fake one for tests.
//
// Each history entry's state is `{ app, key, tree, trail }`: the snapshot of the whole navigation tree at that entry,
// the key of its focused page, and the keys of the entries before it. That is all a reload needs (the URL is the location's), and all a back or forward needs to
// know which pages to keep. Nothing goes to sessionStorage or a table in memory.

import { isNavSnap, type NavSnap } from './tree.ts';

export interface TreeHistoryState {
  /** Marks the state as the tree's: a state another script wrote is left alone. */
  app: 'ember-nativescript';
  /** The focused page's key. */
  key: string;
  tree: NavSnap;
  /**
   * The focused page's key in each history entry before this one that the tree wrote, oldest first (the last 50): the
   * entry `n` before this one is `trail.at(-n)`. A back goes back in history to the entry that shows the page it pops
   * to, skipping the entries of the pages it takes off with it (a wizard's steps), so the browser's back never shows
   * them again. A replace that took pages off (a wizard the new card replaced) goes back over their entries first.
   */
  trail?: string[];
  /** How many entries the tree wrote before this one (a replace keeps its entry's): a popstate's direction. */
  depth?: number;
}

export function isTreeState(value: unknown): value is TreeHistoryState {
  if (!value || typeof value !== 'object') return false;
  const state = value as Partial<TreeHistoryState>;
  return state.app === 'ember-nativescript' && typeof state.key === 'string' && isNavSnap(state.tree);
}

/** What the tree needs from `window.history` and `location`. */
export interface HistoryPort {
  readonly state: unknown;
  /** The current URL, as the router names it: path and query. */
  readonly url: string;
  push(state: TreeHistoryState, url: string): void;
  replace(state: TreeHistoryState, url: string): void;
  back(): void;
  /** A URL as the address bar shows it, for a link's `href`: with the root URL, or in the hash. */
  href?(url: string): string;
  /** Moves `delta` entries in history, as `history.go`: a popstate follows. */
  go(delta: number): void;
  /** Listens to the browser's back and forward. Returns the function that stops listening. */
  onPop(listener: (state: unknown) => void): () => void;
}

/** The browser's history. `rootURL` is the part of the path before the app's own URLs, as the router's. */
export function browserHistory(rootURL = '/'): HistoryPort {
  const root = rootURL.replace(/\/$/, '');
  const toApp = (path: string): string => (root && path.startsWith(root) ? path.slice(root.length) || '/' : path);
  return {
    get state() {
      return history.state;
    },
    get url() {
      return toApp(location.pathname) + location.search;
    },
    href: (url) => root + url,
    push: (state, url) => history.pushState(state, '', root + url),
    replace: (state, url) => history.replaceState(state, '', root + url),
    back: () => history.back(),
    go: (delta) => history.go(delta),
    onPop(listener) {
      const handler = (event: PopStateEvent): void => listener(event.state);
      addEventListener('popstate', handler);
      return () => removeEventListener('popstate', handler);
    },
  };
}

/**
 * The browser's history with the app's URLs in the location's hash (`index.html#/projects/3`), for a static host that
 * serves one file whatever the path: a reload or a shared link loads the same page, and the hash names the route.
 */
export function hashHistory(): HistoryPort {
  const page = (): string => location.pathname + location.search;
  return {
    get state() {
      return history.state;
    },
    get url() {
      return location.hash.replace(/^#/, '') || '/';
    },
    href: (url) => `${page()}#${url}`,
    push: (state, url) => history.pushState(state, '', `${page()}#${url}`),
    replace: (state, url) => history.replaceState(state, '', `${page()}#${url}`),
    back: () => history.back(),
    go: (delta) => history.go(delta),
    onPop(listener) {
      const handler = (event: PopStateEvent): void => listener(event.state);
      addEventListener('popstate', handler);
      return () => removeEventListener('popstate', handler);
    },
  };
}

interface FakeEntry {
  state: unknown;
  url: string;
}

/**
 * A browser's history in memory, for tests: entries, the current one, and `popstate` on back, forward and go. As in
 * a browser, popstate comes later (here, in a microtask), and a reload keeps the entries: start a new app on the same
 * FakeHistory.
 */
export class FakeHistory implements HistoryPort {
  readonly entries: FakeEntry[];
  index = 0;
  readonly #listeners = new Set<(state: unknown) => void>();
  /** Every push and replace, in order, for tests that check what was written. */
  readonly log: Array<{ method: 'push' | 'replace'; url: string }> = [];

  constructor(url = '/', state: unknown = null) {
    this.entries = [{ state, url }];
  }

  get state(): unknown {
    // A browser hands out a copy of the state (structured clone): so does this.
    return structuredClone(this.entries[this.index]!.state);
  }

  get url(): string {
    return this.entries[this.index]!.url;
  }

  get urls(): string[] {
    return this.entries.map((entry) => entry.url);
  }

  push(state: TreeHistoryState, url: string): void {
    this.entries.splice(this.index + 1, Infinity, { state: structuredClone(state), url });
    this.index++;
    this.log.push({ method: 'push', url });
  }

  replace(state: TreeHistoryState, url: string): void {
    this.entries[this.index] = { state: structuredClone(state), url };
    this.log.push({ method: 'replace', url });
  }

  back(): void {
    this.go(-1);
  }

  forward(): void {
    this.go(1);
  }

  go(delta: number): void {
    const index = this.index + delta;
    if (index < 0 || index >= this.entries.length || delta === 0) return;
    this.index = index;
    const state = this.state;
    queueMicrotask(() => {
      for (const listener of [...this.#listeners]) listener(state);
    });
  }

  /** Someone typed a URL, or followed a link from outside: a new entry with no state. Use with a new app. */
  open(url: string): void {
    this.entries.splice(this.index + 1, Infinity, { state: null, url });
    this.index++;
  }

  onPop(listener: (state: unknown) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  get listenerCount(): number {
    return this.#listeners.size;
  }
}
