# Two ways to build an app

ember-nativescript gives you two ways to move between screens, and you choose one when you start the app:

- **Screens** (`createNativeApp`): a screen is a component, and you open it with the navigator. This is how
  NativeScript-Vue and React NativeScript apps work, and how the template starts.
- **Routes** (`createNativeApplication`, opt-in): a full Ember Application, with a router, routes, `model()` hooks and
  controllers. Each route is a screen, and you open it with `router.transitionTo`. This is how an Ember web app works.

Either way, the phone works the same: each screen is a native page in NativeScript's Frame, it slides in when pushed,
and the system's back (Android's button, iOS's swipe) pops it. Everything else is the same too: the
[native elements](/guide/elements), [Glint types](/guide/types), [`bind` and `nativeView`](/guide/modifiers),
[services](/guide/services), [`NativeList`](/guide/lists), [modals](/guide/navigation#modals), plugins, tests in Node,
and [the browser](/guide/web). The only difference is who decides which screen comes next: your code, or the router.

## The same tap, both ways

A list of to-dos, and a tap that opens one.

::: code-group

```gts [Screens]
// src/components/Home.gts
import Todo from './Todo.gts';

export default class Home extends Component<{ Args: { nav: Navigator } }> {
  open = (todo: TodoItem) => this.args.nav.navigate(Todo, { args: { todo } });
  // …
}

// src/components/Todo.gts: gets @todo, the object itself
<template><label text={{@todo.title}} /></template>

// src/app.ts
createNativeApp({ main: Home, services: { todos: Todos } });
```

```gts [Routes]
// src/templates/index.gts
export default class Index extends Component {
  @service declare router: RouterService;

  open = (todo: TodoItem) => this.router.transitionTo('todos.todo', todo.id);
  // …
}

// src/routes/todos/todo.ts: from the URL's id to the model
export default class TodoRoute extends Route {
  @service declare todos: Todos;
  model({ id }: { id: string }) {
    return this.todos.find(Number(id));
  }
}

// src/templates/todos/todo.gts: gets @model
<template><label text={{@model.title}} /></template>

// src/router.ts: this.route('todos', function () { this.route('todo', { path: ':id' }); });
// src/app.ts
createNativeApplication({
  modules: import.meta.glob('./{router.ts,routes/**/*.ts,services/**/*.ts,templates/**/*.gts}', { eager: true }),
});
```

:::

## The differences

|                                    | Screens                                      | Routes (opt-in)                                                                                                         |
| ---------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Start                              | `createNativeApp({ main, services })`        | `createNativeApplication({ modules })`, from `ember-nativescript/application`                                           |
| Open a screen                      | `nav.navigate(Todo, { args: { todo } })`     | `router.transitionTo('todos.todo', 42)`                                                                                 |
| What a screen gets                 | any args: objects, callbacks, anything       | `@model` from the route's `model()`, and `@controller`; what's in the URL decides it                                    |
| Where the files go                 | anywhere: you import the screens             | Ember's layout: `router.ts`, `routes/`, `templates/`, `controllers/`, `services/`                                       |
| Loading data                       | in the screen, or before you navigate        | `model()` hooks, and the screen is pushed once they resolve                                                             |
| Guards (login first)               | an `if` before `navigate`                    | `beforeModel` and `transitionTo`, as in Ember                                                                           |
| Where the app is                   | `nav.current` and `nav.depth`                | `router.currentURL`, `currentRouteName`, query params                                                                   |
| Deep links                         | you map a link to a screen                   | `url: '/todos/42'` opens that route over home                                                                           |
| In a browser                       | a routes table gives screens URLs            | every route has a URL already                                                                                           |
| Back                               | the system's back and `nav.back()`           | the same, and the router follows                                                                                        |
| Modals, screens without URL        | `nav.showModal`, `nav.navigate`              | the same: the navigator is still there, as `@nav` and the `navigator` service                                           |
| `clearHistory`, `backstackVisible` | yes                                          | they work, but the router doesn't know about them yet                                                                   |
| Nested templates (`{{outlet}}`)    | not a concept: compose components            | not yet: only the leaf route's template is shown                                                                        |
| Tests                              | `startApp` from `ember-nativescript/testing` | `startApplication` from `ember-nativescript/application/testing`: the same helpers, plus `router`, `visit()` and `urls` |
| Bundle                             | Glimmer and the owner                        | plus `@ember/application` and the router: about 40 kB more, gzipped                                                     |
| Maturity                           | the core: runs on the iPhone                 | experimental: tested in Node and in the browser, not yet on a device                                                    |

## Which one

**Screens** fit most native apps. A phone app is a stack of screens, and passing the object you tapped straight to the
next screen is simpler than turning it into an id and loading it back. They're lighter, they're the more proven path,
and the [template](/guide/getting-started) starts with them.

**Routes** fit when the router is what you know or what you share:

- your team already writes Ember apps, and routes, `model()` hooks and the router service are how it thinks;
- the app shares routes and models with an Ember web app;
- screens are addressed by URL anyway: deep links, push notifications that open a record, a web version with links;
- you want guards and data loading in routes, out of the screens.

You can't go wrong with either. Both have the same native views, the same back, and the same tests.

## Changing your mind

The screens themselves barely change, so moving from one way to the other is mostly moving files:

- **Screens to routes:** add `router.ts` with a route per screen, move each screen to `templates/` (it reads
  `@model` instead of its args), put what the screen loaded into the route's `model()`, make services extend Ember's
  `Service`, and replace `nav.navigate(Screen, …)` with `router.transitionTo(…)`. Modals stay as they are.
- **Routes to screens:** the other way: each template becomes a screen, the `model()` moves into the screen or into
  whoever opens it, and `transitionTo` becomes `nav.navigate`.

## Next

- [Screens and modals](/guide/navigation): the navigator.
- [With Ember's router](/guide/application): the routes, in full.
