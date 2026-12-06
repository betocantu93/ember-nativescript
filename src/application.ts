// Opt-in: a full Ember Application on native views, with Ember's router deciding where the app is and each route
// shown as a screen of its own.
//
// What a phone does doesn't change: each screen is a page in NativeScript's Frame, pushed with its animation, and
// the system's back (Android's button, iOS's swipe) pops it. What changes is who says where to go: the router, with
// `router.transitionTo('rides.ride', 42)`, routes, `model()` hooks, controllers and the router service, as in any
// Ember app.
//
// How the two fit:
//
// - The Application boots as FastBoot boots one, outside a browser and without rendering (`shouldRender: false`), so
//   the router runs and Ember's renderer doesn't. Each route's template is rendered here, with Ember's public
//   `renderComponent`, into a page of its own.
// - A transition that lands on a route pushes a page with that route's template, given `@model` and `@controller`.
//   The model is the one the route had then, and stays: the screens under the top one keep what they showed, as a
//   native app's do, however the router moves on. So the same route twice (a profile from a profile) is two pages.
// - A page that leaves by a back (the system's, or `navigator.back()`) takes the router back to the URL of the page
//   now on top, without rendering it again: it's still there.
// - The router's location is `none`: on a phone there's no URL bar. `router.currentURL` still says where the app is.
//
// Only the leaf route's template is shown: the application template and those of parent routes, with their
// {{outlet}}, aren't (yet). A parent's model is there with `modelFor` in the leaf's route.

import Application from '@ember/application';
import type ApplicationInstance from '@ember/application/instance';
import type Route from '@ember/routing/route';
import type RouterService from '@ember/routing/router-service';
import type Transition from '@ember/routing/transition';

import RouteError from '../components/RouteError.gts';
import type { NativeDocument } from './dom.ts';
import { type FrameHost, Navigator } from './navigator.ts';
import type { NativeRoot } from './render.ts';

export interface StartApplicationOptions {
  /**
   * The modules Ember's resolver looks in, from `import.meta.glob`: `./router.ts`, `./routes/`, `./templates/`,
   * `./controllers/`, `./services/`. Optional when `Application` already has its `modules`.
   */
  modules?: Record<string, unknown>;
  /** An Application subclass to boot, for its initializers. Defaults to Ember's Application. */
  Application?: typeof Application;
  /** The URL the app starts at. Defaults to `/`. */
  url?: string;
  /**
   * The screen under a deep link: when `url` is another, the app shows this one first and the URL's screen over it,
   * so back from a link goes home, as a native app's does. Defaults to `/`; `null` shows the URL's screen alone.
   */
  home?: string | null;
}

interface InternalOptions extends StartApplicationOptions {
  /** Runs once the router is there, before the first screen shows (the web host reads URLs from it). */
  onBoot?: (router: RouterService) => void;
}

export interface RoutedApp {
  app: Application;
  instance: ApplicationInstance;
  router: RouterService;
  /** The `navigator` service: `back()`, `showModal()`, and `navigate()` for a screen that isn't a route. */
  navigator: Navigator;
  /** The URLs of the screens in the stack, from the first to the one on top. */
  readonly urls: string[];
  /** Resolves once the router has followed a back to the screen now on top. */
  routed(): Promise<void>;
  destroy(): void;
}

interface Entry {
  url: string;
  route: string;
  params: string;
  root: NativeRoot;
}

interface NavigatedData {
  isBackNavigation?: boolean;
}

type BootOptions = Parameters<Application['visit']>[1];

/**
 * Boots an Ember Application, shows the route at `url` as the first screen, and pushes a screen for each route the
 * router goes to after. The platform's entry (`createNativeApplication`, or `startApplication` in tests) passes the
 * document and the Frame.
 */
export async function startRoutedApp(
  document: NativeDocument,
  host: FrameHost,
  options: InternalOptions = {},
): Promise<RoutedApp> {
  const Base = options.Application ?? Application;
  const modules = options.modules;
  const App = modules
    ? class extends Base {
        modules = modules;
      }
    : Base;
  const app = App.create({ autoboot: false });
  const url = options.url ?? '/';
  const home = options.home === undefined ? '/' : options.home;
  const first = home !== null && home !== url ? home : url;
  const instance = (await app.visit(first, {
    isBrowser: false,
    shouldRender: false,
    location: 'none',
  } as BootOptions)) as ApplicationInstance;

  const navigator = new Navigator(document, host, instance);
  instance.register('service:navigator', navigator, { instantiate: false });
  const router = instance.lookup('service:router') as RouterService;
  options.onBoot?.(router);
  const screens = new RouteScreens(instance, router, navigator);
  screens.show(false);
  router.on('routeDidChange', screens.onRouteDidChange);
  if (first !== url) {
    // The deep link, over the home screen, without an animation: it's where the app opens.
    screens.animate = false;
    try {
      await router.transitionTo(url);
    } finally {
      screens.animate = true;
    }
  }

  return {
    app,
    instance,
    router,
    navigator,
    get urls() {
      return screens.urls;
    },
    routed: () => screens.routed(),
    destroy() {
      router.off('routeDidChange', screens.onRouteDidChange);
      navigator.destroy();
      instance.destroy();
      app.destroy();
    },
  };
}

class RouteScreens {
  readonly #entries: Entry[] = [];
  /** Whether the next screens slide in. */
  animate = true;
  // The transition that takes the router back after a page left: the page it lands on is already shown.
  #back: Transition | undefined;

  constructor(
    readonly instance: ApplicationInstance,
    readonly router: RouterService,
    readonly navigator: Navigator,
  ) {}

  get urls(): string[] {
    return this.#entries.map((entry) => entry.url);
  }

  async routed(): Promise<void> {
    if (this.#back) await Promise.resolve(this.#back).catch(() => undefined);
  }

  onRouteDidChange = (transition: Transition): void => {
    if (transition === this.#back) {
      this.#back = undefined;
      return;
    }
    const to = transition.to;
    if (!to || isSubstate(to.name)) return;
    const top = this.#entries.at(-1);
    // Only the query params changed: same screen, a new URL.
    if (top && top.route === to.name && top.params === JSON.stringify(to.params)) {
      top.url = this.router.currentURL ?? top.url;
      return;
    }
    this.show(this.animate);
  };

  /** Pushes a screen for the route the router is on. */
  show(animated: boolean): void {
    const name = this.router.currentRouteName;
    if (!name) return;
    const route = this.instance.lookup(`route:${name}`) as Route | undefined;
    const templateName = route?.templateName ?? name.replace(/\./g, '/');
    const template = this.instance.lookup(`template:${templateName}`) as object | undefined;
    let root: NativeRoot;
    if (template) {
      root = this.navigator.navigate(template, {
        name,
        animated,
        args: { model: route?.modelFor(name), controller: route?.controller },
      });
    } else {
      // A screen that says what's wrong, rather than an error thrown from the router's event, which would end the app.
      const message = `[ember-nativescript] The route '${name}' has no template to show: add templates/${templateName}.gts.`;
      console.error(message);
      root = this.navigator.navigate(RouteError, { name, animated, args: { message } });
    }
    const entry: Entry = {
      url: this.router.currentURL ?? '/',
      route: name,
      params: JSON.stringify(this.router.currentRoute?.params ?? {}),
      root,
    };
    root.element.addEventListener('navigatedFrom', (data: unknown) => {
      if ((data as NavigatedData).isBackNavigation) this.#left(entry);
    });
    this.#entries.push(entry);
  }

  // A page left by a back: the router goes back to the URL of the page now on top.
  #left(entry: Entry): void {
    const index = this.#entries.indexOf(entry);
    if (index === -1) return;
    this.#entries.splice(index, 1);
    const top = this.#entries.at(-1);
    if (!top || top.url === this.router.currentURL) return;
    const back = this.router.transitionTo(top.url);
    this.#back = back;
    // A back the app redirects elsewhere (a guard in beforeModel) is a new screen: onRouteDidChange shows it.
    back.catch(() => undefined);
  }
}

const isSubstate = (name: string): boolean => /(^|[._])loading$/.test(name);
