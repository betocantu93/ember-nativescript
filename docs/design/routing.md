# Routing: the router resolves, the navigator retains

A design study for routing in ember-nativescript, condensed, with its amendments and the status of the spike that
tries it (branch `spike/routing-tree`). The spike's code is the opt-in entry `ember-nativescript/routing`; today's
router mode (`ember-nativescript/application`) is unchanged.

## 1. The problem

Today's router mode boots a full Ember Application without a renderer and pushes one page per destination: the leaf
route's template, with its `@model`. It works, but it is a flat stack:

- Parent templates and their `{{outlet}}` aren't shown, so there are no layouts: no tabs with a stack each, no
  stack inside a page.
- A back goes to a URL (`transitionTo(top.url)`), so the revealed page's routes run `model()` again, and two pages of
  one route share whatever the router last resolved.
- On the web, the history keeps a depth, not what was on screen: a reload loses the stack.

Native apps (and React Navigation) keep a tree: navigators (stacks, tabs, modals) holding keyed routes, each screen
with its own params, nested to any depth. We want that, with Ember's router as the one API on every platform.

## 2. How React Navigation does it

- The state is a tree of navigators; each route in it has a `key`, a `name` and `params`. Screens stay mounted while
  they are in the state, so going back shows the same instance, with no refetch.
- `navigate(name)` goes to an existing route with that name if the navigator has one (popping back to it), and pushes
  otherwise; `push` always pushes; `replace` swaps the top.
- Nested navigators: a screen whose component is a navigator. Its parent's header is usually hidden
  (`headerShown: false`).
- Back empties the innermost focused stack first, then the parent's.
- On the web, linking config maps paths to the state (`getStateFromPath`, `getPathFromState`), and the browser history
  holds the state per entry. A path without state builds a state from the path (with `initialRouteName` underneath).

## 3. What others in our world do

- NativeScript-Vue: `$navigateTo(Component)` on phones, no router; vue-router only on the web. Two models of
  navigation for one app.
- ember-native: a page-stack component that mimics the native stack, no router.
- Ours today: the router decides, a flat stack shows (section 1).

## 4. Options

- **A. Router only** (today): the URL is the state. Simple, but a back is a new transition, and there is no tree.
- **B. No router on phones, the router on the web**: two navigation models, and code that differs per platform.
- **C. The router resolves, the navigator retains**: Ember's router decides where the app is, on every platform; the
  library keeps a tree of entries (stacks, tabs, modals), each a real page with its own `@model`, `@query` and `@nav`.
  A native pop changes the tree first; the router then follows with the stored models.

We chose C.

## 5. Option C

- Each finished transition (`routeDidChange`) is **reconciled** into the tree, level by level. In a stack: the top
  entry with the same routes and params is kept; one below is popped back to (React Navigation's `navigate`); otherwise
  a page is pushed, or put in place of the top one when the router replaced the URL. In tabs: the destination's tab is
  selected. Reconciling is idempotent, so no "ignore the next transition" flag is needed.
- An entry is the span of routes from its navigator down to the first route with a template. Routes without a template
  are **transparent**: their children belong to the navigator above. A route with a template and children is a
  **layout**: its template renders `<Stack />` or `<Tabs />` where `{{outlet}}` would go.
- A **native pop** (Android's back, iOS's swipe, a modal swiped down, a tab tap) changes the tree, then the router
  follows: `transitionTo(leaf, ...models, { queryParams })` with the models the entries already have, so `model()`
  doesn't run again; the other hooks do (guards still apply).
- `replaceWith` replaces. Each entry has its own `@model`, `@query` and `@nav`; the route's `@controller` stays Ember's
  one per route.

## 6. Templates

```gts
// templates/projects/project.gts: project 3 and project 4 each get their own stack.
<template><Stack /></template>

// templates/app.gts
<template>
  <Tabs @tabs={{array (hash route='app.feed' title='Feed') (hash route='app.settings' title='Settings')}} />
</template>
```

- A tab's route without a template is a stack of its children; with one, that template is the tab's first page (or a
  layout, to nest further).
- `presentation = 'modal'` on a route class shows its page as a modal over the stack.
- `{{outlet}}` asserts under `renderComponent`; the tree catches it and says to use `<Stack />`.

## 7. URLs, history and reload

- The router's location is a custom one (`location:ember-nativescript-tree`, a `NoneLocation` subclass): `setURL`
  means push and `replaceURL` means replace. No private `urlMethod`.
- **Web: the tree goes in `history.state`.** Each entry's state is `{ app, key, tree }`: the snapshot of the whole tree
  (routes, params, URL and query per entry, nested navigators, the active tab; no models) and the focused page's key.
  No sessionStorage, no table in memory.
- **popstate** to a known state diffs the tree by keys: entries in both stay as they are; entries gone are popped; entries
  missing come back as placeholders. The router then follows: with stored models when the focused page is still there
  (no refetch on back), by URL when it is a placeholder.
- **Reload** rebuilds from `history.state`: every entry comes back as a placeholder, the router resolves only the
  focused URL, and only the focused page renders. Lower pages fill in when a back reveals them; other tabs' stacks
  wait as placeholders until selected.
- **A link from outside** (no state): each stack is built from the URL's prefixes that the router recognizes, over
  `home` (default `/`): `/todos/7/edit` opens `/`, `/todos`, `/todos/7`, `/todos/7/edit`, each in the stack it belongs
  to and each a history entry, so back walks up. `home: null` opens the link's page alone.

## 8. Ember API surface and risk

All of it lives in `src/routing/ember-api.ts`, with assertions and messages, and
`tests/routing-ember-contract.test.ts` asserts each assumption so an Ember release that changes one fails by name:

- `app.visit(url, { isBrowser: false, shouldRender: false, location: '<name>' })`, the location looked up by name.
- The custom location's `setURL` (push) and `replaceURL` (replace), queued before `routeDidChange` is sent.
- `routeWillChange` then `routeDidChange`; a redirect sends `routeDidChange` only for where it lands.
- Loading substates send `routeWillChange` with `isIntermediate` and never `routeDidChange`: the tree pushes a loading
  page then. An aborted slow transition leaves `currentRouteName` on the loading substate, so the tree counts the
  transitions under way instead of reading it.
- A handled error sends `routeWillChange` with `isIntermediate` for the error substate, whose controller's `model` is
  the error (the tree shows its page), then `routeDidChange` for the rolled-back transition (`isAborted`), with the URL
  unchanged: skipped.
- A substate shows in the outlet of the route above the one it's for (`items.item_error` in `items`'s), which the tree
  reads as the stack its page goes in.
- `routeWillChange` / `routeDidChange` through the router service's own `on`: not deprecated in 7.5 (the `Evented`
  mixin is, RFC #1111), though the source says it will be. 7.5 also adds the Route Manager API (RFC #1169); the tree
  uses classic routes through the public router service, and runs unchanged on 7.5.0, 7.6.0-beta.1 and 7.6.0-alpha.7.
- `transitionTo` with a model object skips `model()` and runs `beforeModel`, `afterModel`, `redirect`,
  `setupController`.
- RouteInfo: `name`, `localName`, `params`, `paramNames`, `queryParams`, `parent`, `attributes`. A route given a model
  object has **empty `params`**: the tree names them with `route.serialize(model, paramNames)`, as Ember builds the URL.
- `router.currentRoute` is `routeDidChange`'s `transition.to`; `router.recognize` answers `null` for unknown URLs.
- `template:<templateName or route/with/slashes>` (the convention-level part), `route.controller`.
- `{{outlet}}` asserts under `renderComponent`.

## 9. Phases

1. The tree: stacks, tabs, nesting to any depth, modals, native pops, history and reload. **Done in the spike.**
2. Provisional loading pages: on a slow transition, push a loading page at once, fill it on `routeDidChange`, take it
   off on abort or redirect. **Done**: Ember's loading substate (`routeWillChange` with `isIntermediate`) is the
   signal; the transition's page replaces the loading page without animation.
3. `<Link>` with the tree's semantics (**done**: `navigate` goes back to a page the tree has, with its models; `push`
   always pushes on the link's stack; `replace`), tabs' back behavior (**done**: a back at the root of a tab other
   than the first goes to the first tab), `@tabs` changing after render (**done**), error substate pages (**done**: a
   page over the one the transition failed from, in the stack of the substate's outlet), transitions' direction on the
   web (**done**: each history entry has its depth; a forward slides as a push, a back as a pop, a page the stack no
   longer had comes in with `slideRight`).

## Amendments

- **`history.state`**, not sessionStorage: the snapshot travels with each history entry (section 7).
- **Prefixes** for links from outside (section 7).
- **Nested action bar**: when a page's content is a navigator, the page hides its action bar (`actionBarHidden`), as
  React Navigation's `headerShown: false`.
- **Nesting to any depth**: stack, then tabs, then stack, then a layout's stack… Back empties the innermost focused
  stack first; at its root, back pops the parent entry with everything inside it. Two instances of one layout route
  (project 3, then project 4) each keep their own nested navigators.
- **Transparent parents**: a parent route without a template adds no navigator (the POC gave it an implicit stack);
  only a tab's route without a template gets one.

## Spike status

What is proven here is proven **in Node, with the fake adapter, fake Frames and a FakeHistory**, through the real
Ember router, plus a **Chromium check of the web host**. Nothing ran on a phone.

### Tests

| File                                   | Tests | What                                                                       |
| -------------------------------------- | ----: | -------------------------------------------------------------------------- |
| `tests/routing-unit.test.ts`           |    21 | the pure tree: plans, pops, tabs, back targets, snapshots, diffs, prefixes |
| `tests/routing-tree.test.ts`           |    44 | the app on fake Frames: stacks, nesting, tabs, modals, errors              |
| `tests/routing-web.test.ts`            |    30 | the app with a FakeHistory: history, back/forward, reload, links           |
| `tests/routing-link.test.ts`           |    13 | `link` and `<Link>`: navigate, push, replace, active, on the web           |
| `tests/routing-error.test.ts`          |     9 | error substates as pages: where, back, the next page, history              |
| `tests/routing-loading.test.ts`        |    10 | loading pages: filled, replaced, aborted, back, error, modal, history      |
| `tests/routing-ember-contract.test.ts` |    14 | one test per Ember assumption                                              |
| `tests/routing-showcase.test.ts`       |    11 | the showcase app's cases (examples/routing-showcase), with a FakeHistory   |

Results per ember-source (the whole suite: 219 tests in the main config, 152 of them the routing tree's, plus 3 in the
template config), with `pnpm try:ember <version>`:

| ember-source  | Result   |
| ------------- | -------- |
| 7.4.2 (dev)   | all pass |
| 7.5.0         | all pass |
| 7.6.0-beta.1  | all pass |
| 7.6.0-alpha.7 | all pass |

7.5 and later clear the element `renderComponent` renders into with `replaceChildren()`; before the DOM shim had it,
every render failed, routing or not. CI runs 7.4.0, the latest stable, the beta and the alpha in the `ember-versions`
job (alpha allowed to fail).

The browser check (`pnpm web:routing`, then `node scripts/routing-browser-check.mjs http://localhost:4401`) passes 23
of 23 in Chromium: reload in a nested stack (focused page rendered, the ones under it placeholders that fill in on
back), back and forward, a link from outside (one history entry per prefix, back walks up), a tab tap and back to the
previous tab with its post, a reload in tabs, links (role, `aria-current`, Ctrl+click to a new tab, Enter), and an error page that the browser's back closes.

The showcase (`examples/routing-showcase`, `pnpm web:showcase`; the guide's `docs/guide/routing.md` embeds it) and its
check (`node scripts/routing-showcase-check.mjs http://localhost:4411/`) pass 67 of 67 in Chromium, against the dev
server and against the build on a static server: a deep link four levels deep and back at each level, tabs keeping
their stacks, two instances of the project layout, the same route twice, a modal wizard with its own stack replaced by
the card it makes (and the browser's back and forward after it), a guard that retries after a login, reload in the
deepest stack, back and forward, and the fetch counter not moving on a back.

Building it found, and fixed:

- A guard that aborted the router's follow after a native back (an "unsaved changes" check) left the tree on the page
  under it and the router on the page that went: the page now comes back, as the router still shows it. A guard that
  redirects is followed.
- A back to a route without a dynamic segment (a list, a tab's index) ran its `model()` again: the follow passes the
  kept models through `Route#deserialize` for that transition (`keepModels`, one more Ember touchpoint).
- On the web, the in-app back was always `history.back()`, wrong when the entry before was another tab or a page a
  replace took off. Each state now keeps the focused keys of the entries before it (`state.trail`, the last 50): a
  back goes `history.go(-n)` to the entry that shows the page it pops to, when the entries in between are the pages
  it takes off; other backs pop the tree and push.
- A `replaceWith` that closed the wizard left its steps' entries in history, so the browser's back showed the wizard
  again. A replace whose trail ends in pages no longer in the tree now goes back over them (`history.go`, its
  popstate not followed), then pushes, as React Navigation's web history does; forward then shows the new page.
- `replaceWith` after a pop (a modal or a login closing) replaced the page under it; it now pushes once the focused
  page is off, and in another tab.
- A tab's first transition wasn't awaited by `settled()`; a modal route's page was hidden on the web.
- Concurrent `keepModels` calls, `@tabs` title/icon updates, rapid transitions sharing `history.state`, and
  releasing an animated pop's page only once `navigatedFrom` fires are now handled and covered by tests (including
  `keepModels` in `tests/routing-ember-contract.test.ts`).

### Not done

Nothing of the phases above. What remains is what only a device can tell.

### Only a device can tell

- `FrameNavigationHost.replace`: marks the current (or latest queued forward) `NavigationEntry`
  `backstackVisible: false`, then navigates. Not run.
- `FrameNavigationHost.backTo`: `Frame.goBack(entry)`, with `animated` off on `currentEntry` when asked. Not run.
- Nested Frames: pushing into a Frame inside a page that is not shown yet (NativeScript queues it until loaded), and
  which Frame Android's back button and iOS's swipe act on when stacks are nested (the tree assumes the innermost
  focused one, as NativeScript does).
- A Page shown as a modal for modal routes (and one taking a page's place: `Frame.goBack()`, then the modal), and the
  `selectedIndexChange` event of a real TabView on a tap, and as items come and go.
- Android's `activityBackPressed` for a back to the first tab; the `slideRight` transition of a page a back brings
  that the stack didn't have; a loading page filled by `replace` without animation.
