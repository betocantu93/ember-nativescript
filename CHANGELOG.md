# Changelog

## Unreleased

Routing tree (preview, `ember-nativescript/routing`):

- Slide direction on the web: a browser forward slides its page in as a push; a back slides as a pop, also of several
  pages, and a page the stack no longer had comes in from the left (NativeScript's `slideRight` transition, which
  the web host now follows in `show` and `replace`). Each history entry records its depth.

- Loading pages: a transition that enters Ember's loading substate (a slow `model()` with `templates/loading.gts`,
  or one nearer the route) shows that template as a page at once; the transition's page takes its place without a
  second slide. A back, an abort, a redirect, another transition or an error page takes it off. No history entry.
- A modal route that takes a page's place (`replaceWith`, or filling a loading page) takes that page off its frame;
  before, it stayed under the modal. On the web, a back during a page's slide-in no longer leaves the page under it
  hidden.

- Error pages: a transition that fails into Ember's error substate (`templates/error.gts`, or one nearer the route)
  shows that template, with the error as `@model`, as a page over the one it failed from, in the stack of the
  substate's outlet. A back closes it, the next transition takes its place; on the web it has a history entry of its
  own. Without an error template nothing changes.

- Links: the `link` modifier on any element and `<Link>` (a `stackLayout` that yields whether the router is there).
  A tap navigates as React Navigation's `navigate`: a page the tree has below in a focused stack, or in another tab,
  is gone back to with its models (no `model()` again; on the web, the browser's back). `push=true` always pushes on
  the link's stack; `replace=true` is `replaceWith`. `@nav.navigate()` and `@nav.push()` from a page. On the web, a
  link has `role="link"`, Enter, `aria-current` and opens in a new tab with Ctrl, ⌘, Shift or the middle button.

- A back at the root of a tab other than the first goes to the first tab, as React Navigation's default: Android's
  back button (before the Frame takes it) and `@nav.back()`, whose `canGoBack` says so. On the web it's the
  browser's back when the entry before shows that tab. iOS's swipe still leaves the tabs' page.
  `<Tabs @backBehavior='none' />` keeps the old behavior.
- `@tabs` can add or remove tabs after render: the other tabs keep their stacks, and when the shown tab goes, the
  first tab takes over (on the web, the browser's back when the entry before is that tab's page).

- Changing a tab's title or icon in `@tabs` keeps the tabs and each tab's stack. Tabs are keyed by route.
- Two transitions in the same tick each get their own history entry, and a back or forward the browser made is told
  apart by its transition, not by a flag another transition could see.
- A page an animated back takes off stays rendered until NativeScript says it left (`navigatedFrom`), or a second, so
  the pop animation doesn't show an empty page.
- Kept models (a back that doesn't run `model()` again) go to the follow's own transition only: a concurrent one or a
  redirect runs the route's `deserialize`, and overlapping follows put it back in any order.
- A guard that refuses a follow while the router shows a loading substate puts back the page the router was on.
- A link from outside stops walking its shorter URLs when one of them redirects elsewhere, and a failed last one is
  reported; a boot that throws destroys what it made.
- On a phone, a replace marks the navigation still queued, not the page already leaving; iOS's back without animation
  reads it from the page that leaves. Neither has run on a device yet.

## 0.3.2 and template 9.2.2

Upgrading from 0.3.1: nothing to change; bump `ember-nativescript` to `^0.3.2`. Needed to run on ember-source 7.5.

- **Routing tree (preview, opt-in):** `ember-nativescript/routing` (with `/native`, `/web` and `/testing`): Ember's
  router resolves, and a tree of stacks, tabs and modals keeps the pages, with each page's model on back, a
  history-aware back on the web, and a back the router refuses putting the page back. Design and status in
  `docs/design/routing.md`; the guide's Routing page shows it in a live showcase. Apps that don't import it don't
  change, and `ember-nativescript/application` is unchanged.
- With ember-source 7.5, every screen failed to draw with "into.replaceChildren is not a function": 7.5's
  `renderComponent` clears the element it renders into with `replaceChildren()`, which the native elements didn't
  have. They have it now. CI also runs the suite against the latest stable Ember, not only the oldest one supported,
  the beta and the alpha.
- On a phone, a screen with a `<tabView>` failed to draw with NativeScript's "TabViewItem must have a view": Glimmer
  puts an element in its parent before the element's children exist, so each `<tabViewItem>` reached the TabView
  before its content was in it. An item now goes into the TabView when its view does. The tests' views refuse a
  view-less item as NativeScript does. Plugins can ask the same for their own items with `required: true` on a
  `childSlot`.
- On a phone, `<NativeFrame>` threw "`<frame>` isn't a frame, so it can't show screens": the NativeScript adapter never
  said what a frame's screens go into (`frameHost`); only the tests' adapter and the browser's did.
- When the first screen fails to draw, `createNativeApp` logs the error itself. Under `ns run` only Ember's "While
  rendering" reached the terminal, and the app stayed on the dev session's card with no cause.
- Troubleshooting: the dev session's card that never goes away, and `Intl is not defined`.

## 0.3.1 and template 9.2.1

Upgrading from 0.3.0: nothing to change; bump `ember-nativescript` to `^0.3.1`.

- Under `ns run`, code that read `__WEB__` threw `ReferenceError: __WEB__ is not defined` as it loaded on the phone:
  `emberConfig` set it with Vite's `define`, which Vite applies in builds but leaves to its browser client in
  development. `emberConfig` now also writes `false` into the modules the dev server serves.
- The template, the examples and the docs use Ember's built-in template keywords (`on`, `fn`, `hash`, `array`, `eq`,
  `not` and the other comparisons) without importing them from `@ember/modifier` or `@ember/helper`. Apps don't need to
  change: an explicit import still works.

## 0.3.0 and template 9.2.0

Upgrading from 0.2: nothing to change. The template only moves to `^0.3.0`; in an app made from it, bump
`ember-nativescript` the same way.

- **With Ember's router (opt-in, experimental):** `ember-nativescript/application` boots a full Ember Application,
  with a router, routes, `model()` hooks and controllers, and shows each route as a native screen: a transition pushes
  a page with the route's template, given `@model` and `@controller`, and the system's back takes the router back.
  `createNativeApplication` on a phone, `createWebApplication` in a browser (with the router's URLs), and
  `startApplication` from `ember-nativescript/application/testing` in tests. Apps that don't import it don't change.
- In the browser, `NativeList` recycles its cells as ListView does: only the rows on screen exist, rows of any height
  are measured as they show, and the list keeps what's on screen in place when rows above it change height.

## 0.2.0 and template 9.1.0

Upgrading an app from 0.1: nothing to change for the phone. For the browser, copy `index.html`, `vite.web.config.mts`
and `src/main.web.ts` from the template, and add its `web` and `build:web` scripts.

- **In a browser (experimental):** `ember-nativescript/web` and `ember-nativescript/vite-web` run the same app on HTML
  elements. A routes table gives screens URLs; the browser's back and forward move between screens and close modals,
  and a link opens its screen over the first one. The template gets `npm run web` and `npm run build:web`.
- `web` is a platform: `web:` attributes, `<Web>`, `isWeb()`, and `__WEB__` (false in the NativeScript bundles and
  in tests).

## Template 9.0.2

- With pnpm, the app quit at launch under `ns run`: @nativescript/vite serves packages from `node_modules/<name>`, and
  pnpm doesn't put a dependency's own dependencies there, so source-map-js (loaded by core's inspector) and
  decorator-transforms (what `@tracked` compiles to) answered 404. The template sets `shamefullyHoist: true`, a flat
  node_modules like npm's. npm installs were not affected. The package itself is unchanged (still 0.1.2).

## 0.1.2

0.1.1 was never published; this is everything since 0.1.0.

- `ember-nativescript/testing`: `startApp()` runs an app's screens in Node on fake views, with `tap`, `type`, `fire`,
  `tapRow`, `back`, `find` and `findAll`, and lays out lists after each step so their rows are on screen.
- `ember-nativescript/vitest`: `emberTestConfig()`, Vitest with .gts, decorators and a stub for @nativescript/core
  (including an in-memory `ApplicationSettings`).
- `ember-nativescript/vite`: `emberConfig()`, NativeScript's Vite config with .gts, and Ember kept out of the HMR
  vendor bundle so `ns run` works.
- `{{nativeView}}` waits for the view's `loaded` when its native view doesn't exist yet (a page being navigated to):
  core's animations read `nativeView.layer` and failed there. A callback that throws is logged, and the rest of the
  template still renders; before, the modifiers after it (a button's `{{on 'tap'}}`) never installed.
- `{{nativeView}}` types the view as NativeScript's `View` on tags HTML also has (`label`, `button`…).
- A page whose `<actionBar>` goes away gets a blank one; NativeScript throws on `actionBar = null`.
- The template is published as `ember-nativescript-template` 9.0.1 (its version follows NativeScript's major, which
  `ns create` asks for): `ns create my-app --template ember-nativescript-template` makes a to-do app with a list, a
  service, navigation, Glint and tests.
- The template lets pnpm run the install scripts NativeScript needs with `allowBuilds` (pnpm 11 and later) as well as
  `onlyBuiltDependencies` (pnpm 10); pnpm 12 stopped `ns create` with ERR_PNPM_IGNORED_BUILDS. Template 9.0.0 shipped
  without it.
- The template and demos use the 9.1 runtimes (`@nativescript/ios` 9.1.1 has the module loader HMR needs) and
  `@valor/nativescript-websockets`, which HMR imports.
