// The navigation tree: what is on screen, as a tree of keyed entries in stacks and tabs, independent of Ember and of
// views. A stack holds entries, the last one on top; tabs hold one stack per tab and the active one. An entry is one
// page; a page whose route is a layout holds a navigator of its own (its `child`), to any depth.
//
// Everything here is plain data and pure decisions: which entry a destination lands on, what a back pops, what a
// snapshot (the JSON kept in `history.state`) says, and how to get from one tree to another. The controller
// (controller.ts) does what these decide, with pages and the router.

import { tracked } from '@glimmer/tracking';

/** A route of an entry's span: its name, params, and, once resolved, its model. */
export interface TreeLevel {
  name: string;
  paramNames?: string[];
  params: Record<string, string | undefined>;
  model?: unknown;
}

/** The JSON of an entry, as `history.state` keeps it. */
export interface EntrySnap {
  key: string;
  levels: Array<{ name: string; params: Record<string, string | undefined> }>;
  url: string;
  query?: Record<string, unknown>;
  modal?: boolean;
  child?: NavSnap;
}

export interface StackSnap {
  kind: 'stack';
  entries: EntrySnap[];
}

export interface TabsSnap {
  kind: 'tabs';
  active: string;
  branches: Record<string, StackSnap>;
}

export type NavSnap = StackSnap | TabsSnap;

let lastKey = 0;
/** A key unique in this tab of the browser: a reload's snapshot keeps the keys it had. */
export const newKey = (): string => `e${Date.now().toString(36)}-${(++lastKey).toString(36)}`;

export type EntryStatus = 'ready' | 'placeholder';

export class TreeEntry {
  readonly key: string;
  @tracked levels: TreeLevel[];
  @tracked url: string;
  @tracked query: Record<string, unknown>;
  /** `placeholder`: known from a snapshot, its model not loaded; it shows the loading page until revealed. */
  @tracked status: EntryStatus;
  readonly modal: boolean;
  /**
   * An error substate's page (`templates/error.gts`, `templates/todos/error.gts`): shown over the page a transition
   * failed from, at that page's URL, until a back or the next transition takes it off. Not in snapshots.
   */
  readonly error: boolean;
  /**
   * A loading substate's page (`templates/loading.gts`), pushed as a slow transition starts: the transition's page takes
   * its place when it finishes, without a second slide; an abort takes it off. Not in snapshots.
   */
  readonly provisional: boolean;
  /** The stack the entry is in. */
  parent: StackNav | undefined;
  /** The navigator the entry's page holds, once its `<Stack />` or `<Tabs />` rendered. */
  child: Nav | undefined;
  /** A snapshot of the child navigator, applied when it appears (a reload, a forward into a layout). */
  seed: NavSnap | undefined;

  constructor(init: {
    key?: string;
    levels: TreeLevel[];
    url: string;
    query?: Record<string, unknown>;
    status?: EntryStatus;
    modal?: boolean;
    error?: boolean;
    provisional?: boolean;
  }) {
    this.key = init.key ?? newKey();
    this.levels = init.levels;
    this.url = init.url;
    this.query = init.query ?? {};
    this.status = init.status ?? 'ready';
    this.modal = init.modal ?? false;
    this.error = init.error ?? false;
    this.provisional = init.provisional ?? false;
  }

  /** An error or loading page: not one to come back to. */
  get transient(): boolean {
    return this.error || this.provisional;
  }

  get ready(): boolean {
    return this.status === 'ready';
  }

  /** The route the entry's page shows: the last of its span. */
  get route(): string {
    return this.levels.at(-1)!.name;
  }

  get model(): unknown {
    return this.levels.at(-1)!.model;
  }

  get params(): Record<string, string | undefined> {
    return Object.assign({}, ...this.levels.map((level) => level.params)) as Record<string, string | undefined>;
  }
}

export class StackNav {
  readonly kind = 'stack';
  @tracked entries: TreeEntry[] = [];

  constructor(
    /** The entry whose page holds this stack; none for the root, or a tab's branch (see `tabs`). */
    public owner?: TreeEntry,
    /** For a tab's stack: the tabs and the tab's route. */
    public tab?: { tabs: TabsNav; route: string },
  ) {}

  get top(): TreeEntry | undefined {
    return this.entries.at(-1);
  }
}

/**
 * What a back at the root of a tab other than the first does: `firstTab` goes to the first tab (React Navigation's
 * `backBehavior: 'firstRoute'`), `none` leaves the tabs' page.
 */
export type TabsBackBehavior = 'firstTab' | 'none';

export class TabsNav {
  readonly kind = 'tabs';
  @tracked active: string;
  readonly branches = new Map<string, StackNav>();
  backBehavior: TabsBackBehavior = 'firstTab';

  /** The tabs' routes, in order. */
  tabs: readonly string[];

  constructor(
    public owner: TreeEntry,
    tabs: readonly string[],
  ) {
    if (tabs.length === 0) throw new Error('[ember-nativescript] <Tabs> needs at least one tab.');
    this.tabs = tabs;
    this.active = tabs[0]!;
    for (const route of tabs) this.branches.set(route, new StackNav(undefined, { tabs: this, route }));
  }

  /**
   * Changes the tabs, as `@tabs` changed: a new tab gets an empty stack, the others keep theirs. Returns the stacks of
   * the tabs that went, for their pages to be released. `active` is left as it was, for the caller to move.
   */
  retab(routes: readonly string[]): StackNav[] {
    if (routes.length === 0) throw new Error('[ember-nativescript] <Tabs> needs at least one tab.');
    const removed: StackNav[] = [];
    for (const [route, branch] of this.branches) {
      if (routes.includes(route)) continue;
      this.branches.delete(route);
      removed.push(branch);
    }
    for (const route of routes) {
      if (!this.branches.has(route)) this.branches.set(route, new StackNav(undefined, { tabs: this, route }));
    }
    this.tabs = [...routes];
    return removed;
  }

  branch(route: string): StackNav {
    const branch = this.branches.get(route);
    if (!branch) {
      throw new Error(
        `[ember-nativescript] '${route}' isn't one of the tabs (${this.tabs.join(', ')}): each child route of a ` +
          `<Tabs> layout needs a tab.`,
      );
    }
    return branch;
  }
}

export type Nav = StackNav | TabsNav;

/** Which entry a span of routes is: the same routes with the same params. */
export function identity(levels: ReadonlyArray<{ name: string; params: Record<string, unknown> }>): string {
  return levels.map((level) => `${level.name}(${stableJSON(level.params)})`).join('/');
}

function stableJSON(value: Record<string, unknown>): string {
  return JSON.stringify(
    Object.keys(value)
      .sort()
      .filter((key) => value[key] !== undefined)
      .map((key) => [key, String(value[key])]),
  );
}

/** What a stack does to show a span of routes. */
export type StackPlan = { kind: 'keep' } | { kind: 'popTo'; index: number } | { kind: 'replace' } | { kind: 'push' };

/**
 * The top entry is the span: keep it. An entry below is: pop back to it (as React Navigation's `navigate` does).
 * Otherwise a new entry, over the top or, for a replace, in its place.
 */
export function planStack(
  stack: StackNav,
  levels: ReadonlyArray<{ name: string; params: Record<string, unknown> }>,
  method: 'push' | 'replace' = 'push',
): StackPlan {
  const id = identity(levels);
  const entries = stack.entries;
  for (let index = entries.length - 1; index >= 0; index--) {
    if (identity(entries[index]!.levels) !== id) continue;
    return index === entries.length - 1 ? { kind: 'keep' } : { kind: 'popTo', index };
  }
  return method === 'replace' && entries.length > 0 ? { kind: 'replace' } : { kind: 'push' };
}

export function push(stack: StackNav, entry: TreeEntry): void {
  entry.parent = stack;
  stack.entries = [...stack.entries, entry];
}

/** Takes the entries above `index` off, and returns them, the top one first. */
export function popTo(stack: StackNav, index: number): TreeEntry[] {
  const removed = stack.entries.slice(index + 1).reverse();
  stack.entries = stack.entries.slice(0, index + 1);
  for (const entry of removed) entry.parent = undefined;
  return removed;
}

/** Puts `entry` in place of the top one, and returns the one it replaced. */
export function replaceTop(stack: StackNav, entry: TreeEntry): TreeEntry | undefined {
  const old = stack.entries.at(-1);
  entry.parent = stack;
  stack.entries = [...stack.entries.slice(0, -1), entry];
  if (old) old.parent = undefined;
  return old;
}

/** The focused stack's entries, from the root's down: each navigator's top, and each tabs' active branch. */
export function focusedPath(root: StackNav): TreeEntry[] {
  const path: TreeEntry[] = [];
  let stack: StackNav | undefined = root;
  while (stack) {
    const top = stack.top;
    if (!top) break;
    path.push(top);
    stack = activeStack(top.child);
  }
  return path;
}

export const focusedLeaf = (root: StackNav): TreeEntry | undefined => focusedPath(root).at(-1);

/**
 * The key of the page an entry shows when it's on top: its own, or, for a layout, its navigator's focused page (from
 * the snapshot it waits with, for a layout not rendered yet).
 */
export function focusedKeyOf(entry: TreeEntry): string {
  if (entry.child) {
    const stack = activeStack(entry.child);
    const top = stack?.top;
    return top ? focusedKeyOf(top) : entry.key;
  }
  let snap: NavSnap | undefined = entry.seed;
  let key = entry.key;
  while (snap) {
    const stack: StackSnap | undefined = snap.kind === 'stack' ? snap : snap.branches[snap.active];
    const top = stack?.entries.at(-1);
    if (!top) break;
    key = top.key;
    snap = top.child;
  }
  return key;
}

/** The page `entry` shows when it's focused: itself, or the focused page of its navigator. */
export function focusedLeafOf(entry: TreeEntry): TreeEntry {
  const top = activeStack(entry.child)?.top;
  return top ? focusedLeafOf(top) : entry;
}

/** The stack a navigator shows: itself, or a tabs' active branch. */
export function activeStack(nav: Nav | undefined): StackNav | undefined {
  if (!nav) return undefined;
  return nav.kind === 'stack' ? nav : nav.branches.get(nav.active);
}

/**
 * The stack a back pops: the innermost focused one with more than one entry. Back empties the innermost stack
 * first; at its root, it pops the entry around it, with all inside. It doesn't look at tabs: see `backAction`.
 */
export function backTarget(root: StackNav): StackNav | undefined {
  const action = backActionIn(focusedStacks(root), false);
  return action?.kind === 'pop' ? action.stack : undefined;
}

/** What a back does: pop a stack, or, at the root of a tab other than the first, go to the first tab. */
export type BackAction = { kind: 'pop'; stack: StackNav } | { kind: 'tab'; tabs: TabsNav; route: string };

/**
 * What the back of the focused page does: the innermost focused stack with more than one entry pops; a tab's stack at
 * its root goes to the first tab (unless its tabs say `none`); at a stack's root, the stack around its page decides.
 */
export function backAction(root: StackNav): BackAction | undefined {
  return backActionIn(focusedStacks(root), true);
}

/** The same, from an entry anywhere in the tree (a page's own `@nav.back()`): its stack, then the ones around it. */
export function backActionFrom(entry: TreeEntry): BackAction | undefined {
  const stacks: StackNav[] = [];
  for (let stack = entry.parent; stack; stack = (stack.owner ?? stack.tab?.tabs.owner)?.parent) stacks.unshift(stack);
  return backActionIn(stacks, true);
}

/** The focused stacks, the root's first. */
function focusedStacks(root: StackNav): StackNav[] {
  const stacks: StackNav[] = [];
  for (let stack: StackNav | undefined = root; stack; stack = activeStack(stack.top?.child)) stacks.push(stack);
  return stacks;
}

// The stacks from the outermost in: the innermost decides first.
function backActionIn(stacks: readonly StackNav[], tabs: boolean): BackAction | undefined {
  for (const stack of [...stacks].reverse()) {
    if (stack.entries.length > 1) return { kind: 'pop', stack };
    const nav = stack.tab?.tabs;
    if (tabs && nav && nav.backBehavior === 'firstTab' && nav.active !== nav.tabs[0]) {
      return { kind: 'tab', tabs: nav, route: nav.tabs[0]! };
    }
  }
  return undefined;
}

/** Each entry under `nav`, deepest first, for releasing them. */
export function* entriesIn(nav: Nav | undefined): Generator<TreeEntry> {
  if (!nav) return;
  const stacks = nav.kind === 'stack' ? [nav] : [...nav.branches.values()];
  for (const stack of stacks) {
    for (const entry of [...stack.entries].reverse()) {
      yield* entriesIn(entry.child);
      yield entry;
    }
  }
}

export function snapshotEntry(entry: TreeEntry): EntrySnap {
  const snap: EntrySnap = {
    key: entry.key,
    levels: entry.levels.map((level) => ({ name: level.name, params: { ...level.params } })),
    url: entry.url,
  };
  if (Object.keys(entry.query).length) snap.query = { ...entry.query };
  if (entry.modal) snap.modal = true;
  const child = entry.child ? snapshot(entry.child) : entry.seed;
  if (child) snap.child = child;
  return snap;
}

export function snapshot(nav: StackNav): StackSnap;
export function snapshot(nav: Nav): NavSnap;
export function snapshot(nav: Nav): NavSnap {
  if (nav.kind === 'stack') {
    return { kind: 'stack', entries: nav.entries.filter((entry) => !entry.transient).map(snapshotEntry) };
  }
  const branches: Record<string, StackSnap> = {};
  for (const [route, branch] of nav.branches) {
    if (branch.entries.length) branches[route] = snapshot(branch);
  }
  return { kind: 'tabs', active: nav.active, branches };
}

/** An entry from a snapshot, as a placeholder: no model until the router reveals it. */
export function entryFromSnap(snap: EntrySnap): TreeEntry {
  const entry = new TreeEntry({
    key: snap.key,
    levels: snap.levels.map((level) => ({ name: level.name, params: { ...level.params } })),
    url: snap.url,
    query: snap.query ? { ...snap.query } : {},
    status: 'placeholder',
    modal: snap.modal ?? false,
  });
  entry.seed = snap.child;
  return entry;
}

/** How a stack gets to a snapshot of it: keep its first `keep` entries (same keys), then add `add`. */
export function diffStack(stack: StackNav, snap: StackSnap): { keep: number; add: EntrySnap[] } {
  let keep = 0;
  while (
    keep < stack.entries.length &&
    keep < snap.entries.length &&
    stack.entries[keep]!.key === snap.entries[keep]!.key
  ) {
    keep++;
  }
  return { keep, add: snap.entries.slice(keep) };
}

/** Every entry key present anywhere in `snap`. */
export function keysInSnap(snap: NavSnap): Set<string> {
  const keys = new Set<string>();
  const collect = (nav: NavSnap): void => {
    if (nav.kind === 'stack') {
      for (const entry of nav.entries) {
        keys.add(entry.key);
        if (entry.child) collect(entry.child);
      }
    } else {
      for (const branch of Object.values(nav.branches)) collect(branch);
    }
  };
  collect(snap);
  return keys;
}

/** Checks a value read from `history.state` is a snapshot this code wrote. */
export function isNavSnap(value: unknown): value is NavSnap {
  if (!value || typeof value !== 'object') return false;
  const nav = value as { kind?: unknown; entries?: unknown; active?: unknown; branches?: unknown };
  if (nav.kind === 'stack') return Array.isArray(nav.entries) && nav.entries.every(isEntrySnap);
  if (nav.kind === 'tabs') {
    return (
      typeof nav.active === 'string' &&
      !!nav.branches &&
      typeof nav.branches === 'object' &&
      Object.values(nav.branches as Record<string, unknown>).every(
        (branch) => isNavSnap(branch) && branch.kind === 'stack',
      )
    );
  }
  return false;
}

function isEntrySnap(value: unknown): value is EntrySnap {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<EntrySnap>;
  return (
    typeof entry.key === 'string' &&
    typeof entry.url === 'string' &&
    Array.isArray(entry.levels) &&
    entry.levels.length > 0 &&
    (entry.child === undefined || isNavSnap(entry.child))
  );
}

/**
 * The URLs a link from outside opens with under it, before itself: each shorter path of it, as `/todos/7/edit` has
 * `/todos` and `/todos/7`. The caller keeps the ones the router recognizes. The query stays on the link's own URL.
 */
export function prefixUrls(url: string): string[] {
  const [path = '/', query] = url.split(/\?(.*)/s, 2);
  const segments = path.split('/').filter(Boolean);
  const urls: string[] = [];
  for (let length = 1; length < segments.length; length++) urls.push(`/${segments.slice(0, length).join('/')}`);
  urls.push(query ? `${path}?${query}` : path || '/');
  return urls;
}
