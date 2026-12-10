// Boots an Ember Application on the routing tree: the router runs as in any Ember app, and the tree shows its
// destinations as pages in stacks and tabs. The platform's entry passes the document and the root Frame.

import Application from '@ember/application';
import type ApplicationInstance from '@ember/application/instance';
import type RouterService from '@ember/routing/router-service';

import type { NativeDocument } from '../dom.ts';
import type { FrameHost } from '../navigator.ts';
import { NavigationController } from './controller.ts';
import { bootOptions, registerTreeLocation, treeLocation } from './ember-api.ts';
import { type HistoryPort, isTreeState } from './history.ts';
import { prefixUrls } from './tree.ts';

export interface TreeApplicationOptions {
  /** The modules Ember's resolver looks in, from `import.meta.glob`. Optional when `Application` has its `modules`. */
  modules?: Record<string, unknown>;
  /** An Application subclass to boot, for its initializers. Defaults to Ember's Application. */
  Application?: typeof Application;
  /** The URL the app opens at. Defaults to the history's URL on the web, `/` on a phone. */
  url?: string;
  /**
   * The page under a link from outside: a link to `/todos/7/edit` opens on `home`, then `/todos`, `/todos/7` (the
   * shorter URLs the router knows) and the link's page, each in the stack it belongs to, so back walks up. Defaults
   * to `/`; `null` opens the link's page alone.
   */
  home?: string | null;
  /** The browser's history, on the web: each entry keeps the tree's snapshot. */
  history?: HistoryPort;
}

export interface TreeApp {
  app: Application;
  instance: ApplicationInstance;
  router: RouterService;
  controller: NavigationController;
  destroy(): void;
}

export async function startTreeApp(
  document: NativeDocument,
  host: FrameHost,
  options: TreeApplicationOptions = {},
): Promise<TreeApp> {
  const Base = options.Application ?? Application;
  const modules = options.modules;
  const App = modules
    ? class extends Base {
        modules = modules;
      }
    : Base;
  const app = App.create({ autoboot: false });
  registerTreeLocation(app);

  const history = options.history;
  const state = history?.state;
  const restored = history && isTreeState(state) ? state : undefined;
  const url = restored ? history!.url : (options.url ?? history?.url ?? '/');
  const home = options.home === undefined ? '/' : options.home;
  const first = !restored && home !== null && home !== url ? home : url;

  const instance = (await app.visit(first, bootOptions())) as ApplicationInstance;
  const router = instance.lookup('service:router') as RouterService;
  const controller = new NavigationController({
    instance,
    router,
    location: treeLocation(instance),
    document,
    host,
    history,
  });
  instance.register('service:navigation', controller, { instantiate: false });

  // A reload: the pages of the history entry's tree come back as placeholders, and the router fills the focused one.
  if (restored) controller.restore(restored.tree);
  controller.reconcile(router.currentRoute);
  router.on('routeWillChange', controller.onRouteWillChange);
  router.on('routeDidChange', controller.onRouteDidChange);

  if (first !== url) {
    // A link from outside: its shorter URLs the router knows, then itself, without animations.
    const recognized = (each: string): boolean => {
      try {
        return router.recognize(each) !== null;
      } catch {
        return false;
      }
    };
    const urls = prefixUrls(url).filter(
      (each, index, all) => each !== first && (index === all.length - 1 || recognized(each)),
    );
    controller.animate = false;
    try {
      for (const each of urls) {
        await Promise.resolve(router.transitionTo(each)).catch(() => undefined);
        // Each its own history entry, written before the next one starts.
        await controller.settled();
      }
    } finally {
      controller.animate = true;
    }
  }
  await controller.settled();

  return {
    app,
    instance,
    router,
    controller,
    destroy() {
      router.off('routeWillChange', controller.onRouteWillChange);
      router.off('routeDidChange', controller.onRouteDidChange);
      controller.destroy();
      instance.destroy();
      app.destroy();
    },
  };
}
