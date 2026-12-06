// URLs for screens, in the browser. A route names a screen and how its arguments read from the path:
//
//   routes: {
//     '/': Home,
//     '/todos/:id': { screen: TodoScreen, args: ({ id }) => ({ id: Number(id) }), title: ({ id }) => `To-do ${id}` },
//   }
//
// Navigating to a screen with a route puts its path in the address bar, filling `:id` from the screen's `id`
// argument; opening that URL shows the screen, over the first screen so back goes there. A screen without a route
// keeps the URL it was opened from. Arguments that aren't in the path (an object, a callback) aren't in the URL either,
// so a screen opened from a URL only gets what the path says.

import type { Navigator } from './navigator.ts';

export type RouteParams = Record<string, string>;

export interface RouteDefinition {
  screen: object;
  /** The screen's arguments from the path's parameters. Without it, the parameters as strings. */
  args?: (params: RouteParams) => Record<string, unknown>;
  /** The document's title on this screen. */
  title?: string | ((args: Record<string, unknown>) => string);
}

export type Routes = Record<string, object | RouteDefinition>;

interface Route extends RouteDefinition {
  path: string;
  keys: string[];
  pattern: RegExp;
}

interface ScreenShown {
  component: object;
  args?: Record<string, unknown>;
}

const isDefinition = (value: object): value is RouteDefinition => 'screen' in value;

export class WebRouter {
  readonly routes: Route[];
  /** The app's navigator, set when the app starts. */
  navigator?: Navigator;

  constructor(
    routes: Routes,
    /** Where the app is served from, such as `/app`; paths in routes are below it. */
    readonly base = '',
  ) {
    this.base = base.replace(/\/$/, '');
    this.routes = Object.entries(routes).map(([path, value]) => {
      const definition = isDefinition(value) ? value : { screen: value };
      const keys: string[] = [];
      const source = path
        .split('/')
        .map((part) => {
          if (!part.startsWith(':')) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          keys.push(part.slice(1));
          return '([^/]+)';
        })
        .join('/');
      return { ...definition, path, keys, pattern: new RegExp(`^${source || '/'}/?$`) };
    });
  }

  /** The route and parameters for a path (without the base), if one matches. */
  match(pathname: string): { route: Route; params: RouteParams } | undefined {
    const path = this.#strip(pathname);
    for (const route of this.routes) {
      const found = route.pattern.exec(path);
      if (found) {
        const params = Object.fromEntries(route.keys.map((key, index) => [key, decodeURIComponent(found[index + 1]!)]));
        return { route, params };
      }
    }
    return undefined;
  }

  /** The path for a screen being shown, when it has a route and its arguments fill the route's parameters. */
  pathFor(screen: ScreenShown | undefined): string | undefined {
    if (!screen) return undefined;
    for (const route of this.routes) {
      if (route.screen !== screen.component) continue;
      const args = screen.args ?? {};
      if (route.keys.some((key) => args[key] === undefined || args[key] === null)) continue;
      return route.path.replace(/:([^/]+)/g, (_, key: string) => encodeURIComponent(String(args[key])));
    }
    return undefined;
  }

  titleFor(screen: ScreenShown | undefined): string | undefined {
    if (!screen) return undefined;
    const route = this.routes.find((each) => each.screen === screen.component);
    if (!route?.title) return undefined;
    return typeof route.title === 'string' ? route.title : route.title(screen.args ?? {});
  }

  /** A path as the browser's URL, below the base. */
  href(path: string): string {
    return `${this.base}${path.startsWith('/') ? path : `/${path}`}${path === location.pathname ? location.search : ''}`;
  }

  /** The screen's arguments from a matched route. */
  argsFor(route: Route, params: RouteParams): Record<string, unknown> {
    return route.args ? route.args(params) : { ...params };
  }

  /**
   * Shows the screen a URL names. `replace` for a URL the history has no screen for (from before a reload): the stack
   * starts again from it. Otherwise it goes on top, as the browser's forward button does.
   */
  open(pathname: string, { replace }: { replace: boolean }): void {
    const navigator = this.navigator;
    if (!navigator) return;
    const found = this.match(pathname);
    if (!found) return;
    navigator.navigate(found.route.screen, {
      args: this.argsFor(found.route, found.params),
      animated: !replace,
      clearHistory: replace,
    });
  }

  #strip(pathname: string): string {
    const path = this.base && pathname.startsWith(this.base) ? pathname.slice(this.base.length) : pathname;
    return path || '/';
  }
}
