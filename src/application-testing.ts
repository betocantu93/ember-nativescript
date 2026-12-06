// Tests for an app on the full Ember Application, in Node: the router, routes and model hooks run as in the app, and
// each route's screen renders into the fake views and Frame that startApp uses.
//
//   const app = await startApplication({ modules: import.meta.glob('../src/{router.ts,routes,templates}/**', { eager: true }) });
//   await app.visit('/rides/42');
//   expect(app.find('.title').text).toBe('Ride 42');
//   await app.back();
//   expect(app.router.currentURL).toBe('/');

import type ApplicationInstance from '@ember/application/instance';
import type RouterService from '@ember/routing/router-service';

import { type RoutedApp, type StartApplicationOptions, startRoutedApp } from './application.ts';
import { FakeAdapter, FakeFrame } from './fake-adapter.ts';
import type { NativeOwner } from './owner.ts';
import { createDocument } from './render.ts';
import { type TestApp, testApp } from './testing.ts';

export interface ApplicationTestOptions extends StartApplicationOptions {
  platform?: 'ios' | 'android';
}

export interface ApplicationTestApp extends Omit<TestApp, 'owner'> {
  owner: ApplicationInstance;
  router: RouterService;
  /** The URLs of the screens in the stack, from the first to the one on top. */
  readonly urls: string[];
  /** Transitions to a URL or a route, as `router.transitionTo` does, and waits for its screen. */
  visit(...args: Parameters<RouterService['transitionTo']>): Promise<void>;
  destroy(): void;
}

/** Boots the Application at its first URL on fake views, as createNativeApplication does on a phone. */
export async function startApplication(options: ApplicationTestOptions = {}): Promise<ApplicationTestApp> {
  const document = createDocument(new FakeAdapter(options.platform ?? 'ios'));
  const frame = new FakeFrame();
  const routed: RoutedApp = await startRoutedApp(document, frame, options);
  const helpers = testApp(routed.instance as unknown as NativeOwner, routed.navigator, frame);
  await helpers.settled();

  const app = helpers as unknown as ApplicationTestApp;
  Object.defineProperty(app, 'urls', { get: () => routed.urls });
  return Object.assign(app, {
    owner: routed.instance,
    router: routed.router,
    async visit(...args: Parameters<RouterService['transitionTo']>) {
      await routed.router.transitionTo(...args);
      await helpers.settled();
    },
    // The system's back: the page leaves, then the router follows it.
    async back() {
      frame.back();
      await routed.routed();
      await helpers.settled();
    },
    destroy: routed.destroy,
  });
}
