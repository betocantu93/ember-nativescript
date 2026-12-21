// Provisional loading pages: a transition whose model takes time, with a loading template for it, shows that template
// as a page at once; the transition's page takes its place when it's done, without a second slide. An abort, a back or
// an error takes it off; another transition's page takes its place.
import Route from '@ember/routing/route';
import { renderSettled } from '@ember/renderer';
import { service } from '@ember/service';
import type Transition from '@ember/routing/transition';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FakeHistory } from '../src/routing/history.ts';
import { startTreeApplication, type TreeTestApp } from '../src/routing/testing.ts';
import { ComposeRoute, ErrorTemplate, type Item, modules, type Store } from './routing-fixtures.gts';

let app: TreeTestApp | undefined;
afterEach(() => {
  app?.destroy();
  app = undefined;
  vi.restoreAllMocks();
});

/** The model the slow route waits for, settled by the test. */
let pending: { resolve: (item: Item) => void; reject: (error: Error) => void } | undefined;

class SlowTodoRoute extends Route {
  @service declare store: Store;

  model({ todo_id }: { todo_id: string }): Promise<Item> {
    return new Promise<Item>((resolve, reject) => {
      pending = { resolve: () => resolve(this.store.find('todo', todo_id)), reject };
    });
  }
}

class SlowAbortedRoute extends Route {
  async beforeModel(transition: Transition): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    transition.abort();
  }
}

const slow = {
  ...modules,
  './routes/todos/todo.ts': { default: SlowTodoRoute },
  './routes/blocked.ts': { default: SlowAbortedRoute },
};
const start = async (options: Parameters<typeof startTreeApplication>[0] = {}): Promise<TreeTestApp> =>
  (app = await startTreeApplication({ modules: slow, ...options }));

const tick = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await renderSettled();
};

describe('loading pages', () => {
  it('shows the loading template as a page at once; the page fills it in, without a second slide', async () => {
    await start();
    const visiting = app!.visit('/todos/1');
    await tick();
    const loading = app!.controller.root.top!;
    expect(loading.provisional).toBe(true);
    expect(app!.find('#loading').text).toBe('Loading…');
    expect(app!.frame.shown.at(-1)!.animated).toBe(true);
    expect(app!.router.currentURL).toBe('/');

    pending!.resolve({} as Item);
    await visiting;
    expect(app!.urls).toEqual(['/', '/todos/1']);
    expect(app!.controller.root.top!.provisional).toBe(false);
    expect(app!.controller.pageOf(loading)).toBeUndefined();
    expect(app!.find('#title').text).toBe('todo 1');
    // In the loading page's place, without an animation.
    expect(app!.frame.stack).toHaveLength(2);
    expect(app!.frame.shown.at(-1)!.animated).toBe(false);
    expect(app!.controller.errors).toEqual([]);
  });

  it('another transition’s page takes its place', async () => {
    await start();
    void app!.visit('/todos/1').catch(() => undefined);
    await tick();
    await app!.visit('/todos');
    expect(app!.urls).toEqual(['/', '/todos']);
    expect(app!.frame.stack).toHaveLength(2);
  });

  it('an aborted transition takes it off', async () => {
    await start();
    await app!.visit('/todos');
    await app!.visit('/blocked').catch(() => undefined);
    await app!.settled();
    expect(app!.urls).toEqual(['/', '/todos']);
    expect(app!.router.currentURL).toBe('/todos');
    expect(app!.find('#title').text).toBe('Todos');
    expect(app!.frame.stack).toHaveLength(2);
  });

  it('a back takes it off, and the transition stops', async () => {
    await start();
    const visiting = app!.visit('/todos/1').catch(() => undefined);
    await tick();
    expect(app!.controller.root.top!.provisional).toBe(true);
    await app!.back();
    expect(app!.urls).toEqual(['/']);
    pending!.resolve({} as Item);
    await visiting;
    await app!.settled();
    expect(app!.urls).toEqual(['/']);
    expect(app!.router.currentURL).toBe('/');
  });

  it('an error page takes its place', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await start({ modules: { ...slow, './templates/error.gts': { default: ErrorTemplate } } });
    const visiting = app!.visit('/todos/1').catch(() => undefined);
    await tick();
    pending!.reject(new Error('Todo 1 is gone'));
    await visiting;
    await app!.settled();
    expect(app!.urls).toEqual(['/', '/']);
    expect(app!.controller.root.top!.error).toBe(true);
    expect(app!.find('#title').text).toBe('Todo 1 is gone');
  });

  it('a modal fills it: the loading page leaves its frame, the modal opens over the page under it', async () => {
    let open: (() => void) | undefined;
    class SlowComposeRoute extends ComposeRoute {
      model(): Promise<void> {
        return new Promise<void>((resolve) => (open = resolve));
      }
    }
    await start({ modules: { ...slow, './routes/compose.ts': { default: SlowComposeRoute } } });
    await app!.visit('/todos');
    const visiting = app!.visit('/compose');
    await tick();
    expect(app!.controller.root.top!.provisional).toBe(true);
    expect(app!.frame.stack).toHaveLength(3);
    open!();
    await visiting;
    await app!.settled();
    expect(app!.controller.root.top!.modal).toBe(true);
    expect(app!.urls).toEqual(['/', '/todos', '/compose']);
    expect(app!.frame.stack).toHaveLength(2);
    expect(app!.frame.modals).toHaveLength(1);
    expect(app!.controller.errors).toEqual([]);
  });

  it('a replaceWith from a page to a modal route takes the page off its frame', async () => {
    await start();
    await app!.visit('/todos');
    await app!.replaceWith('/compose');
    expect(app!.urls).toEqual(['/', '/compose']);
    expect(app!.frame.stack).toHaveLength(1);
    expect(app!.frame.modals).toHaveLength(1);
  });

  it('without a loading template, the page stays until the transition is done', async () => {
    const { './templates/loading.gts': _, ...noLoading } = slow;
    app = await startTreeApplication({ modules: noLoading });
    const visiting = app.visit('/todos/1');
    await tick();
    expect(app.urls).toEqual(['/']);
    pending!.resolve({} as Item);
    await visiting;
    expect(app.urls).toEqual(['/', '/todos/1']);
  });
});

describe('loading pages on the web', () => {
  it('no history entry for the loading page; the page that fills it gets one', async () => {
    const history = new FakeHistory('/');
    await start({ history });
    const visiting = app!.visit('/todos/1');
    await tick();
    expect(history.urls).toEqual(['/']);
    pending!.resolve({} as Item);
    await visiting;
    await app!.settled();
    expect(history.urls).toEqual(['/', '/todos/1']);
    await app!.browserBack();
    expect(app!.urls).toEqual(['/']);
  });

  it('an error page in its place gets a history entry of its own', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const history = new FakeHistory('/');
    await start({ history, modules: { ...slow, './templates/error.gts': { default: ErrorTemplate } } });
    const visiting = app!.visit('/todos/1').catch(() => undefined);
    await tick();
    pending!.reject(new Error('Todo 1 is gone'));
    await visiting;
    await app!.settled();
    expect(history.urls).toEqual(['/', '/']);
    await app!.browserBack();
    expect(app!.urls).toEqual(['/']);
    expect(app!.find('#title').text).toBe('Home');
  });
});
