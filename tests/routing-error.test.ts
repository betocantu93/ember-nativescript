// Error substates as pages: a transition that fails, with an error template for it, shows that template as a page over
// the one it failed from, at that page's URL. A back or the next transition takes it off.
import Route from '@ember/routing/route';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FakeHistory } from '../src/routing/history.ts';
import { startTreeApplication, type TreeTestApp } from '../src/routing/testing.ts';
import type { TabsNav } from '../src/routing/tree.ts';
import { ErrorTemplate, modules, PostRoute, store } from './routing-fixtures.gts';

let app: TreeTestApp | undefined;
afterEach(() => {
  app?.destroy();
  app = undefined;
  vi.restoreAllMocks();
});

class FlakyPostRoute extends PostRoute {
  override model(params: { post_id: string }): ReturnType<PostRoute['model']> {
    if (params.post_id === '13') throw new Error('Post 13 is gone');
    return super.model(params);
  }
}

const withErrors = {
  ...modules,
  './templates/error.gts': { default: ErrorTemplate },
  './templates/app/feed/error.gts': { default: ErrorTemplate },
  './routes/app/feed/post.ts': { default: FlakyPostRoute },
};
const start = async (options: Parameters<typeof startTreeApplication>[0] = {}): Promise<TreeTestApp> => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  return (app = await startTreeApplication({ modules: withErrors, ...options }));
};

describe('error pages', () => {
  it('shows the error template as a page over the one the transition failed from, at its URL', async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.visit('/failing');
    expect(app!.router.currentURL).toBe('/todos/1');
    expect(app!.urls).toEqual(['/', '/todos/1', '/todos/1']);
    expect(app!.controller.root.top!.error).toBe(true);
    expect(app!.find('#title').text).toBe('The server is down');
    expect(app!.controller.errors).toEqual([]);
  });

  it('a back takes it off, and the page under it keeps its model', async () => {
    await start();
    await app!.visit('/todos/1');
    const todo = app!.controller.root.top;
    const fetches = store(app!).count('todo');
    await app!.visit('/failing');
    await app!.tap('#back');
    expect(app!.controller.root.top).toBe(todo);
    expect(app!.router.currentRouteName).toBe('todos.todo.index');
    expect(app!.find('#title').text).toBe('todo 1');
    expect(store(app!).count('todo')).toBe(fetches);
  });

  it('the next transition takes its place', async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.visit('/failing');
    await app!.visit('/todos/2');
    expect(app!.urls).toEqual(['/', '/todos/1', '/todos/2']);
    await app!.back();
    expect(app!.find('#title').text).toBe('todo 1');
  });

  it('a second failure replaces the error page', async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.visit('/failing');
    await app!.visit('/failing');
    expect(app!.urls).toEqual(['/', '/todos/1', '/todos/1']);
  });

  it('a nested error template shows in the stack of its route’s outlet: the tab’s', async () => {
    await start({ url: '/app/feed/posts/3' });
    await app!.visit('/app/feed/posts/13');
    const tabs = app!.controller.root.top!.child as TabsNav;
    expect(tabs.branch('app.feed').top!.error).toBe(true);
    expect(tabs.branch('app.feed').top!.route).toBe('app.feed.error');
    expect(app!.find('#title').text).toBe('Post 13 is gone');
    expect(app!.controller.root.top!.error).toBe(false);

    // Another tab, then back to the feed: the error page went, the post is there.
    await app!.selectTab('app.settings');
    expect(tabs.branch('app.feed').entries.some((entry) => entry.error)).toBe(false);
    await app!.selectTab('app.feed');
    expect(app!.router.currentURL).toBe('/app/feed/posts/3');
    expect(app!.find('#title').text).toBe('post 3');
    expect(app!.controller.errors).toEqual([]);
  });

  it('without an error template, the page stays and nothing is pushed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    app = await startTreeApplication({ modules });
    await app.visit('/todos/1');
    await app.visit('/failing');
    expect(app.urls).toEqual(['/', '/todos/1']);
  });

  it('a route’s own error substate route works as Ember’s: its template gets the error', async () => {
    class ErrorRoute extends Route {}
    await start({ modules: { ...withErrors, './routes/error.ts': { default: ErrorRoute } } });
    await app!.visit('/failing');
    expect(app!.find('#title').text).toBe('The server is down');
  });
});

describe('error pages on the web', () => {
  it('a history entry of its own: the browser’s back closes it, and the next page takes its place', async () => {
    const history = new FakeHistory('/');
    await start({ history });
    await app!.visit('/todos/1');
    await app!.visit('/failing');
    expect(history.urls).toEqual(['/', '/todos/1', '/todos/1']);

    await app!.browserBack();
    expect(app!.urls).toEqual(['/', '/todos/1']);
    expect(app!.find('#title').text).toBe('todo 1');
    expect(history.index).toBe(1);

    await app!.visit('/failing');
    await app!.visit('/todos/2');
    expect(history.urls).toEqual(['/', '/todos/1', '/todos/2']);
    expect(app!.controller.errors).toEqual([]);
  });

  it('the in-app back is the browser’s too', async () => {
    const history = new FakeHistory('/');
    await start({ history });
    await app!.visit('/todos/1');
    await app!.visit('/failing');
    await app!.tap('#back');
    expect(history.index).toBe(1);
    expect(app!.urls).toEqual(['/', '/todos/1']);
  });
});
