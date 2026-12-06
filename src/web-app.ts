// Starts an Ember app on NativeScript's views in a browser, through the web adapter: the same screens and services as
// on the phone, with URLs from a routes table.
//
//   createWebApp({
//     main: Home,
//     services: { todos: Todos },
//     routes: { '/': Home, '/todos/:id': { screen: TodoScreen, args: ({ id }) => ({ id: Number(id) }) } },
//   });

import { createOwner, type Modules, type NativeOwner, type ServiceEntry } from './owner.ts';
import { Navigator } from './navigator.ts';
import type { NativeDocument } from './dom.ts';
import { createDocument } from './render.ts';
import { WebAdapter } from './web-adapter.ts';
import { WebFrameHost } from './web-host.ts';
import { type Routes, WebRouter } from './web-router.ts';
import { installStyles } from './web-styles.ts';

export interface WebAppOptions {
  /** The first screen. */
  main: object;
  args?: Record<string, unknown>;
  services?: Record<string, ServiceEntry>;
  modules?: Modules;
  /** URLs for screens. Without routes, the URL stays as it is and the browser's back still goes back a screen. */
  routes?: Routes;
  /** Where the app is served from, such as `/app`. */
  base?: string;
  /** The element the app fills, or a selector for it. Defaults to the body. */
  into?: HTMLElement | string;
}

export interface WebApp {
  owner: NativeOwner;
  navigator: Navigator;
  router: WebRouter;
}

export function createWebApp(options: WebAppOptions): WebApp {
  const { nativeDocument, frame } = mountWebShell(options.into);
  const owner = createOwner({ services: options.services, modules: options.modules });
  const router = new WebRouter(options.routes ?? {}, options.base);

  const navigator = new Navigator(nativeDocument, new WebFrameHost(frame, router), owner);
  owner.register('service:navigator', navigator, { instantiate: false });
  router.navigator = navigator;

  // The first screen, then the one the URL names on top of it, so back from a link goes to the first screen.
  const found = router.match(location.pathname);
  navigator.navigate(options.main, { args: options.args, name: 'main', animated: false });
  if (found && found.route.screen !== options.main) {
    navigator.navigate(found.route.screen, { args: router.argsFor(found.route, found.params), animated: false });
  }

  return { owner, navigator, router };
}

/** The app's element (light or dark, as the system is) with a frame in it, in `into`; and a document for its views. */
export function mountWebShell(into?: HTMLElement | string): { nativeDocument: NativeDocument; frame: HTMLElement } {
  installStyles();
  const container = typeof into === 'string' ? document.querySelector<HTMLElement>(into) : (into ?? document.body);
  if (!container) throw new Error(`[ember-nativescript] Nothing matches ${String(into)} to start the app in.`);

  const adapter = new WebAdapter();
  const nativeDocument = createDocument(adapter);
  const app = document.createElement('div');
  app.className = 'ns-app ns-web ns-root';
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const theme = (): void => {
    app.classList.toggle('ns-dark', dark.matches);
    app.classList.toggle('ns-light', !dark.matches);
  };
  theme();
  dark.addEventListener('change', theme);
  const frame = adapter.createView('frame')!;
  app.append(frame);
  container.append(app);
  return { nativeDocument, frame };
}
