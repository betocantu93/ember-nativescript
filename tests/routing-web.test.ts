// The routing tree on the web, with a FakeHistory: each history entry keeps the tree's snapshot in its state; back,
// forward and reload restore it; a link from outside (no state) opens on its shorter URLs.
import type Transition from '@ember/routing/transition';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FakeHistory, isTreeState } from '../src/routing/history.ts';
import { startTreeApplication, type TreeTestApp } from '../src/routing/testing.ts';
import { focusedKeyOf, type NavSnap, type StackNav, type TabsNav, type TreeEntry } from '../src/routing/tree.ts';
import type { FakeView } from '../src/fake-adapter.ts';
import { modules, ReactiveAppTemplate, store, TodoRoute } from './routing-fixtures.gts';

let app: TreeTestApp | undefined;
afterEach(() => {
  app?.destroy();
  app = undefined;
  vi.restoreAllMocks();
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

  it("a page's @nav.back() at another tab's root goes back in history when the entry before is the first tab", async () => {
    const history = new FakeHistory('/app/feed');
    await start(history);
    await app!.selectTab('app.settings');
    const index = history.index;
    app!.controller.navFor(app!.entry).back();
    await Promise.resolve();
    await app!.settled();
    expect(app!.router.currentURL).toBe('/app/feed');
    expect(history.index).toBe(index - 1);
    expect((app!.controller.root.top!.child as TabsNav).active).toBe('app.feed');
  });

  it("a page's @nav.back() at another tab's root pushes the first tab when history has no entry of it", async () => {
    const history = new FakeHistory('/app/settings');
    await start(history, { home: null });
    const index = history.index;
    app!.controller.navFor(app!.entry).back();
    await app!.settled();
    expect(app!.router.currentURL).toBe('/app/feed');
    expect(history.index).toBe(index + 1);
    expect(history.url).toBe('/app/feed');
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

  it('queues concurrent history writes during rewind and clears #writing for later rewinds', async () => {
    class DeferredGoHistory extends FakeHistory {
      goCalls: number[] = [];
      #pending: Array<() => void> = [];
      override go(delta: number): void {
        this.goCalls.push(delta);
        this.#pending.push(() => super.go(delta));
      }
      flushGo(): void {
        for (const fn of this.#pending.splice(0)) fn();
      }
    }

    const history = new DeferredGoHistory('/');
    await start(history);
    await app!.visit('/projects/3');
    await app!.visit('/projects/3/tasks/5');

    // replaceWith closes project 3's nested stack -> triggers #rewind while DeferredGoHistory holds go().
    const replacing = app!.replaceWith('/todos/2');
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(history.goCalls).toEqual([-2]);

    // A second write arrives while #rewind is still pending.
    const visiting = app!.visit('/search');
    await new Promise((resolve) => setTimeout(resolve, 10));
    history.flushGo();
    await Promise.all([replacing, visiting]);
    await app!.settled();

    expect(history.urls).toEqual(['/', '/todos/2', '/search']);

    // #writing must have cleared: another replaceWith closing a nested stack still rewinds.
    await app!.visit('/projects/4');
    await app!.visit('/projects/4/tasks/6');
    const secondReplace = app!.replaceWith('/todos/3');
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(history.goCalls).toEqual([-2, -2]);
    history.flushGo();
    await secondReplace;
    await app!.settled();
    expect(history.urls).toEqual(['/', '/todos/2', '/search', '/todos/3']);
  });

  it('rewinds a nested layout on replaceWith without leaving its steps in history', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/projects/3');
    await app!.visit('/projects/3/tasks/5');
    await app!.replaceWith('/todos/1');

    expect(history.urls).toEqual(['/', '/todos/1']);
    await app!.browserBack();
    expect(app!.router.currentURL).toBe('/');
    await app!.browserForward();
    expect(app!.router.currentURL).toBe('/todos/1');
  });

  it('handles rapid browserBack calls without pushing history', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    const beforeCount = history.log.length;

    history.back();
    history.back();
    await Promise.resolve();
    await app!.settled();

    expect(app!.router.currentURL).toBe('/');
    expect(history.index).toBe(0);
    expect(history.urls).toEqual(['/', '/todos/1', '/todos/2']);
    expect(history.log.slice(beforeCount).every((entry) => entry.method === 'replace')).toBe(true);
  });

  it('still pushes a normal visit started while an async browserBack is in flight', async () => {
    let releaseBack: (() => void) | undefined;
    class SlowTodoRoute extends TodoRoute {
      override async model(params: { todo_id: string }) {
        if (params.todo_id === '1') {
          await new Promise<void>((resolve) => {
            releaseBack = resolve;
          });
        }
        return super.model(params);
      }
    }

    const history = new FakeHistory('/');
    await start(history, { modules: { ...modules, './routes/todos/todo.ts': { default: SlowTodoRoute } } });
    // Visit /todos/1 (needs releaseBack), then /todos/2, reload so /todos/1 is a placeholder on back.
    const first = app!.visit('/todos/1');
    await new Promise((resolve) => setTimeout(resolve, 10));
    releaseBack!();
    await first;
    await app!.visit('/todos/2');
    await reload();

    history.back();
    await Promise.resolve();
    // While /todos/1 placeholder is loading from popstate, user triggers a normal visit to /search.
    const forwardVisit = app!.visit('/search');
    await new Promise((resolve) => setTimeout(resolve, 10));
    releaseBack?.();
    await forwardVisit;
    await app!.settled();

    expect(app!.router.currentURL).toBe('/search');
    expect(history.urls.slice(-1)).toEqual(['/search']);
    expect(history.log.at(-1)?.method).toBe('push');
  });

  it('removing the active tab goes back to the first tab’s history entry', async () => {
    const history = new FakeHistory('/');
    await start(history, { modules: { ...modules, './templates/app.gts': { default: ReactiveAppTemplate } } });
    await app!.visit('/app/feed/posts/3');
    await app!.selectTab('app.settings');
    expect(history.urls).toEqual(['/', '/app/feed/posts/3', '/app/settings']);

    store(app!).hiddenTabs = ['app.settings'];
    await app!.settled();
    const tabs = app!.controller.root.top!.child as TabsNav;
    expect(tabs.active).toBe('app.feed');
    expect(app!.router.currentURL).toBe('/app/feed/posts/3');
    // The feed tab's page was the entry before: the browser goes back to it rather than piling one on.
    expect(history.index).toBe(1);
    expect(app!.controller.errors).toEqual([]);
  });

  it('preserves the previous history entry when a guard aborts browserBack', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/todos/1');
    const homeEntry = { ...history.entries[0]! };

    const refuse = (transition: Transition): void => transition.abort();
    app!.router.on('routeWillChange', refuse);
    await app!.browserBack();
    app!.router.off('routeWillChange', refuse);
    await app!.settled();

    expect(app!.router.currentURL).toBe('/todos/1');
    expect(history.entries[0]!.url).toBe(homeEntry.url);
    expect((history.entries[0]!.state as { key: string }).key).toBe((homeEntry.state as { key: string }).key);
    expect(history.url).toBe('/todos/1');
  });

  it('keeps every history entry url consistent with its snapshot during rapid transitions', async () => {
    const history = new FakeHistory('/');
    await start(history);

    const p1 = app!.visit('/todos/1');
    const p2 = app!.visit('/todos/2');
    await Promise.all([p1, p2]);
    await app!.settled();

    const focusedUrlOf = (snap: NavSnap): string | undefined => {
      let current: NavSnap | undefined = snap;
      let lastUrl: string | undefined;
      while (current) {
        const stack = current.kind === 'stack' ? current : current.branches[current.active];
        const top = stack?.entries.at(-1);
        if (!top) break;
        lastUrl = top.url;
        current = top.child;
      }
      return lastUrl;
    };

    for (const entry of history.entries) {
      if (!isTreeState(entry.state)) continue;
      expect(entry.url).toBe(focusedUrlOf(entry.state.tree));
      expect(entry.state.key).toBe(
        entry.state.tree.kind === 'stack' && entry.state.tree.entries.length
          ? focusedKeyOf({
              key: entry.state.tree.entries.at(-1)!.key,
              child: undefined,
              seed: entry.state.tree.entries.at(-1)!.child,
            } as unknown as TreeEntry)
          : entry.state.key,
      );
    }
    expect(app!.router.currentURL).toBe('/todos/2');
    expect(history.url).toBe('/todos/2');
  });

  it('does not double-visit / when deep-linking to / with query params', async () => {
    const history = new FakeHistory('/?tab=notes');
    await start(history);
    expect(history.urls).toEqual(['/?tab=notes']);
    expect(app!.urls).toEqual(['/?tab=notes']);
  });

  it('stops walking deep-link prefixes when an intermediate prefix redirects elsewhere', async () => {
    const history = new FakeHistory('/guarded/extra');
    await start(history);
    expect(app!.router.currentURL).toBe('/todos');
    expect(app!.urls).toEqual(['/', '/todos']);
  });

  it('cleans up the history listener if startTreeApplication fails during startup', async () => {
    const history = new FakeHistory('/', {
      app: 'ember-nativescript',
      key: 'bad-root',
      tree: { kind: 'tabs', active: 'a', branches: {} },
    });
    await expect(start(history)).rejects.toThrow("A history state whose root isn't a stack.");
    expect(history.listenerCount).toBe(0);
  });
});

describe('the routing tree on the web: slide direction', () => {
  const lastShown = () => app!.frame.shown.at(-1)!;

  it('a browser forward slides its page in as the push that first showed it', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    await app!.browserBack();
    const shown = app!.frame.shown.length;
    await app!.browserForward();
    expect(app!.urls).toEqual(['/', '/todos/1', '/todos/2']);
    expect(app!.frame.shown).toHaveLength(shown + 1);
    expect(lastShown().animated).toBe(true);
    expect(lastShown().transition).toBeUndefined();
  });

  it('a browser back to a page the stack no longer has brings it in from the left', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/todos/1');
    // The router back to the list pops todo 1 off and pushes a history entry; then todo 2.
    await app!.visit('/');
    await app!.visit('/todos/2');
    await app!.browserBack();
    expect(app!.urls).toEqual(['/']);
    await app!.browserBack();
    expect(app!.urls).toEqual(['/', '/todos/1']);
    expect(lastShown().animated).toBe(true);
    expect(lastShown().transition).toEqual({ name: 'slideRight' });
  });

  it('a browser back from one page to another at the same depth slides the old one out, the new one in its place', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/todos/1');
    await app!.visit('/');
    await app!.visit('/todos/2');
    await app!.replaceWith('/todos/3');
    expect(history.urls).toEqual(['/', '/todos/1', '/', '/todos/3']);
    const shown = app!.frame.shown.length;
    // Two entries back: todo 1 over the list, where todo 3 was.
    history.go(-2);
    await app!.settled();
    expect(app!.urls).toEqual(['/', '/todos/1']);
    expect(app!.find('#title').text).toBe('todo 1');
    expect(app!.frame.shown).toHaveLength(shown + 1);
    expect(lastShown().animated).toBe(true);
    expect(lastShown().transition).toEqual({ name: 'slideRight' });
    expect(app!.frame.stack).toHaveLength(2);
    expect(app!.controller.errors).toEqual([]);
  });

  it('a back of several pages at once slides the top one out', async () => {
    const history = new FakeHistory('/');
    await start(history);
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    history.go(-2);
    await app!.settled();
    expect(app!.urls).toEqual(['/']);
    expect(app!.frame.stack).toHaveLength(1);
  });
});
