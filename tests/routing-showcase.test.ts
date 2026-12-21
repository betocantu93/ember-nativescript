// The routing showcase (examples/routing-showcase, the routing guide's app) in Node: its router, layouts and cases on
// the fake views, with a FakeHistory as the browser's. scripts/routing-showcase-check.mjs runs the same cases in
// Chromium.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { modules } from '../examples/routing-showcase/src/app/modules.ts';
import type Auth from '../examples/routing-showcase/src/app/services/auth.ts';
import type Store from '../examples/routing-showcase/src/app/services/store.ts';
import { FakeHistory } from '../src/routing/history.ts';
import { startTreeApplication, type TreeTestApp } from '../src/routing/testing.ts';
import type { StackNav, TabsNav, TreeEntry } from '../src/routing/tree.ts';

// The package's main entry loads @nativescript/core; the wizard only needs its bind modifier.
vi.mock('ember-nativescript', async () => ({ bind: (await import('../src/bind.ts')).bind }));

let app: TreeTestApp | undefined;
afterEach(() => {
  app?.destroy();
  app = undefined;
});

const start = async (url: string, history = new FakeHistory(url)) =>
  (app = await startTreeApplication({ modules, history }));
const store = (): Store => app!.owner.lookup('service:store') as Store;
const auth = (): Auth => app!.owner.lookup('service:auth') as Auth;
const title = (): string | undefined => app!.page.find((view) => view.tag === 'actionBar')?.props.get('title');
const urls = (stack: StackNav): string[] => stack.entries.map((entry) => entry.url);
const tabsOf = (entry: TreeEntry): TabsNav => entry.child as TabsNav;
/** The in-app back: the page's back button, or Android's. */
const back = async (): Promise<void> => {
  app!.controller.back();
  // A back through history: the popstate comes in a microtask.
  await Promise.resolve();
  await app!.settled();
};

describe('the routing showcase', () => {
  it('opens a deep link in its nested stack, over its shorter URLs', async () => {
    await start('/projects/3/board/cards/9');
    expect(app!.router.currentRouteName).toBe('main.projects.project.board.card');
    expect(title()).toBe('Outline');
    expect(app!.path).toEqual(['main', 'main.projects.project', 'main.projects.project.board.card']);
    const projects = tabsOf(app!.controller.root.top!).branches.get('main.projects')!;
    expect(urls(projects)).toEqual(['/projects', '/projects/3/board/cards/9']);
    expect(app!.urls).toEqual(['/projects/3/board', '/projects/3/board/cards/9']);
  });

  it('goes back through each level without loading a page again, lists included', async () => {
    await start('/projects/3/board/cards/9');
    const fetches = store().fetches;
    await back();
    expect([app!.router.currentURL, title()]).toEqual(['/projects/3/board', '🎤 EmberConf talk']);
    await back();
    expect([app!.router.currentURL, title()]).toEqual(['/projects', 'Projects']);
    // The board and the projects list have no dynamic segment: the tree hands the router their kept models.
    expect(store().fetches).toBe(fetches);
  });

  it('keeps each tab’s stack, and doesn’t load a tab’s page again', async () => {
    await start('/projects/3/board/cards/9');
    const fetches = store().fetches;
    await app!.selectTab('main.inbox');
    expect(app!.router.currentURL).toBe('/inbox');
    await app!.selectTab('main.projects');
    expect(app!.router.currentURL).toBe('/projects/3/board/cards/9');
    expect(store().fetches).toBe(fetches);
  });

  it('keeps two instances of the project layout, each with its tabs, stacks and query params', async () => {
    await start('/projects/3/board');
    await app!.replaceWith({ queryParams: { column: 'Doing' } });
    await app!.visit('main.projects.project.board', '4');
    await app!.selectTab('main.projects.project.files');
    await app!.visit('main.projects.project.files.file', '4', '4-1');
    const projects = tabsOf(app!.controller.root.top!).branches.get('main.projects')!;
    const [, three, four] = projects.entries;
    expect([three!.params, four!.params]).toEqual([{ project_id: '3' }, { project_id: '4' }]);
    expect(tabsOf(three!).active).toBe('main.projects.project.board');
    expect(tabsOf(four!).active).toBe('main.projects.project.files');
    const fetches = store().fetches;

    await back();
    await back();
    // The second back is at the root of project 4's Files tab: it goes to project 4's first tab, Board.
    expect(app!.router.currentURL).toBe('/projects/4/board');
    expect(tabsOf(four!).active).toBe('main.projects.project.board');
    await back();
    // The third leaves project 4 (the entry before in history is its Board tab, so the tree pops it itself).
    expect(app!.router.currentURL).toBe('/projects/3/board?column=Doing');
    expect(app!.entry.query).toEqual({ column: 'Doing' });
    expect(store().fetches).toBe(fetches);
  });

  it('opens the same route twice, each with its own model and ?tab', async () => {
    await start('/people/1');
    await app!.visit('people.person', '2');
    await app!.replaceWith({ queryParams: { tab: 'activity' } });
    expect(urls(app!.controller.root).slice(-2)).toEqual(['/people/1', '/people/2?tab=activity']);
    const fetches = store().fetches;
    await back();
    expect([app!.router.currentURL, title()]).toEqual(['/people/1', 'Ana Garza']);
    expect(store().fetches).toBe(fetches);
    await app!.browserForward();
    expect([app!.router.currentURL, title()]).toEqual(['/people/2?tab=activity', 'Diego Treviño']);
  });

  it('presents the wizard as a modal with its own stack; replaceWith puts the new card in its place', async () => {
    const history = new FakeHistory('/projects/3/board');
    await start('/projects/3/board', history);
    const board = history.urls.slice(0, history.index + 1);
    await app!.visit('new-card', '3');
    expect(app!.controller.root.top!.modal).toBe(true);
    await app!.visit('new-card.details');
    expect(app!.urls).toEqual(['/projects/3/new', '/projects/3/new/details']);
    const card = await store().createCard('3', 'Q&A slide', 'Doing');
    await app!.replaceWith('main.projects.project.board.card', '3', card.id);

    expect(urls(app!.controller.root)).toEqual([`/projects/3/board/cards/${card.id}`]);
    expect(app!.urls).toEqual(['/projects/3/board', `/projects/3/board/cards/${card.id}`]);
    expect(app!.frame.modals).toHaveLength(0);
    // The wizard's history entries went with it: the card's entry is right after the board's.
    expect(history.urls).toEqual([...board, `/projects/3/board/cards/${card.id}`]);
    await back();
    expect([app!.router.currentURL, title()]).toEqual(['/projects/3/board', '🎤 EmberConf talk']);
    expect(app!.controller.root.entries).toHaveLength(1);
    // The in-app back went back in history: no entry pushed.
    expect(history.index).toBe(board.length - 1);
    expect(history.urls).toHaveLength(board.length + 1);
  });

  it('the browser’s back after the wizard created a card shows the board, not the wizard; forward, the card', async () => {
    const history = new FakeHistory('/projects/3/board');
    await start('/projects/3/board', history);
    const board = history.urls.slice(0, history.index + 1);
    await app!.visit('new-card', '3');
    await app!.visit('new-card.details');
    const card = await store().createCard('3', 'Q&A slide', 'Doing');
    await app!.replaceWith('main.projects.project.board.card', '3', card.id);
    expect(history.urls).toEqual([...board, `/projects/3/board/cards/${card.id}`]);

    await app!.browserBack();
    expect([app!.router.currentURL, title()]).toEqual(['/projects/3/board', '🎤 EmberConf talk']);
    expect(app!.frame.modals).toHaveLength(0);
    await app!.browserForward();
    expect(app!.router.currentURL).toBe(`/projects/3/board/cards/${card.id}`);
    expect(app!.frame.modals).toHaveLength(0);
    expect(app!.controller.errors).toEqual([]);
  });

  it('cancels the wizard from step 2’s back and step 1’s Cancel: history goes back, the wizard isn’t there', async () => {
    const history = new FakeHistory('/projects/3/board');
    await start('/projects/3/board', history);
    const board = history.index;
    await app!.visit('new-card', '3');
    await app!.visit('new-card.details');
    await back();
    expect(app!.router.currentURL).toBe('/projects/3/new');
    await back();
    expect([app!.router.currentURL, title()]).toEqual(['/projects/3/board', '🎤 EmberConf talk']);
    expect(app!.frame.modals).toHaveLength(0);
    // Each back went back in history, so the browser's back has nothing of the wizard's before the board.
    expect(history.index).toBe(board);
  });

  it('closes the whole wizard from step 2 (a back on the stack around it): history goes back two entries', async () => {
    const history = new FakeHistory('/projects/3/board');
    await start('/projects/3/board', history);
    const board = history.index;
    await app!.visit('new-card', '3');
    await app!.visit('new-card.details');
    const wizard = app!.controller.root.top!;
    app!.controller.backFrom(wizard);
    await Promise.resolve();
    await app!.settled();
    expect([app!.router.currentURL, title()]).toEqual(['/projects/3/board', '🎤 EmberConf talk']);
    expect(app!.frame.modals).toHaveLength(0);
    expect(history.index).toBe(board);
    await app!.browserForward();
    expect(app!.router.currentURL).toBe('/projects/3/new');
  });

  it('guards billing: the login, then the transition it stopped, in the login’s place', async () => {
    const history = new FakeHistory('/settings');
    await start('/settings', history);
    auth().logout();
    await app!.visit('main.settings.billing');
    expect(app!.router.currentURL).toBe('/login');
    expect(urls(app!.controller.root)).toEqual(['/settings', '/login']);

    auth().login('Beto');
    await app!.settled();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await app!.settled();
    expect([app!.router.currentURL, title()]).toEqual(['/settings/billing', 'Billing']);
    expect(app!.urls).toEqual(['/settings', '/settings/billing']);
    expect(history.urls.slice(-2)).toEqual(['/settings', '/settings/billing']);
    await back();
    expect([app!.router.currentURL, title()]).toEqual(['/settings', 'Settings']);
    auth().logout();
  });

  it('reloads in the deepest stack: the page, the pages under it as placeholders', async () => {
    const history = new FakeHistory('/projects/3/board');
    await start('/projects/3/board', history);
    await app!.visit('main.projects.project.board', '4');
    await app!.visit('main.projects.project.board.card', '4', '13');
    app = await app!.reload();
    expect([app.router.currentURL, title()]).toEqual(['/projects/4/board/cards/13', 'Palette']);
    expect(app.controller.focusedStack.entries.map((entry) => entry.status)).toEqual(['placeholder', 'ready']);
    await app.browserBack();
    expect([app.router.currentURL, title()]).toEqual(['/projects/4/board', '🎨 Design system']);
    await app.browserBack();
    expect(app.router.currentURL).toBe('/projects/3/board');
    expect(app.controller.errors).toEqual([]);
  });
});
