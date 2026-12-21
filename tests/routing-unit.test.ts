// The navigation tree on its own: plain data and pure decisions, no Ember, no views.
import { describe, expect, it } from 'vitest';

import { FrameNavigationHost } from '../src/frame-host.ts';
import { FakeHistory, isTreeState } from '../src/routing/history.ts';
import {
  activeStack,
  backTarget,
  diffStack,
  entriesIn,
  entryFromSnap,
  focusedLeaf,
  focusedPath,
  identity,
  isNavSnap,
  planStack,
  popTo,
  prefixUrls,
  push,
  replaceTop,
  snapshot,
  StackNav,
  type StackSnap,
  TabsNav,
  TreeEntry,
} from '../src/routing/tree.ts';

const level = (name: string, params: Record<string, string> = {}) => ({ name, params });
const entry = (name: string, params: Record<string, string> = {}, url = `/${name}`) =>
  new TreeEntry({ levels: [level('application'), level(name, params)], url });

function stackOf(...entries: TreeEntry[]): StackNav {
  const stack = new StackNav();
  for (const each of entries) push(stack, each);
  return stack;
}

describe('identity', () => {
  it('is the routes and their params, whatever the order of the params', () => {
    expect(identity([level('a', { x: '1', y: '2' })])).toBe(identity([level('a', { y: '2', x: '1' })]));
    expect(identity([level('a', { x: '1' })])).not.toBe(identity([level('a', { x: '2' })]));
    expect(identity([level('a'), level('b')])).not.toBe(identity([level('a.b')]));
  });

  it('treats numbers and strings alike, as a URL does', () => {
    expect(identity([{ name: 'a', params: { id: 7 } }])).toBe(identity([level('a', { id: '7' })]));
  });
});

describe('planStack', () => {
  const a = entry('a');
  const b = entry('b', { id: '1' });
  const stack = stackOf(a, b);

  it('keeps the top when it is the destination', () => {
    expect(planStack(stack, b.levels)).toEqual({ kind: 'keep' });
  });

  it('pops back to an entry below', () => {
    expect(planStack(stack, a.levels)).toEqual({ kind: 'popTo', index: 0 });
  });

  it('pushes a new destination, or replaces the top on a replace', () => {
    const other = [level('application'), level('b', { id: '2' })];
    expect(planStack(stack, other)).toEqual({ kind: 'push' });
    expect(planStack(stack, other, 'replace')).toEqual({ kind: 'replace' });
    expect(planStack(new StackNav(), other, 'replace')).toEqual({ kind: 'push' });
  });

  it('pops to the nearest of two entries with the same routes', () => {
    const twice = stackOf(entry('a'), entry('b'), entry('a'), entry('c'));
    expect(planStack(twice, entry('a').levels)).toEqual({ kind: 'popTo', index: 2 });
  });
});

describe('push, popTo, replaceTop', () => {
  it('keep each entry’s parent', () => {
    const [a, b, c] = [entry('a'), entry('b'), entry('c')];
    const stack = stackOf(a, b, c);
    expect(b.parent).toBe(stack);
    expect(popTo(stack, 0)).toEqual([c, b]);
    expect(stack.entries).toEqual([a]);
    expect(b.parent).toBeUndefined();
    const d = entry('d');
    expect(replaceTop(stack, d)).toBe(a);
    expect(stack.entries).toEqual([d]);
    expect(a.parent).toBeUndefined();
    expect(popTo(stack, -1)).toEqual([d]);
    expect(stack.top).toBeUndefined();
  });
});

// root: [home, project(3) { [index, task] }, app { tabs: feed [feed, post], settings [settings] }]
function tree() {
  const root = new StackNav();
  const home = entry('index');
  const project = entry('project', { id: '3' });
  push(root, home);
  push(root, project);
  const inner = new StackNav(project);
  project.child = inner;
  push(inner, entry('project.index'));
  push(inner, entry('project.task', { task: '5' }));
  const app = entry('app');
  push(root, app);
  const tabs = new TabsNav(app, ['app.feed', 'app.settings']);
  app.child = tabs;
  push(tabs.branch('app.feed'), entry('app.feed'));
  push(tabs.branch('app.feed'), entry('app.feed.post', { id: '1' }));
  push(tabs.branch('app.settings'), entry('app.settings'));
  return { root, home, project, inner, app, tabs };
}

describe('the focused path and back', () => {
  it('follows each stack’s top and the active tab', () => {
    const { root, tabs } = tree();
    expect(focusedPath(root).map((each) => each.route)).toEqual(['app', 'app.feed.post']);
    tabs.active = 'app.settings';
    expect(focusedLeaf(root)!.route).toBe('app.settings');
    expect(activeStack(tabs)).toBe(tabs.branch('app.settings'));
  });

  it('pops the innermost focused stack first, then the one around it', () => {
    const { root, tabs, inner } = tree();
    expect(backTarget(root)).toBe(tabs.branch('app.feed'));
    tabs.active = 'app.settings';
    expect(backTarget(root)).toBe(root);
    popTo(root, 1);
    expect(backTarget(root)).toBe(inner);
    popTo(inner, 0);
    expect(backTarget(root)).toBe(root);
    popTo(root, 0);
    expect(backTarget(root)).toBeUndefined();
  });

  it('names a tab that isn’t one', () => {
    const { tabs } = tree();
    expect(() => tabs.branch('app.nope')).toThrow(/'app.nope' isn't one of the tabs \(app.feed, app.settings\)/);
    expect(() => new TabsNav(entry('x'), [])).toThrow(/at least one tab/);
  });

  it('lists every entry under a navigator, the deepest first', () => {
    const { root } = tree();
    expect([...entriesIn(root)].map((each) => each.route)).toEqual([
      'app.feed.post',
      'app.feed',
      'app.settings',
      'app',
      'project.task',
      'project.index',
      'project',
      'index',
    ]);
  });
});

describe('snapshots', () => {
  it('round-trip through structuredClone, as history.state does', () => {
    const { root, tabs } = tree();
    tabs.active = 'app.settings';
    root.entries[1]!.query = { sort: 'desc' };
    const snap = snapshot(root);
    const cloned = structuredClone(snap);
    expect(cloned).toEqual(snap);
    expect(isNavSnap(cloned)).toBe(true);
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
    expect(snap.entries.map((each) => each.url)).toEqual(['/index', '/project', '/app']);
    expect(snap.entries[1]!.query).toEqual({ sort: 'desc' });
    expect(snap.entries[1]!.child).toEqual({
      kind: 'stack',
      entries: [expect.objectContaining({ url: '/project.index' }), expect.objectContaining({ url: '/project.task' })],
    });
    expect(snap.entries[2]!.child).toMatchObject({ kind: 'tabs', active: 'app.settings' });
  });

  it('keep no models, only routes and params', () => {
    const one = new TreeEntry({ levels: [{ name: 'a', params: { id: '1' }, model: { secret: true } }], url: '/a/1' });
    const snap = snapshot(stackOf(one));
    expect(JSON.stringify(snap)).not.toContain('secret');
  });

  it('come back as placeholders with the same keys, and their navigators wait as seeds', () => {
    const { root } = tree();
    const snap = snapshot(root);
    const project = entryFromSnap(snap.entries[1]!);
    expect(project.key).toBe(root.entries[1]!.key);
    expect(project.status).toBe('placeholder');
    expect(project.ready).toBe(false);
    expect(project.seed).toEqual(snap.entries[1]!.child);
    // A placeholder from a snapshot still matches the destination it was.
    expect(identity(project.levels)).toBe(identity(root.entries[1]!.levels));
    // And a snapshot of it says the same, seed included.
    expect(snapshot(stackOf(project)).entries[0]).toEqual(snap.entries[1]);
  });

  it('reject what isn’t a snapshot', () => {
    expect(isNavSnap(null)).toBe(false);
    expect(isNavSnap({ kind: 'stack', entries: [{ key: 'k' }] })).toBe(false);
    expect(isNavSnap({ kind: 'tabs', active: 'a', branches: { a: { kind: 'tabs' } } })).toBe(false);
    expect(isTreeState({ app: 'someone-else', key: 'k', tree: { kind: 'stack', entries: [] } })).toBe(false);
    expect(isTreeState({ app: 'ember-nativescript', key: 'k', tree: { kind: 'stack', entries: [] } })).toBe(true);
  });
});

describe('diffStack (popstate)', () => {
  it('keeps the entries a snapshot shares by key, and adds the rest', () => {
    const stack = stackOf(entry('a'), entry('b'), entry('c'));
    const all = snapshot(stack);
    const back: StackSnap = { kind: 'stack', entries: all.entries.slice(0, 2) };
    expect(diffStack(stack, back)).toEqual({ keep: 2, add: [] });
    popTo(stack, 0);
    expect(diffStack(stack, all)).toEqual({ keep: 1, add: all.entries.slice(1) });
    const other = snapshot(stackOf(entry('z')));
    expect(diffStack(stack, other)).toEqual({ keep: 0, add: other.entries });
  });
});

describe('prefixUrls (a link from outside)', () => {
  it('lists each shorter path, then the link', () => {
    expect(prefixUrls('/todos/7/edit')).toEqual(['/todos', '/todos/7', '/todos/7/edit']);
    expect(prefixUrls('/todos/7/edit?tab=notes')).toEqual(['/todos', '/todos/7', '/todos/7/edit?tab=notes']);
    expect(prefixUrls('/')).toEqual(['/']);
    expect(prefixUrls('/todos/')).toEqual(['/todos/']);
  });
});

describe('FakeHistory', () => {
  it('pushes, replaces, and goes back and forward with popstate later, as a browser', async () => {
    const history = new FakeHistory('/');
    const pops: unknown[] = [];
    history.onPop((state) => pops.push(state));
    const state = (key: string) => ({
      app: 'ember-nativescript' as const,
      key,
      tree: { kind: 'stack' as const, entries: [] },
    });
    history.replace(state('a'), '/');
    history.push(state('b'), '/b');
    history.push(state('c'), '/c');
    history.back();
    expect(history.url).toBe('/b');
    expect(pops).toEqual([]);
    await Promise.resolve();
    expect(pops).toEqual([state('b')]);
    history.push(state('d'), '/d');
    expect(history.urls).toEqual(['/', '/b', '/d']);
    history.go(-5);
    history.forward();
    expect(history.url).toBe('/d');
    // A copy each time, as history.state is.
    expect(history.state).not.toBe(history.state);
  });
});

describe('FrameNavigationHost', () => {
  it('backTo disables animation on currentEntry (outgoing) without mutating the target entry', () => {
    const targetPage = {} as never;
    const targetEntry = { resolvedPage: targetPage, entry: { animated: true } };
    const currentEntry = { animated: true, backstackVisible: true };
    const goneBack: unknown[] = [];
    const frame = {
      backStack: [targetEntry],
      currentEntry,
      goBack(entry: unknown) {
        goneBack.push(entry);
      },
    };
    const host = new FrameNavigationHost(frame as never);
    host.backTo(targetPage, { animated: false });
    expect(currentEntry.animated).toBe(false);
    expect(targetEntry.entry.animated).toBe(true);
    expect(goneBack).toEqual([targetEntry]);
  });

  it('replace marks queued forward navigation entry non-backstack-visible before currentEntry', () => {
    const currentEntry = { backstackVisible: true };
    const queuedEntry = { backstackVisible: true };
    const navigated: unknown[] = [];
    const frame = {
      currentEntry,
      _navigationQueue: [{ isBackNavigation: false, entry: { entry: queuedEntry } }],
      navigate(options: unknown) {
        navigated.push(options);
      },
    };
    const host = new FrameNavigationHost(frame as never);
    host.replace({} as never, { animated: true, clearHistory: false, backstackVisible: true });
    expect(queuedEntry.backstackVisible).toBe(false);
    expect(currentEntry.backstackVisible).toBe(true);
    expect(navigated).toHaveLength(1);
  });

  it('replace falls back to currentEntry when no forward navigation is queued', () => {
    const currentEntry = { backstackVisible: true };
    const frame = {
      currentEntry,
      _navigationQueue: [],
      navigate() {},
    };
    const host = new FrameNavigationHost(frame as never);
    host.replace({} as never, { animated: false, clearHistory: false, backstackVisible: true });
    expect(currentEntry.backstackVisible).toBe(false);
  });
});
