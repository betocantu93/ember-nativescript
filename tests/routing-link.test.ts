// Links: the `link` modifier and <Link>, on fake Frames and with a FakeHistory. A `navigate` goes back to a page the
// tree has, with its models; `push` puts a new page on the link's stack; `replace` is the router's replaceWith.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FakeHistory } from '../src/routing/history.ts';
import { startTreeApplication, type TreeTestApp } from '../src/routing/testing.ts';
import type { StackNav, TabsNav } from '../src/routing/tree.ts';
import { modules, PostLinksTemplate, store, TodoLinksTemplate } from './routing-fixtures.gts';

let app: TreeTestApp | undefined;
afterEach(() => {
  app?.destroy();
  app = undefined;
  vi.restoreAllMocks();
});

const linked = {
  ...modules,
  './templates/todos/todo/index.gts': { default: TodoLinksTemplate },
  './templates/app/feed/post.gts': { default: PostLinksTemplate },
};
const start = async (options: Parameters<typeof startTreeApplication>[0] = {}): Promise<TreeTestApp> =>
  (app = await startTreeApplication({ modules: linked, ...options }));
const urlsOf = (stack: StackNav): string[] => stack.entries.map((entry) => entry.url);

describe('links', () => {
  it('navigate: a page below in the stack is gone back to, with its model', async () => {
    await start();
    await app!.visit('/todos');
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    const todosEntry = app!.controller.root.entries[1]!;
    const fetches = store(app!).count('todos');

    await app!.tap('#to-todos');
    expect(app!.router.currentURL).toBe('/todos');
    expect(app!.urls).toEqual(['/', '/todos']);
    expect(app!.controller.root.top).toBe(todosEntry);
    expect(store(app!).count('todos')).toBe(fetches);
    expect(app!.controller.errors).toEqual([]);
  });

  it('navigate: a route the tree doesn’t show is the router’s, and pushes', async () => {
    await start({ url: '/todos/1' });
    await app!.tap('#to-next');
    expect(app!.router.currentURL).toBe('/todos/2');
    expect(app!.urls).toEqual(['/', '/todos', '/todos/1', '/todos/2']);
    expect(app!.find('#title').text).toBe('todo 2');
  });

  it('navigate to the page itself does nothing; a query param change is a transition', async () => {
    await start({ url: '/todos/1' });
    const top = app!.controller.root.top;
    await app!.tap('#tab-a');
    expect(app!.router.currentURL).toBe('/todos/1?tab=a');
    expect(app!.controller.root.top).toBe(top);
    expect(app!.urls).toEqual(['/', '/todos', '/todos/1?tab=a']);
  });

  it('push: a new page even when one below shows the route', async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    const below = app!.controller.root.entries[1]!;

    await app!.tap('#push-1');
    expect(app!.router.currentURL).toBe('/todos/1');
    expect(app!.urls).toEqual(['/', '/todos/1', '/todos/2', '/todos/1']);
    expect(app!.controller.root.top).not.toBe(below);
    expect(app!.find('#title').text).toBe('todo 1');

    // Back from the copy shows todo 2, then the first todo 1.
    await app!.back();
    expect(app!.router.currentURL).toBe('/todos/2');
    await app!.back();
    expect(app!.controller.root.top).toBe(below);
    expect(app!.controller.errors).toEqual([]);
  });

  it('push of the page itself: a second page for the same URL, the router stays', async () => {
    await start({ url: '/todos/1' });
    const first = app!.controller.root.top!;
    await app!.tap('#push-same');
    expect(app!.urls).toEqual(['/', '/todos', '/todos/1', '/todos/1']);
    expect(app!.controller.root.top).not.toBe(first);
    expect(app!.find('#title').text).toBe('todo 1');
    await app!.back();
    expect(app!.controller.root.top).toBe(first);
    expect(app!.router.currentURL).toBe('/todos/1');
  });

  it('replace: the router’s replaceWith', async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.tap('#replace-3');
    expect(app!.urls).toEqual(['/', '/todos/3']);
    expect(app!.find('#title').text).toBe('todo 3');
  });

  it('<Link> yields whether the router is on its route, and has the active class then', async () => {
    await start({ url: '/todos/1' });
    expect(app!.find('#self-active').text).toBe('active');
    expect(app!.find('#self').props.get('class')).toContain('active');
    await app!.tap('#self');
    expect(app!.urls).toEqual(['/', '/todos', '/todos/1']);
  });

  it('navigate into another tab whose page it is selects that tab, with its stack', async () => {
    await start({ url: '/app/team/9' });
    await app!.selectTab('app.feed');
    await app!.visit('/app/feed/posts/3');
    const tabs = app!.controller.root.top!.child as TabsNav;
    const member = (tabs.branch('app.team').top!.child as StackNav).top!;
    const members = store(app!).count('member');

    await app!.tap('#to-member');
    expect(tabs.active).toBe('app.team');
    expect(app!.router.currentURL).toBe('/app/team/9');
    expect((tabs.branch('app.team').top!.child as StackNav).top).toBe(member);
    expect(store(app!).count('member')).toBe(members);
  });

  it('@nav.push pushes on the page’s own stack', async () => {
    await start({ url: '/app/feed/posts/3' });
    const tabs = app!.controller.root.top!.child as TabsNav;
    await app!.tap('#push-post');
    expect(app!.router.currentURL).toBe('/app/feed/posts/5');
    expect(urlsOf(tabs.branch('app.feed'))).toEqual(['/app/feed', '/app/feed/posts/3', '/app/feed/posts/5']);
  });
});

describe('links on the web', () => {
  it('navigate back goes back in the browser’s history over the pages it takes off', async () => {
    const history = new FakeHistory('/');
    await start({ history });
    await app!.visit('/todos');
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    expect(history.index).toBe(3);

    await app!.tap('#to-todos');
    expect(app!.router.currentURL).toBe('/todos');
    expect(history.index).toBe(1);
    expect(history.url).toBe('/todos');
  });

  it('navigate home goes back over every entry of the pages it takes off', async () => {
    const history = new FakeHistory('/');
    await start({ history });
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    // Todo 2's entry, then home's: going home skips todo 1, which the pop takes off too.
    await app!.tap('#to-home');
    expect(app!.router.currentURL).toBe('/');
    expect(app!.urls).toEqual(['/']);
    expect(history.index).toBe(0);
  });

  it('a push writes a history entry of its own, also for the same URL', async () => {
    const history = new FakeHistory('/todos/1');
    await start({ history });
    await app!.tap('#push-same');
    expect(history.urls.slice(-2)).toEqual(['/todos/1', '/todos/1']);
    await app!.browserBack();
    expect(app!.urls).toEqual(['/', '/todos', '/todos/1']);
  });

  it('hrefFor is the URL the address bar shows', async () => {
    const history = new FakeHistory('/');
    await start({ history });
    expect(app!.controller.hrefFor({ route: 'todos.todo', models: ['4'], query: { tab: 'b' } })).toBe('/todos/4?tab=b');
  });
});
