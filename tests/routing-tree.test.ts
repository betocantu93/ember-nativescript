// The routing tree on a phone (no history), through the real router: tests/routing-fixtures.gts boots as an Ember
// Application, and pages render into fake views and Frames.
import Route from '@ember/routing/route';
import { renderSettled } from '@ember/renderer';
import type Transition from '@ember/routing/transition';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FakeAdapter, FakeFrame, type FakeView } from '../src/fake-adapter.ts';
import type { FrameHost } from '../src/navigator.ts';
import { createDocument } from '../src/render.ts';
import { startTreeApp } from '../src/routing/start.ts';
import { startTreeApplication, type TreeTestApp } from '../src/routing/testing.ts';
import { focusedPath, type StackNav, type TabsNav, type TreeEntry } from '../src/routing/tree.ts';
import {
  modules,
  NoBackAppTemplate,
  OutletTemplate,
  ReactiveAppTemplate,
  store,
  TodosIndexRoute,
} from './routing-fixtures.gts';

let app: TreeTestApp | undefined;
afterEach(() => {
  app?.destroy();
  app = undefined;
  vi.restoreAllMocks();
});

const start = async (options: Parameters<typeof startTreeApplication>[0] = {}): Promise<TreeTestApp> =>
  (app = await startTreeApplication({ modules, ...options }));

const pageOf = (entry: TreeEntry): FakeView => app!.controller.pageOf(entry)!.view as FakeView;
const text = (entry: TreeEntry, selector = 'title'): string | undefined =>
  pageOf(entry).find((view) => view.props.get('id') === selector)?.text;
const urlsOf = (stack: StackNav): string[] => stack.entries.map((entry) => entry.url);
const childStack = (entry: TreeEntry): StackNav => entry.child as StackNav;

describe('the routing tree: stacks', () => {
  it('shows the first URL as the root page, without an animation', async () => {
    await start();
    expect(app!.router.currentURL).toBe('/');
    expect(app!.urls).toEqual(['/']);
    expect(app!.frame.stack).toHaveLength(1);
    expect(app!.frame.shown[0]!.animated).toBe(false);
    expect(app!.find('#title').text).toBe('Home');
    expect(app!.controller.errors).toEqual([]);
  });

  it('pushes a page per destination, each with its own model (no bleed between two pages of one route)', async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.visit('todos.todo', '2');
    expect(app!.urls).toEqual(['/', '/todos/1', '/todos/2']);
    expect(app!.frame.stack).toHaveLength(3);
    expect(app!.frame.shown.slice(1).map((shown) => shown.animated)).toEqual([true, true]);
    const [, first, second] = app!.controller.root.entries;
    expect(text(first!)).toBe('todo 1');
    expect(text(second!)).toBe('todo 2');
    expect(first!.model).toEqual({ type: 'todo', id: '1', title: 'todo 1' });
    expect(second!.model).toEqual({ type: 'todo', id: '2', title: 'todo 2' });
    // Each page keeps its own @nav.
    expect(app!.controller.navFor(first!)).not.toBe(app!.controller.navFor(second!));
  });

  it("goes back without running the revealed page's model() again", async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    expect(store(app!).count('todo')).toBe(2);

    await app!.back();
    expect(app!.router.currentURL).toBe('/todos/1');
    expect(app!.urls).toEqual(['/', '/todos/1']);
    expect(app!.find('#title').text).toBe('todo 1');
    expect(store(app!).count('todo')).toBe(2);

    await app!.back();
    expect(app!.router.currentURL).toBe('/');
    expect(app!.find('#title').text).toBe('Home');
    // At the root: nothing to go back to (Android leaves the app).
    await app!.back();
    expect(app!.urls).toEqual(['/']);
  });

  it('releases the pages that leave', async () => {
    await start();
    await app!.visit('/todos/1');
    const entry = app!.entry;
    expect(app!.controller.pageOf(entry)).toBeDefined();
    await app!.back();
    expect(app!.controller.pageOf(entry)).toBeUndefined();
    expect(entry.parent).toBeUndefined();
  });

  it("goes back with a page's own @nav.back()", async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.tap('#back');
    expect(app!.router.currentURL).toBe('/');
    expect(app!.frame.stack).toHaveLength(1);
  });

  it('pops back to a page lower in the stack when the router goes to it', async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    await app!.visit('/todos/3');
    await app!.visit('/todos/1');
    expect(app!.urls).toEqual(['/', '/todos/1']);
    expect(app!.frame.stack).toHaveLength(2);
    expect(app!.find('#title').text).toBe('todo 1');
  });

  it('replaces the top page on replaceWith', async () => {
    await start();
    await app!.visit('/todos/1');
    const replaced = app!.entry;
    await app!.replaceWith('/todos/2');
    expect(app!.urls).toEqual(['/', '/todos/2']);
    expect(app!.frame.stack).toHaveLength(2);
    expect(app!.find('#title').text).toBe('todo 2');
    expect(app!.controller.pageOf(replaced)).toBeUndefined();
    await app!.back();
    expect(app!.router.currentURL).toBe('/');
  });

  it('keeps query params per page, and a change of only the query stays on the page', async () => {
    await start();
    await app!.visit('/todos/1?tab=notes');
    await app!.visit('/todos/2?tab=files');
    expect(app!.find('#tab').text).toBe('files');
    const [, first] = app!.controller.root.entries;
    expect(first!.query).toEqual({ tab: 'notes' });

    await app!.back();
    expect(app!.router.currentURL).toBe('/todos/1?tab=notes');
    expect(app!.find('#tab').text).toBe('notes');

    await app!.visit('/search?q=bikes');
    await app!.visit('/search?q=trails');
    expect(app!.urls).toEqual(['/', '/todos/1?tab=notes', '/search?q=trails']);
    expect(app!.find('#q').text).toBe('trails');
  });

  it('follows a redirect in beforeModel, without a page for the route that redirected', async () => {
    await start();
    await app!.visit('/guarded');
    expect(app!.router.currentURL).toBe('/todos');
    expect(app!.urls).toEqual(['/', '/todos']);
    expect(app!.controller.errors).toEqual([]);
  });

  it('changes nothing for an aborted transition', async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.visit('/blocked');
    expect(app!.router.currentURL).toBe('/todos/1');
    expect(app!.urls).toEqual(['/', '/todos/1']);
    expect(app!.frame.stack).toHaveLength(2);
  });

  it('puts the page back when the router refuses a native back (a guard aborts the follow)', async () => {
    await start();
    await app!.visit('/todos/1');
    // An "unsaved changes" guard: the page is already gone on the phone, the router says no.
    const refuse = (transition: Transition): void => transition.abort();
    app!.router.on('routeWillChange', refuse);
    await app!.back();
    app!.router.off('routeWillChange', refuse);
    await app!.settled();
    expect(app!.router.currentURL).toBe('/todos/1');
    expect(app!.urls).toEqual(['/', '/todos/1']);
    expect(app!.frame.stack).toHaveLength(2);
    expect(app!.find('#title').text).not.toBe('Home');
    expect(app!.controller.errors).toEqual([]);
    // And the next back, allowed, goes.
    await app!.back();
    expect(app!.router.currentURL).toBe('/');
    expect(app!.urls).toEqual(['/']);
  });

  it('follows a guard that redirects a native back, without putting the page back', async () => {
    await start();
    await app!.visit('/todos/1');
    let once = true;
    const redirect = (transition: Transition): void => {
      if (!once || transition.to?.name !== 'index') return;
      once = false;
      app!.router.transitionTo('search');
    };
    app!.router.on('routeWillChange', redirect);
    await app!.back();
    await app!.settled();
    app!.router.off('routeWillChange', redirect);
    expect(app!.router.currentURL).toBe('/search');
    expect(app!.urls).not.toContain('/todos/1');
    expect(app!.controller.errors).toEqual([]);
  });

  it('stays on the page when a transition fails (an error substate), without a page for the failed route', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await start();
    await app!.visit('/todos/1');
    await app!.visit('/failing');
    expect(app!.router.currentURL).toBe('/todos/1');
    expect(app!.urls).toEqual(['/', '/todos/1']);
    expect(app!.controller.errors).toEqual([]);
  });

  it('opens a link from outside on the pages its shorter URLs name, without animations', async () => {
    await start({ url: '/todos/7/edit' });
    expect(app!.urls).toEqual(['/', '/todos', '/todos/7', '/todos/7/edit']);
    expect(app!.find('#title').text).toBe('Edit todo 7');
    expect(app!.frame.shown.every((shown) => !shown.animated)).toBe(true);
    await app!.back();
    expect(app!.router.currentURL).toBe('/todos/7');
    await app!.back();
    expect(app!.router.currentURL).toBe('/todos');
  });

  it('opens a link alone with home: null', async () => {
    await start({ url: '/todos/7/edit', home: null });
    expect(app!.urls).toEqual(['/todos/7/edit']);
  });

  it('shows a modal route as a modal over the stack, and a dismiss takes the router back', async () => {
    await start();
    await app!.visit('/todos/1');
    await app!.visit('/compose');
    expect(app!.frame.modals).toHaveLength(1);
    expect(app!.frame.stack).toHaveLength(2);
    expect(app!.find('#title').text).toBe('Compose');

    await app!.back(); // A swipe down.
    expect(app!.frame.modals).toHaveLength(0);
    expect(app!.router.currentURL).toBe('/todos/1');

    await app!.visit('/compose');
    await app!.visit('/');
    expect(app!.frame.modals).toHaveLength(0);
    expect(app!.urls).toEqual(['/']);
  });

  it('says which layout forgot its <Stack />', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await start();
    await app!.visit('/broken/child');
    expect(app!.controller.errors.join('\n')).toContain(
      "The route 'broken' has child routes, so templates/broken.gts must render <Stack /> or <Tabs /> where they go.",
    );
    expect(error).toHaveBeenCalled();
  });
});

describe('the routing tree: nested stacks', () => {
  it('opens a deep link three levels down: a layout with its own stack', async () => {
    await start({ url: '/projects/3/tasks/5' });
    expect(app!.path).toEqual(['projects.project', 'projects.project.task']);
    expect(urlsOf(app!.controller.root)).toEqual(['/', '/projects', '/projects/3/tasks/5']);
    const project = app!.controller.root.top!;
    expect(urlsOf(childStack(project))).toEqual(['/projects/3', '/projects/3/tasks/5']);
    expect(app!.find('#title').text).toBe('task 5');
    // The layout's page holds a navigator: its action bar hides, as headerShown: false.
    expect(pageOf(project).props.get('actionBarHidden')).toBe('true');
    expect(pageOf(app!.entry).props.get('actionBarHidden')).toBeUndefined();
    expect(app!.controller.errors).toEqual([]);
  });

  it('goes back through every level: the inner stack first, then the page that holds it', async () => {
    await start({ url: '/projects/3/tasks/5' });
    const inner = childStack(app!.controller.root.top!);
    const innerFrame = app!.controller.hostOf(inner) as FakeFrame;
    expect(innerFrame).not.toBe(app!.frame);
    expect(innerFrame.stack).toHaveLength(2);
    const fetches = { ...store(app!).fetches };

    await app!.back();
    expect(app!.router.currentURL).toBe('/projects/3');
    expect(urlsOf(inner)).toEqual(['/projects/3']);
    expect(innerFrame.stack).toHaveLength(1);
    expect(app!.find('#title').text).toBe('Project 3');

    await app!.back();
    expect(app!.router.currentURL).toBe('/projects');
    expect(urlsOf(app!.controller.root)).toEqual(['/', '/projects']);

    await app!.back();
    expect(app!.router.currentURL).toBe('/');
    expect(store(app!).fetches).toEqual(fetches);
  });

  it('keeps a nested stack for each instance of one layout (project 3, then project 4)', async () => {
    await start({ url: '/projects/3/tasks/5' });
    await app!.visit('/projects/4');
    await app!.visit('/projects/4/tasks/6');
    const [, , three, four] = app!.controller.root.entries;
    expect(three!.params).toEqual({ project_id: '3' });
    expect(four!.params).toEqual({ project_id: '4' });
    expect(urlsOf(childStack(three!))).toEqual(['/projects/3', '/projects/3/tasks/5']);
    expect(urlsOf(childStack(four!))).toEqual(['/projects/4', '/projects/4/tasks/6']);
    expect(app!.controller.hostOf(childStack(three!))).not.toBe(app!.controller.hostOf(childStack(four!)));
    const fetches = { ...store(app!).fetches };

    await app!.back();
    await app!.back();
    // Project 4's stack is gone with its page; project 3's is as it was.
    expect(app!.router.currentURL).toBe('/projects/3/tasks/5');
    expect(app!.path).toEqual(['projects.project', 'projects.project.task']);
    expect(app!.find('#title').text).toBe('task 5');
    expect(app!.controller.pageOf(four!)).toBeUndefined();
    expect(store(app!).fetches).toEqual(fetches);
  });

  it('pushes into the focused layout when the router goes to another of its children', async () => {
    await start({ url: '/projects/3' });
    await app!.visit('/projects/3/tasks/1');
    await app!.visit('/projects/3/tasks/2');
    const project = app!.controller.root.top!;
    expect(urlsOf(app!.controller.root)).toEqual(['/', '/projects', '/projects/3/tasks/2']);
    expect(urlsOf(childStack(project))).toEqual(['/projects/3', '/projects/3/tasks/1', '/projects/3/tasks/2']);
    await app!.tap('#title');
    await app!.back();
    await app!.back();
    expect(app!.router.currentURL).toBe('/projects/3');
    await app!.tap('#back');
    expect(app!.router.currentURL).toBe('/projects');
  });

  it('replaces in the innermost stack on replaceWith', async () => {
    await start({ url: '/projects/3/tasks/5' });
    await app!.replaceWith('/projects/3/tasks/6');
    const project = app!.controller.root.top!;
    expect(urlsOf(childStack(project))).toEqual(['/projects/3', '/projects/3/tasks/6']);
    expect((app!.controller.hostOf(childStack(project)) as FakeFrame).stack).toHaveLength(2);
  });
});

describe('the routing tree: tabs', () => {
  const tabsOf = (): TabsNav => app!.controller.root.top!.child as TabsNav;

  it('shows the tab of the destination, each tab a stack in a frame of its own', async () => {
    await start();
    await app!.visit('/app');
    expect(app!.router.currentURL).toBe('/app/feed');
    expect(app!.path).toEqual(['app', 'app.feed.index']);
    const tabs = tabsOf();
    expect(tabs.kind).toBe('tabs');
    expect(tabs.active).toBe('app.feed');
    expect(pageOf(app!.controller.root.top!).props.get('actionBarHidden')).toBe('true');
    expect(app!.controller.hostOf(tabs.branch('app.feed'))).not.toBe(
      app!.controller.hostOf(tabs.branch('app.settings')),
    );
  });

  it('keeps each tab’s stack when switching tabs, and a tab tap goes back to where that tab was', async () => {
    await start();
    await app!.visit('/app/feed/posts/3');
    const tabs = tabsOf();
    expect(urlsOf(tabs.branch('app.feed'))).toEqual(['/app/feed/posts/3']);
    await app!.visit('/app/feed');
    expect(urlsOf(tabs.branch('app.feed'))).toEqual(['/app/feed/posts/3', '/app/feed']);
    await app!.visit('/app/feed/posts/4');

    await app!.selectTab('app.settings');
    expect(app!.router.currentURL).toBe('/app/settings');
    expect(tabs.active).toBe('app.settings');
    expect(app!.find('#title').text).toBe('Settings');
    const posts = store(app!).count('post');

    await app!.selectTab('app.feed');
    expect(app!.router.currentURL).toBe('/app/feed/posts/4');
    expect(app!.find('#title').text).toBe('post 4');
    expect(store(app!).count('post')).toBe(posts);
    const tabView = app!.controller.tabViewOf(tabs)!;
    expect(tabView.properties.get('selectedIndex')).toBe(0);

    // Back pops the focused tab's stack.
    await app!.back();
    expect(app!.router.currentURL).toBe('/app/feed');
    expect(urlsOf(tabs.branch('app.settings'))).toEqual(['/app/settings']);
  });

  it('selects the tab when the router goes to another tab', async () => {
    await start({ url: '/app/feed' });
    await app!.visit('/app/settings');
    const tabs = tabsOf();
    expect(tabs.active).toBe('app.settings');
    expect(app!.controller.tabViewOf(tabs)!.properties.get('selectedIndex')).toBe(1);
    expect(app!.urls).toEqual(['/app/settings']);
  });

  it('nests a layout in a tab: root stack → tabs → tab stack → layout stack', async () => {
    await start({ url: '/app/team/9' });
    expect(app!.path).toEqual(['app', 'app.team', 'app.team.member']);
    const tabs = tabsOf();
    expect(tabs.active).toBe('app.team');
    const team = tabs.branch('app.team').top!;
    expect(urlsOf(childStack(team))).toEqual(['/app/team', '/app/team/9']);
    expect(app!.find('#title').text).toBe('member 9');
    expect(pageOf(team).props.get('actionBarHidden')).toBe('true');

    await app!.back();
    expect(app!.router.currentURL).toBe('/app/team');
    await app!.back();
    // The team tab is at its root, and so are the tabs: back leaves the tabs' page.
    expect(app!.router.currentURL).toBe('/');
    expect(app!.controller.root.entries).toHaveLength(1);
  });

  it("Android's back at the root of another tab goes to the first tab, with its stack, then leaves the tabs", async () => {
    await start({ url: '/app/feed', platform: 'android' });
    await app!.visit('/app/feed/posts/3');
    await app!.selectTab('app.settings');
    const tabs = tabsOf();

    await app!.back();
    expect(tabs.active).toBe('app.feed');
    expect(app!.controller.tabViewOf(tabs)!.properties.get('selectedIndex')).toBe(0);
    expect(app!.router.currentURL).toBe('/app/feed/posts/3');
    expect(app!.find('#title').text).toBe('post 3');
    expect(app!.controller.root.entries).toHaveLength(2);

    await app!.back();
    expect(app!.router.currentURL).toBe('/app/feed');
    await app!.back();
    // At the first tab's root, back leaves the tabs' page.
    expect(app!.router.currentURL).toBe('/');
    expect(app!.controller.root.entries).toHaveLength(1);
  });

  it("Android's back opens the first tab at its own route when it was never shown", async () => {
    await start({ url: '/app/settings', platform: 'android' });
    await app!.back();
    expect(tabsOf().active).toBe('app.feed');
    expect(app!.router.currentURL).toBe('/app/feed');
  });

  it("iOS's swipe at the root of another tab leaves the tabs' page (the Frame's own back)", async () => {
    await start({ url: '/app/feed' });
    await app!.selectTab('app.settings');
    await app!.back();
    expect(app!.router.currentURL).toBe('/');
  });

  it('@nav.back() at the root of another tab goes to the first tab, and canGoBack says so', async () => {
    await start({ url: '/app/settings', home: null });
    const settings = app!.controller.navFor(app!.entry);
    expect(settings.canGoBack).toBe(true);
    settings.back();
    await app!.settled();
    expect(tabsOf().active).toBe('app.feed');
    expect(app!.router.currentURL).toBe('/app/feed');
    // The first tab's root, and the tabs' page is the root stack's only page: nowhere to go back to.
    expect(app!.controller.navFor(app!.entry).canGoBack).toBe(false);
  });

  it("@backBehavior='none': a back at the root of another tab leaves the tabs' page", async () => {
    await start({
      url: '/app/feed',
      platform: 'android',
      modules: { ...modules, './templates/app.gts': { default: NoBackAppTemplate } },
    });
    await app!.selectTab('app.settings');
    await app!.back();
    expect(app!.router.currentURL).toBe('/');
  });

  it('opens a tab for the first time at its own route', async () => {
    await start({ url: '/app/feed' });
    await app!.selectTab('app.team');
    expect(app!.router.currentURL).toBe('/app/team');
    expect(app!.path).toEqual(['app', 'app.team', 'app.team.index']);
  });

  it('keeps the focused path in order across stacks and tabs', async () => {
    await start({ url: '/app/team/9' });
    expect(focusedPath(app!.controller.root).map((entry) => entry.url)).toEqual([
      '/app/team/9',
      '/app/team/9',
      '/app/team/9',
    ]);
  });

  it('keeps tabs and their stacks intact when @tabs updates a title', async () => {
    await start({
      url: '/app/feed',
      modules: { ...modules, './templates/app.gts': { default: ReactiveAppTemplate } },
    });
    await app!.visit('/app/feed/posts/3');
    const tabs = tabsOf();
    const postEntry = tabs.branch('app.feed').top!;
    const tabView = app!.controller.tabViewOf(tabs)!;

    store(app!).feedTitle = 'Feed (4)';
    await renderSettled();

    expect(tabsOf()).toBe(tabs);
    expect(tabs.branch('app.feed').top).toBe(postEntry);
    expect(app!.find('#title').text).toBe('post 3');
    const firstItem = tabView.childNodes[0] as unknown as { properties: Map<string, unknown> };
    expect(firstItem.properties.get('title')).toBe('Feed (4)');
  });

  const reactive = { ...modules, './templates/app.gts': { default: ReactiveAppTemplate } };
  const itemTitles = (tabs: TabsNav): unknown[] =>
    app!.controller
      .tabViewOf(tabs)!
      .childNodes.map((item) => (item as unknown as { properties: Map<string, unknown> }).properties.get('title'));

  it('adds a tab to @tabs after render, keeping the other tabs’ stacks', async () => {
    await start({ url: '/', modules: reactive });
    store(app!).hiddenTabs = ['app.settings'];
    await app!.visit('/app/team/9');
    await app!.visit('/app/feed/posts/3');
    const tabs = tabsOf();
    expect(tabs.tabs).toEqual(['app.feed', 'app.team']);
    const post = tabs.branch('app.feed').top!;
    const member = childStack(tabs.branch('app.team').top!).top!;

    store(app!).hiddenTabs = [];
    await app!.settled();

    expect(tabsOf()).toBe(tabs);
    expect(tabs.tabs).toEqual(['app.feed', 'app.settings', 'app.team']);
    expect(itemTitles(tabs)).toEqual(['Feed', 'Settings', 'Team']);
    expect(tabs.branch('app.feed').top).toBe(post);
    expect(childStack(tabs.branch('app.team').top!).top).toBe(member);
    expect(tabs.branch('app.settings').entries).toEqual([]);
    expect(app!.controller.tabViewOf(tabs)!.properties.get('selectedIndex')).toBe(0);

    await app!.selectTab('app.settings');
    expect(app!.router.currentURL).toBe('/app/settings');
    expect(app!.find('#title').text).toBe('Settings');
    await app!.selectTab('app.team');
    expect(app!.router.currentURL).toBe('/app/team/9');
    expect(app!.find('#title').text).toBe('member 9');
    expect(app!.controller.errors).toEqual([]);
  });

  it('removes a tab that isn’t active: its pages are released, the selected tab stays', async () => {
    await start({ url: '/app/settings', modules: reactive });
    await app!.visit('/app/team/9');
    const tabs = tabsOf();
    const settings = tabs.branch('app.settings').top!;
    expect(app!.controller.pageOf(settings)).toBeDefined();

    store(app!).hiddenTabs = ['app.settings'];
    await app!.settled();

    expect(tabs.tabs).toEqual(['app.feed', 'app.team']);
    expect(tabs.branches.has('app.settings')).toBe(false);
    expect(app!.controller.pageOf(settings)).toBeUndefined();
    expect(tabs.active).toBe('app.team');
    expect(app!.controller.tabViewOf(tabs)!.properties.get('selectedIndex')).toBe(1);
    expect(app!.router.currentURL).toBe('/app/team/9');

    await app!.selectTab('app.feed');
    expect(app!.router.currentURL).toBe('/app/feed');
    await app!.selectTab('app.team');
    expect(app!.find('#title').text).toBe('member 9');
    expect(app!.controller.errors).toEqual([]);
  });

  it('removes the active tab: the first tab takes over, and the router goes where it was', async () => {
    await start({ url: '/app/feed/posts/3', modules: reactive });
    await app!.selectTab('app.settings');
    const tabs = tabsOf();
    const settings = tabs.branch('app.settings').top!;

    store(app!).hiddenTabs = ['app.settings'];
    await app!.settled();

    expect(tabs.active).toBe('app.feed');
    expect(app!.controller.tabViewOf(tabs)!.properties.get('selectedIndex')).toBe(0);
    expect(app!.router.currentURL).toBe('/app/feed/posts/3');
    expect(app!.find('#title').text).toBe('post 3');
    expect(app!.controller.pageOf(settings)).toBeUndefined();
    expect(app!.controller.errors).toEqual([]);
  });

  it('waits to revert a tab tap stopped by an async guard before settled() resolves', async () => {
    class AsyncBlockedSettingsRoute extends Route {
      async beforeModel(transition: Transition): Promise<void> {
        await new Promise((resolve) => setTimeout(resolve, 15));
        transition.abort();
      }
    }
    await start({
      url: '/app/feed',
      modules: { ...modules, './routes/app/settings.ts': { default: AsyncBlockedSettingsRoute } },
    });
    const tabs = tabsOf();
    const tabView = app!.controller.tabViewOf(tabs)!;
    (tabView.view as FakeView).notify('selectedIndexChange', { value: 1 });
    await app!.settled();

    expect(tabs.active).toBe('app.feed');
    expect(tabView.properties.get('selectedIndex')).toBe(0);
    expect(app!.router.currentURL).toBe('/app/feed');
  });
});

describe('the routing tree: edge cases and concurrency', () => {
  it('does not leave a non-dynamic route model frozen when a back follow redirects', async () => {
    await start();
    await app!.visit('/todos');
    await app!.visit('/todos/1');
    expect(store(app!).count('todos')).toBe(1);

    let once = true;
    const redirect = (transition: Transition): void => {
      if (!once || transition.to?.name !== 'todos.index') return;
      once = false;
      app!.router.transitionTo('search');
    };
    app!.router.on('routeWillChange', redirect);
    await app!.back();
    await app!.settled();
    app!.router.off('routeWillChange', redirect);

    expect(app!.router.currentURL).toBe('/search');
    await app!.visit('/todos');
    expect(store(app!).count('todos')).toBe(2);
  });

  it('restores the page when an async guard triggers loading before aborting a native back', async () => {
    let block = false;
    class AsyncGuardTodosRoute extends TodosIndexRoute {
      async beforeModel(transition: Transition): Promise<void> {
        if (!block) return;
        await new Promise((resolve) => setTimeout(resolve, 15));
        transition.abort();
      }
    }
    await start({ modules: { ...modules, './routes/todos/index.ts': { default: AsyncGuardTodosRoute } } });
    await app!.visit('/todos');
    await app!.visit('/todos/1');
    block = true;

    await app!.back();
    expect(app!.router.currentURL).toBe('/todos/1');
    expect(app!.urls).toEqual(['/', '/todos', '/todos/1']);
    expect(app!.frame.stack).toHaveLength(3);
    expect(app!.controller.errors).toEqual([]);
  });

  it('keeps the previous entry intact if replaceWith fails to render', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await start({ modules: { ...modules, './templates/search.gts': { default: OutletTemplate } } });
    await app!.visit('/todos/1');
    const previous = app!.entry;

    await app!.replaceWith('/search');
    expect(app!.controller.errors.join('\n')).toContain('{{outlet}}');
    expect(app!.controller.root.top).toBe(previous);
    expect(app!.controller.pageOf(previous)).toBeDefined();

    await app!.back();
    expect(app!.router.currentURL).toBe('/');
    expect(app!.urls).toEqual(['/']);
  });

  it('targets a non-modal page in backTo when a modal sits in the stack', async () => {
    await start();
    await app!.visit('/compose');
    await app!.visit('/todos/1');
    await app!.visit('/todos/2');
    const homeView = app!.frame.stack[0]!;
    const spy = vi.spyOn(app!.frame, 'backTo');

    await app!.visit('/compose');
    expect(spy).toHaveBeenCalledWith(homeView, { animated: true });
    expect(app!.controller.root.entries).toHaveLength(2);
    expect(app!.controller.root.top!.modal).toBe(true);
  });

  it('defers destroying an animated popped page until navigatedFrom fires, and flushes on destroy', async () => {
    class AsyncPopFrame extends FakeFrame {
      pendingNavigatedFrom: Array<() => void> = [];
      override back(): void {
        if (this.stack.length < 2) return;
        const leaving = this.stack.pop()!;
        this.pendingNavigatedFrom.push(() => {
          leaving.notify('navigatedFrom', { isBackNavigation: true });
          this.top.notify('navigatedTo', { isBackNavigation: true });
        });
      }
      flush(): void {
        for (const fn of this.pendingNavigatedFrom.splice(0)) fn();
      }
    }

    const buttonOf = (rootElement: { childNodes: unknown[] }): { listenerCount: number } => {
      const stack: unknown[] = [...rootElement.childNodes];
      while (stack.length) {
        const node = stack.shift() as { localName?: string; childNodes?: unknown[]; listenerCount?: number };
        if (node.localName === 'button') return node as { listenerCount: number };
        if (node.childNodes) stack.push(...node.childNodes);
      }
      throw new Error('No button found');
    };

    const document = createDocument(new FakeAdapter('ios'));
    const frame = new AsyncPopFrame();
    const tree = await startTreeApp(document, frame as FrameHost<FakeView>, { modules });
    try {
      await Promise.resolve(tree.router.transitionTo('/todos/1'));
      await tree.controller.settled();
      const poppedEntry = tree.controller.root.top!;
      const poppedRoot = tree.controller.pageOf(poppedEntry)!;
      const poppedButton = buttonOf(poppedRoot.element);
      expect(poppedButton.listenerCount).toBe(1);

      tree.controller.back();
      await tree.controller.settled();
      // Detached from controller map, yet Glimmer listeners remain live while the pop animation runs.
      expect(tree.controller.pageOf(poppedEntry)).toBeUndefined();
      expect(poppedButton.listenerCount).toBe(1);

      frame.flush();
      await renderSettled();
      expect(poppedButton.listenerCount).toBe(0);

      // Mid-animation destroy() flushes pending release immediately.
      await Promise.resolve(tree.router.transitionTo('/todos/2'));
      await tree.controller.settled();
      const secondRoot = tree.controller.pageOf(tree.controller.root.top!)!;
      const secondButton = buttonOf(secondRoot.element);
      expect(secondButton.listenerCount).toBe(1);
      tree.controller.back();
      await tree.controller.settled();
      expect(secondButton.listenerCount).toBe(1);
      tree.destroy();
      await renderSettled();
      expect(secondButton.listenerCount).toBe(0);
    } finally {
      tree.destroy();
    }
  });

  it('captures errors thrown inside an attach microtask in controller.errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const adapter = new FakeAdapter('ios');
    const origFrameHost = adapter.frameHost.bind(adapter);
    adapter.frameHost = (view: FakeView): FrameHost<FakeView> | null => {
      const inner = origFrameHost(view);
      if (!inner) return null;
      return {
        show() {
          throw new Error('boom in attach microtask');
        },
        back: () => inner.back(),
        showModal: (v, opts) => inner.showModal(v, opts),
        closeModal: (v, res) => inner.closeModal(v, res),
      };
    };
    const document = createDocument(adapter);
    const frame = new FakeFrame();
    const tree = await startTreeApp(document, frame as FrameHost<FakeView>, { modules });
    try {
      await Promise.resolve(tree.router.transitionTo('/projects/3/tasks/5'));
      await tree.controller.settled();
      expect(tree.controller.errors).toContain('boom in attach microtask');
    } finally {
      tree.destroy();
    }
  });
});
