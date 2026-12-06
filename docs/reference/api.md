# API

## `ember-nativescript`

### Starting an app

| Export                                                  |                                                                                                                                               |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `createNativeApp({ main, args?, services?, modules? })` | starts the app: owner, Frame, the `navigator` service, the first screen. Returns `{ owner, navigator }`                                       |
| `Navigator`                                             | `navigate`, `back`, `showModal`, `closeModal`; tracked `depth`, `current`, `modals`, `canGoBack`. See [Screens and modals](/guide/navigation) |
| `createOwner({ services?, modules? })`                  | an owner for `@service` and `getOwner`, without `@ember/application`                                                                          |

Types: `NativeAppOptions`, `NativeApp`, `NavigateOptions`, `ModalOptions`, `CreateOwnerOptions`, `NativeOwner`,
`ServiceEntry`.

### Components

| Export                  |                                                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `NativeList`            | a recycling `ListView`: `@items`, `@row` or `@rows` with `@rowKind`, `@onItemTap`, `@onLoadMore`. See [Long lists](/guide/lists)         |
| `NativeFrame`           | a Frame with a navigator of its own: `@main`, `@args`, `@name`, `@onNavigator`. See [A frame per tab](/guide/navigation#a-frame-per-tab) |
| `IOS`, `Android`, `Web` | render their block on one platform. See [Platforms](/guide/platforms)                                                                    |

### Modifiers

| Export         |                                                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------- |
| `bind`         | `{{bind target 'field' property?=}}`: two-way binding. See [bind](/guide/modifiers#two-way-binding) |
| `nativeView`   | `{{nativeView fn}}`: hands the view to `fn` once it exists; a returned function runs on teardown    |
| `modifier(fn)` | a function-based modifier, on Ember's public modifier manager API                                   |

### Platforms

| Export                              |                                                                     |
| ----------------------------------- | ------------------------------------------------------------------- |
| `isIOS()`, `isAndroid()`, `isWeb()` | which platform the app runs on                                      |
| `platform()`                        | `'ios'`, `'android'`, `'web'`, or `undefined` before the app starts |

### Elements

| Export                                      |                                                                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `registerElement(tag, create, definition?)` | adds a plugin's view as a tag. `definition.childSlot` says which property children go into. See [Plugins](/guide/plugins) |
| `defineElement(tag, definition)`            | the slot rules alone: `childSlot`, and `slotIn` for where this tag goes inside a given parent                             |

Types: `ElementDefinition`, `Slot` (`{ property, list? }`).

### Lower level

| Export                                                       |                                                                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `renderNative(component, { document, root, args?, owner? })` | renders a component into a new root view. Returns a `NativeRoot` with `view`, `element` and `destroy()` |
| `createDocument(adapter)`                                    | a `NativeDocument` on an adapter                                                                        |
| `NativeScriptAdapter`                                        | the adapter on @nativescript/core                                                                       |
| `NativeDocument`, `NativeElement`                            | the DOM Glimmer builds with                                                                             |
| `bindListRows`                                               | the cell renders behind `NativeList`                                                                    |
| `FrameNavigationHost`                                        | a NativeScript Frame as a navigator's host                                                              |

Types: `NativeAdapter`, `Listener`, `ListBinding`, `ListOptions`, `FrameHost`, `ShowOptions`, `ListRows`, `NativeRoot`,
and for Glint, `NativeAttributes`, `NativeElementFor`, `NativeElementTagNameMap`, `NativeEvent`.

## `ember-nativescript/application`

Opt-in and experimental. See [With Ember's router](/guide/application).

| Export                                                                         |                                                                                           |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `createNativeApplication({ modules?, Application?, url?, home? })`             | boots the Application on a phone, each route a screen. Returns a promise of a `RoutedApp` |
| `createWebApplication({ modules?, Application?, url?, home?, into?, title? })` | the same in a browser, with the router's URLs                                             |
| `startRoutedApp(document, host, options)`                                      | the lower level both use                                                                  |

`RoutedApp`: `{ app, instance, router, navigator, urls, routed(), destroy() }`. Types: `StartApplicationOptions`,
`WebApplicationOptions`, `RoutedApp`.

## `ember-nativescript/application/testing`

| Export                                                                 |                                                                                                   |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `startApplication({ modules?, Application?, url?, home?, platform? })` | the Application on fake views: `startApp`'s helpers plus `router`, `urls`, `visit(...)`, `back()` |

Types: `ApplicationTestOptions`, `ApplicationTestApp`.

## `ember-nativescript/vite`

| Export                                            |                                                                                                            |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `emberConfig({ mode, projectRoot? }, overrides?)` | @nativescript/vite's TypeScript config, vite-plugin-ember-gts, and Ember kept out of the HMR vendor bundle |
| `emberVendorExcludes(projectRoot)`                | the packages `emberConfig` keeps out of the vendor bundle                                                  |

## `ember-nativescript/glint`

Import it once in a `.d.ts` file for typed tags, attributes and events. Extend `NativeElementTagNameMap` for a plugin's
view. See [Types with Glint](/guide/types).

## `ember-nativescript/testing`

| Export                                                      |                                                                              |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `startApp(main, { args?, services?, modules?, platform? })` | the app on fake views. See [Tests without a phone](/guide/testing)           |
| `FakeView`, `FakeFrame`                                     | the fake views and frame                                                     |
| `FAKE_TAGS`                                                 | tags the fake adapter knows                                                  |
| `FAKE_UNLOADED_TAGS`                                        | tags whose fake views start not loaded, to test code that waits for `loaded` |

Types: `StartAppOptions`, `TestApp`, `Target`.

## `ember-nativescript/vitest`

| Export                        |                                                                     |
| ----------------------------- | ------------------------------------------------------------------- |
| `emberTestConfig(overrides?)` | Vitest with .gts, decorators, Node, and the @nativescript/core stub |

## `ember-nativescript/web`

Experimental. See [In a browser](/guide/web).

| Export                                                                      |                                                                                |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `createWebApp({ main, args?, services?, modules?, routes?, base?, into? })` | the app in a browser; returns `{ owner, navigator, router }`                   |
| `WebRouter`                                                                 | matches paths to routes and screens to paths (`match`, `pathFor`, `titleFor`)  |
| `WebAdapter`, `WebFrameHost`                                                | the views as HTML elements, and a frame's stack kept in step with the history  |
| `emit(view, name, data?)`, `emitLoaded(view)`                               | raise a NativeScript event on a web view, for an element you register yourself |
| `installStyles()`, `WEB_STYLES`                                             | the views' CSS, added once by `createWebApp`                                   |
| `convertNativeScriptCss(css)`                                               | NativeScript's CSS as the browser's                                            |

Types: `WebApp`, `WebAppOptions`, `Routes`, `RouteDefinition`, `RouteParams`.

## `ember-nativescript/vite-web`

| Export                       |                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `emberWebConfig(overrides?)` | .gts, `@nativescript/core` as its browser version, `__WEB__` true, and the app's NativeScript CSS converted |
| `nativeScriptCss()`          | the CSS conversion alone, as a Vite plugin                                                                  |
