// The routing tree on the web, with a FakeHistory: each history entry keeps the tree's snapshot in its state; back,
// forward and reload restore it; a link from outside (no state) opens on its shorter URLs.
import { afterEach, describe, expect, it } from 'vitest';

import { FakeHistory, isTreeState } from '../src/routing/history.ts';
import { startTreeApplication, type TreeTestApp } from '../src/routing/testing.ts';
import type { StackNav, TabsNav, TreeEntry } from '../src/routing/tree.ts';
import type { FakeView } from '../src/fake-adapter.ts';
import { modules, store } from './routing-fixtures.gts';

let app: TreeTestApp | undefined;
afterEach(() => {
  app?.destroy();
  app = undefined;
});

const start = async (history: FakeHistory, options: Parameters<typeof startTreeApplication>[0] = {}) =>
  (app = await startTreeApplication({ modules, history, ...options }));
const reload = async (): Promise<TreeTestApp> => (app = await app!.reload());

const urlsOf = (stack: StackNav): string[] => stack.entries.map((entry) => entry.url);
const childStack = (entry: TreeEntry): StackNav => entry.child as StackNav;
const pageOf = (entry: TreeEntry): FakeView => app!.controller.pageOf(entry)!.view as FakeView;
const has = (entry: TreeEntry, id: string): boolean =>
  pageOf(entry).find((view) => view.props.get('id') === id) !== undefined;
const keys = (stack: StackNav): string[] => stack.entries.map((entry) => entry.key);

describe('the routing tree on the web: history', () => {
  it('writes a history entry per page, with the tree in its state', async () => {
    const history = new FakeHistory('/');
    await start(history);
    expect(history.log).toEqual([{ method: 'replace', url: '/' }]);
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    expect(history.urls).toEqual(['/', '/todos/1', '/todos/2']);
    const state = history.state;
    expect(isTreeState(state)).toBe(true);
    if (!isTreeState(state) || state.tree.kind !== 'stack') throw new Error('no tree');
    expect(state.key).toBe(app!.entry.key);
    expect(state.tree.entries.map((entry) => entry.url)).toEqual(['/', '/todos/1', '/todos/2']);
    // Plain JSON: it survives the structured clone a browser makes.
    expect(structuredClone(state)).toEqual(state);
  });

  it('replaces the history entry on replaceWith', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/todos/1');
    await app!.replaceWith('/todos/2');
    expect(history.urls).toEqual(['/', '/todos/2']);
    expect(history.log.at(-1)).toEqual({ method: 'replace', url: '/todos/2' });
  });

  it('goes back and forward over several entries; back keeps the pages and their models', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    await app!.visit('/todos/3');
    const before = keys(app!.controller.root);
    expect(store(app!).count('todo')).toBe(3);

    await app!.browserBack();
    expect(app!.router.currentURL).toBe('/todos/2');
    expect(app!.urls).toEqual(['/', '/todos/1', '/todos/2']);
    expect(keys(app!.controller.root)).toEqual(before.slice(0, 3));
    await app!.browserBack();
    expect(app!.router.currentURL).toBe('/todos/1');
    expect(app!.find('#title').text).toBe('todo 1');
    // A back reveals pages that are still there: no model() runs.
    expect(store(app!).count('todo')).toBe(3);

    await app!.browserForward();
    await app!.browserForward();
    expect(app!.router.currentURL).toBe('/todos/3');
    expect(app!.urls).toEqual(['/', '/todos/1', '/todos/2', '/todos/3']);
    // Forward brings the pages back with the keys they had, loaded again by URL.
    expect(keys(app!.controller.root)).toEqual(before);
    expect(app!.find('#title').text).toBe('todo 3');
    expect(history.index).toBe(3);
    expect(history.entries).toHaveLength(4);
  });

  it("a page's @nav.back() goes back in the browser's history", async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/todos/1');
    await app!.tap('#back');
    expect(app!.router.currentURL).toBe('/');
    expect(history.index).toBe(0);
    expect(history.entries).toHaveLength(2);
  });

  it('reloads from history.state: the same pages, only the focused one rendered', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/projects/3');
    await app!.visit('/projects/3/tasks/5');
    const tree = app!.tree;

    await reload();
    expect(app!.router.currentURL).toBe('/projects/3/tasks/5');
    expect(app!.tree).toEqual(tree);
    const [home, project] = app!.controller.root.entries;
    expect(home!.status).toBe('placeholder');
    expect(has(home!, 'loading')).toBe(true);
    expect(has(home!, 'title')).toBe(false);
    expect(project!.status).toBe('ready');
    const inner = childStack(project!);
    expect(inner.entries.map((entry) => entry.status)).toEqual(['placeholder', 'ready']);
    expect(app!.find('#title').text).toBe('task 5');
    // The router resolved the focused page's routes once: one project, one task.
    expect(store(app!).fetches).toEqual({ project: 1, task: 1 });

    // Back reveals the placeholders, which fill in.
    await app!.browserBack();
    expect(app!.router.currentURL).toBe('/projects/3');
    expect(inner.entries.map((entry) => entry.status)).toEqual(['ready']);
    expect(app!.find('#title').text).toBe('Project 3');
    await app!.browserBack();
    expect(app!.router.currentURL).toBe('/');
    expect(app!.controller.root.entries).toHaveLength(1);
    expect(app!.find('#title').text).toBe('Home');
    expect(app!.controller.errors).toEqual([]);
  });

  it('reloads and goes forward again over entries written before the reload', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    await app!.browserBack();
    await reload();
    expect(app!.urls).toEqual(['/', '/todos/1']);
    await app!.browserForward();
    expect(app!.urls).toEqual(['/', '/todos/1', '/todos/2']);
    expect(app!.find('#title').text).toBe('todo 2');
  });

  it('opens a link from outside (no state) on its shorter URLs, each a history entry', async () => {
    const history = new FakeHistory('/todos/7/edit');
    await start(history);
    expect(app!.urls).toEqual(['/', '/todos', '/todos/7', '/todos/7/edit']);
    expect(history.urls).toEqual(['/', '/todos', '/todos/7', '/todos/7/edit']);
    await app!.browserBack();
    expect(app!.router.currentURL).toBe('/todos/7');
    expect(app!.urls).toEqual(['/', '/todos', '/todos/7']);
  });

  it('opens a link from outside into nested stacks', async () => {
    const history = new FakeHistory('/projects/3/tasks/5');
    await start(history);
    expect(urlsOf(app!.controller.root)).toEqual(['/', '/projects', '/projects/3/tasks/5']);
    expect(urlsOf(childStack(app!.controller.root.top!))).toEqual(['/projects/3', '/projects/3/tasks/5']);
  });

  it('goes back across layouts: project 4 goes with its stack, project 3 comes back as it was', async () => {
    const history = new FakeHistory('/projects/3/tasks/5');
    await start(history);
    const three = app!.controller.root.top!;
    await app!.visit('/projects/4/tasks/6');
    const fetches = { ...store(app!).fetches };
    await app!.browserBack();
    expect(app!.router.currentURL).toBe('/projects/3/tasks/5');
    expect(app!.controller.root.top).toBe(three);
    expect(urlsOf(childStack(three))).toEqual(['/projects/3', '/projects/3/tasks/5']);
    expect(store(app!).fetches).toEqual(fetches);
    await app!.browserForward();
    expect(app!.router.currentURL).toBe('/projects/4/tasks/6');
    expect(app!.path).toEqual(['projects.project', 'projects.project.task']);
  });

  it('keeps tabs in history: back goes to the tab before, with its stack', async () => {
    const history = new FakeHistory('/app/feed');
    await start(history);
    await app!.visit('/app/feed/posts/1');
    await app!.selectTab('app.settings');
    expect(history.url).toBe('/app/settings');
    const tabs = app!.controller.root.top!.child as TabsNav;

    await app!.browserBack();
    expect(app!.router.currentURL).toBe('/app/feed/posts/1');
    expect(tabs.active).toBe('app.feed');
    expect(app!.find('#title').text).toBe('post 1');
  });

  it('reloads with tabs: the other tabs’ stacks come back as placeholders, and fill in when selected', async () => {
    const history = new FakeHistory('/app/feed');
    await start(history);
    await app!.visit('/app/feed/posts/1');
    await app!.selectTab('app.team');
    await app!.visit('/app/team/9');
    await reload();
    const tabs = app!.controller.root.top!.child as TabsNav;
    expect(tabs.active).toBe('app.team');
    const feed = tabs.branch('app.feed');
    expect(urlsOf(feed)).toEqual(['/app/feed', '/app/feed/posts/1']);
    expect(feed.entries.map((entry) => entry.status)).toEqual(['placeholder', 'placeholder']);

    await app!.selectTab('app.feed');
    expect(app!.router.currentURL).toBe('/app/feed/posts/1');
    expect(feed.entries.map((entry) => entry.status)).toEqual(['placeholder', 'ready']);
    expect(app!.find('#title').text).toBe('post 1');
    expect(app!.controller.errors).toEqual([]);
  });

  it('closes a modal route on back', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/compose');
    expect(app!.frame.modals).toHaveLength(1);
    await app!.browserBack();
    expect(app!.frame.modals).toHaveLength(0);
    expect(app!.router.currentURL).toBe('/');
  });

  it('ignores a history state another script wrote', async () => {
    const history = new FakeHistory('/todos/1', { app: 'someone-else', depth: 3 });
    await start(history);
    expect(app!.urls).toEqual(['/', '/todos', '/todos/1']);
  });

  it('stops listening to the history when destroyed', async () => {
    const history = new FakeHistory('/');
    await start(history);
    expect(history.listenerCount).toBe(1);
    app!.destroy();
    app = undefined;
    expect(history.listenerCount).toBe(0);
  });
});
