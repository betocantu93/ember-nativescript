# With Ember's router (opt-in)

The routes way: `ember-nativescript/application` boots a full Ember Application, with a router, routes and `model()`
hooks, controllers and query params, and shows each route as a native screen. The other way, the default, opens
screens with the [navigator](/guide/navigation); [Two ways](/guide/two-ways) compares them. This one is experimental,
new in ember-nativescript 0.3.0, and its API may change.

Nothing changes on the phone: each screen is still a page in NativeScript's Frame, pushed with its animation, and the
system's back (Android's button, iOS's swipe) still pops it. What changes is who decides where to go: the router.

`createNativeApp` and everything else in `ember-nativescript` stay as they are. Only an app that imports
`ember-nativescript/application` pulls in `@ember/application` and the router (about 40 kB more, gzipped).

## Starting it

```ts
// src/app.ts
import { createNativeApplication } from 'ember-nativescript/application';

void createNativeApplication({
  modules: import.meta.glob('./{router.ts,routes/**/*.ts,services/**/*.ts,templates/**/*.gts}', { eager: true }),
});
```

`modules` is what Ember's resolver looks in, by path, as in an Ember app built with Vite (for TypeScript to know `import.meta.glob`, add
`/// <reference types="vite/client" />` to that file):

```
src/
  router.ts               the routes
  routes/todos/todo.ts    model() and the other hooks
  controllers/…           only if you need one (query params)
  services/todos.ts       services, which must extend Ember's Service
  templates/index.gts     one screen per route
  templates/todos/todo.gts
```

```ts
// src/router.ts
import EmberRouter from '@ember/routing/router';

export default class Router extends EmberRouter {
  location = 'none';
  rootURL = '/';
}

Router.map(function () {
  this.route('todos', function () {
    this.route('todo', { path: ':id' });
  });
});
```

A route's template is a component. It gets `@model`, `@controller` and `@nav`:

```gts
// src/templates/todos/todo.gts
import Component from '@glimmer/component';
import { on } from '@ember/modifier';
import type { Navigator } from 'ember-nativescript';

export default class TodoScreen extends Component<{ Args: { model: { id: number }; nav: Navigator } }> {
  <template>
    <actionBar title='To-do'>
      <navigationButton text='Back' {{on 'tap' @nav.back}} />
    </actionBar>
    <label text='To-do {{@model.id}}' />
  </template>
}
```

To go somewhere, use the router service from a tap:

```ts
@service declare router: RouterService;

open = (todo: Todo): void => {
  this.router.transitionTo('todos.todo', todo.id);
};
```

`<LinkTo>` renders an `<a>` and waits for a click, so it doesn't work on native views: use `{{on 'tap'}}`.

The [example](https://github.com/betocantu93/ember-nativescript/tree/main/examples/routed) is the template's to-dos on
the router.

## How screens follow the router

- **Each transition that lands on a route pushes a screen** with that route's template. Going to the same route twice
  (a profile from a profile) pushes two screens.
- **The model stays with its screen.** `@model` is what the route had when the screen was pushed. The screens under the
  top one keep showing what they showed, as a native app's do, even after the route's model moves on. `@controller` is
  the route's controller, shared by every screen of that route.
- **Back takes the router with it.** When a screen leaves by a back (the system's, or `@nav.back()`), the router goes
  back to the URL of the screen now on top, without rendering it again or running its `model()` again: it's still there.
- **A guard decides what shows.** A `beforeModel` that redirects to `login` pushes the login screen, and only that.
- **Only query params changed:** same screen, a new `router.currentURL`. Read them from `@controller`.
- **`model()` runs before the push.** A slow one delays the screen, and loading substates aren't shown: show progress in
  the screen the person tapped, or keep `model()` fast and load in the screen.
- **A route with no template** shows a screen that says which file is missing, and logs it, rather than ending the app.

On a phone the router's location is `none`, since there's no URL bar, but `router.currentURL` still says where the app
is.

## Deep links

`url` starts the app somewhere else. The screen at `home` (`/` by default) shows first and the link's over it, so back
from a link goes home, as a native app's does. `home: null` shows the link's screen alone.

```ts
createNativeApplication({ modules, url: '/todos/3' });
```

## In a browser

`createWebApplication` runs the same app in a browser (see [In a browser](/guide/web) for the Vite config). The URLs are
the router's, so every route has one without a routes table, and the browser's back and forward move the router.

```ts
// src/main.web.ts
import './app.css';
import { createWebApplication } from 'ember-nativescript/application';

import { modules } from './modules.ts';

void createWebApplication({
  modules,
  title: (router) => (router.currentRouteName === 'todos.todo' ? 'To-do' : 'To-dos'),
});
```

It opens at the browser's URL, over `home`.

## Tests

`ember-nativescript/application/testing` boots the Application in Node on fake views, as
[startApp](/guide/testing) does for an app without routes:

```ts
import { startApplication } from 'ember-nativescript/application/testing';

import { modules } from '../src/modules.ts';

it('opens a to-do and comes back', async () => {
  const app = await startApplication({ modules });
  await app.tapRow('#list', 0);
  expect(app.router.currentURL).toBe('/todos/1');

  await app.back(); // the system's back
  expect(app.router.currentURL).toBe('/');
  app.destroy();
});
```

It has everything `startApp` has, plus `router`, `urls` (one per screen in the stack), `visit(...)` with
`router.transitionTo`'s arguments, and `back()`.

## Not yet

- Only the leaf route's template is shown. The application template and those of parent routes, with their
  `{{outlet}}`, aren't. A parent's model is there with `this.modelFor('todos')` in the child's route.
- `replaceWith` pushes, as `transitionTo` does.
- The navigator's `clearHistory` and `backstackVisible` aren't known to the router: after one, `urls` and the stack
  can disagree.
- Not run on a phone yet: the bundles build for iOS and Android, and the tests run in Node without `window` or
  `document`, but the Application hasn't booted on a device.
