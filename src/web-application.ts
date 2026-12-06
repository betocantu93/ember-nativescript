// Opt-in: the full Ember Application in a browser (see application.ts). Ember's router gives each screen its URL:
// the address bar follows it, the browser's back and forward move between screens, and a link opens its screen over
// the home screen.
//
//   createWebApplication({
//     modules: import.meta.glob('./{router.ts,routes,controllers,services,templates}/**', { eager: true }),
//   });

import type RouterService from '@ember/routing/router-service';

import { type RoutedApp, type StartApplicationOptions, startRoutedApp } from './application.ts';
import { mountWebShell } from './web-app.ts';
import { type ScreenUrls, WebFrameHost } from './web-host.ts';

export interface WebApplicationOptions extends StartApplicationOptions {
  /** The element the app fills, or a selector for it. Defaults to the body. */
  into?: HTMLElement | string;
  /** The document's title on each screen. */
  title?: (router: RouterService) => string | undefined;
}

// The URLs the web host keeps in the history: the router's own.
class RouterUrls implements ScreenUrls {
  router?: RouterService;

  constructor(readonly title?: (router: RouterService) => string | undefined) {}

  pathFor(): string | undefined {
    return this.router?.currentURL ?? undefined;
  }

  titleFor(): string | undefined {
    return this.router && this.title?.(this.router);
  }

  href(path: string): string {
    return path;
  }

  // The browser's forward button, or an entry from before a reload: the router goes there, and the screen follows.
  open(pathname: string): unknown {
    const transition = this.router?.transitionTo(pathname + location.search);
    return transition ? Promise.resolve(transition).catch(() => undefined) : undefined;
  }
}

export function createWebApplication(options: WebApplicationOptions = {}): Promise<RoutedApp> {
  const { nativeDocument, frame } = mountWebShell(options.into);
  const urls = new RouterUrls(options.title);
  return startRoutedApp(nativeDocument, new WebFrameHost(frame, urls), {
    ...options,
    url: options.url ?? location.pathname + location.search,
    onBoot: (router) => {
      urls.router = router;
    },
  });
}
