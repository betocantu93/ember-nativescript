// Tests for an app on the routing tree, in Node: the router, routes and model hooks run as in the app; the pages
// render into fake views and fake Frames (one per stack and tab), and, for the web, a FakeHistory stands in for the
// browser's.
//
//   const app = await startTreeApplication({ modules, url: '/projects/3/tasks/5' });
//   expect(app.urls).toEqual(['/projects/3', '/projects/3/tasks/5']);
//   await app.back();
//   expect(app.router.currentURL).toBe('/projects/3');

import type ApplicationInstance from '@ember/application/instance';
import { renderSettled } from '@ember/renderer';
import type RouterService from '@ember/routing/router-service';

import { FakeAdapter, FakeFrame, type FakeView } from '../fake-adapter.ts';
import { createDocument } from '../render.ts';
import type { NavigationController } from './controller.ts';
import { FakeHistory } from './history.ts';
import { startTreeApp, type TreeApp, type TreeApplicationOptions } from './start.ts';
import {
  backAction,
  backTarget,
  focusedLeaf,
  focusedPath,
  snapshot,
  type StackSnap,
  type TabsNav,
  type TreeEntry,
} from './tree.ts';

export { FakeHistory } from './history.ts';

export interface TreeTestOptions extends Omit<TreeApplicationOptions, 'history'> {
  platform?: 'ios' | 'android';
  /** A FakeHistory, to test the web: each entry keeps the tree. A reload is a new app on the same one. */
  history?: FakeHistory;
}

export interface TreeTestApp {
  owner: ApplicationInstance;
  router: RouterService;
  controller: NavigationController;
  /** The root Frame. */
  frame: FakeFrame;
  history: FakeHistory | undefined;
  /** The focused page: the top of the innermost focused stack (or the modal on top). */
  readonly page: FakeView;
  readonly entry: TreeEntry;
  /** The URLs of the focused stack's pages, its root first. */
  readonly urls: string[];
  /** The route of each focused entry, from the root stack's down. */
  readonly path: string[];
  /** The tree's snapshot, as history keeps it. */
  readonly tree: StackSnap;
  find(selector: string): FakeView;
  findAll(selector: string): FakeView[];
  tap(selector: string): Promise<void>;
  /**
   * The system's back: Android's button or iOS's swipe, on the innermost stack that can go back (or the modal). At the
   * root of a tab other than the first, Android's button goes to the first tab; iOS's swipe leaves the tabs' page.
   */
  back(): Promise<void>;
  /** Taps a tab of the focused `<Tabs>`. */
  selectTab(route: string): Promise<void>;
  visit(...args: Parameters<RouterService['transitionTo']>): Promise<void>;
  replaceWith(...args: Parameters<RouterService['replaceWith']>): Promise<void>;
  /** The browser's back and forward buttons. */
  browserBack(): Promise<void>;
  browserForward(): Promise<void>;
  /** Reloads the page: this app goes, a new one starts on the same history. */
  reload(options?: TreeTestOptions): Promise<TreeTestApp>;
  settled(): Promise<void>;
  destroy(): void;
}

const matches = (selector: string) => (view: FakeView) => {
  if (selector.startsWith('#')) return view.props.get('id') === selector.slice(1);
  if (selector.startsWith('.')) return (view.props.get('class') ?? '').split(/\s+/).includes(selector.slice(1));
  return view.tag === selector;
};

export async function startTreeApplication(options: TreeTestOptions = {}): Promise<TreeTestApp> {
  const document = createDocument(new FakeAdapter(options.platform ?? 'ios'));
  const frame = new FakeFrame();
  const tree: TreeApp = await startTreeApp(document, frame, options);
  const { controller, router } = tree;
  const settled = async (): Promise<void> => {
    await controller.settled();
    await renderSettled();
  };
  await settled();

  const leaf = (): TreeEntry => {
    const entry = focusedLeaf(controller.root);
    if (!entry) throw new Error('No page is shown.');
    return entry;
  };
  const page = (): FakeView => controller.pageOf(leaf())!.view as FakeView;

  const app: TreeTestApp = {
    owner: tree.instance,
    router,
    controller,
    frame,
    history: options.history,
    get page() {
      return page();
    },
    get entry() {
      return leaf();
    },
    get urls() {
      return controller.focusedStack.entries.map((entry) => entry.url);
    },
    get path() {
      return focusedPath(controller.root).map((entry) => entry.route);
    },
    get tree() {
      return snapshot(controller.root);
    },
    find(selector) {
      const found = page().find(matches(selector));
      if (!found) throw new Error(`Nothing matches ${selector} on\n${page().toXML()}`);
      return found;
    },
    findAll: (selector) => page().findAll(matches(selector)),
    async tap(selector) {
      app.find(selector).notify('tap');
      await settled();
    },
    async back() {
      if (options.history) return app.browserBack();
      // createNativeTreeApplication hands Android's button to tabBack() before the Frame gets it.
      if ((options.platform ?? 'ios') === 'android' && backAction(controller.root)?.kind === 'tab') {
        controller.tabBack();
        await settled();
        return;
      }
      const stack = backTarget(controller.root);
      if (stack) {
        const host = controller.hostOf(stack) as FakeFrame;
        if (stack.top!.modal) host.dismissModal();
        else host.back();
      }
      await settled();
    },
    async selectTab(route) {
      const tabs = focusedPath(controller.root)
        .map((entry) => entry.child)
        .find((nav): nav is TabsNav => nav?.kind === 'tabs' && nav.tabs.includes(route));
      if (!tabs) throw new Error(`No tabs on screen have '${route}'.`);
      const element = controller.tabViewOf(tabs)!;
      const view = element.view as FakeView;
      const oldIndex = tabs.tabs.indexOf(tabs.active);
      const newIndex = tabs.tabs.indexOf(route);
      // What a tap does on NativeScript: the property changes, and its change event says so.
      view.props.set('selectedIndex', String(newIndex));
      view.values.set('selectedIndex', newIndex);
      view.notify('selectedIndexChange', { propertyName: 'selectedIndex', value: newIndex, oldValue: oldIndex });
      await settled();
    },
    async visit(...args) {
      await Promise.resolve(router.transitionTo(...args)).catch(() => undefined);
      await settled();
    },
    async replaceWith(...args) {
      await Promise.resolve(router.replaceWith(...args)).catch(() => undefined);
      await settled();
    },
    async browserBack() {
      options.history!.back();
      await Promise.resolve();
      await settled();
    },
    async browserForward() {
      options.history!.forward();
      await Promise.resolve();
      await settled();
    },
    async reload(next = {}) {
      tree.destroy();
      return startTreeApplication({ ...options, url: undefined, ...next, history: options.history });
    },
    settled,
    destroy: () => tree.destroy(),
  };
  return app;
}
