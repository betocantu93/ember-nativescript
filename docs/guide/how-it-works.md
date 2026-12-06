# How it works

## A DOM made of native views

Ember 7.4's public `renderComponent` takes the element to render into, and builds with that element's document.
ember-nativescript gives it a small DOM, `NativeDocument`, whose elements mirror themselves onto views through an
adapter:

```
Glimmer ──▶ NativeDocument / NativeElement ──▶ NativeAdapter ──▶ @nativescript/core views
                                          └──▶ FakeAdapter   ──▶ in-memory views (tests)
```

- `createElement('label')` makes a `Label`; `insertBefore` adds a child view, or fills a property
  ([slots](/guide/elements#children-that-go-into-a-property)).
- `setAttribute` sets a property. A dynamic attribute is set as a property when the element has one of that name, and
  ember-nativescript passes the value through untouched, so arrays, dates and objects reach the view.
- `addEventListener` (from `{{on}}`) listens to the view's NativeScript event.
- Text nodes become a view's `text`.

The adapter is an interface (`NativeAdapter`), so the same templates render into fake views in Node for
[tests](/guide/testing).

## What Glimmer needs from the DOM

Recorded by `tests/dom-usage.test.ts` while components render, update, navigate and are destroyed:

- `document.createElement`, `createTextNode`, `createComment`
- `insertBefore`, `removeChild`, on elements and fragments
- `setAttribute`, and `removeAttribute` when an attribute goes away
- `addEventListener`, `removeEventListener`, from `{{on}}`
- `nodeValue =` on text nodes, for dynamic text
- `innerHTML = ''` on the root, once, from `renderComponent`
- `tagName`, `id`, `classList`, read by the development build of `{{on}}` for its error messages
- the tree fields: `parentNode`, `firstChild`, `lastChild`, `nextSibling`, `previousSibling`, `nodeType`,
  `namespaceURI`

`renderComponent` checks `into instanceof Element`. There is no global `Element` on a device, so the shim's element
class stands in for it.

## The app around it

- **The owner** (`createOwner`) is enough of Ember's for `@service` and `getOwner`, without `@ember/application`: no
  router, no classic container.
- **The navigator** renders each screen into a `page` with `renderNative`, shows it in a NativeScript `Frame`, and
  destroys the render when the page leaves going back.
- **With routes** (`ember-nativescript/application`, opt-in), a real Ember Application boots as FastBoot boots one,
  without rendering (`shouldRender: false`, location `none`): the router runs and Ember's renderer doesn't. On each
  `routeDidChange` the leaf route's template goes to the navigator as a screen, with `@model` and `@controller`; when a
  page leaves by a back, the router transitions to the URL of the page now on top. See
  [With Ember's router](/guide/application).
- **NativeList** gives each ListView cell a render root of its own and updates its tracked `@item` when the cell is
  recycled.

## The build

`.gts` files compile with vite-plugin-ember-gts, in @nativescript/vite's config. Under `ns run`, @nativescript/vite
pre-bundles dependencies with esbuild, without Vite's plugins; Ember's packages can't go there, because `@ember/*` and
`@glimmer/*` only resolve through the plugin. `emberConfig` keeps them out, and the dev server serves them module by
module.

## The source

```
src/
  adapter.ts               the interface a toolkit implements
  dom.ts                   the DOM Glimmer needs, mirrored onto views through an adapter
  elements.ts              which children go into a property of their parent
  render.ts                renderNative(): renderComponent into a root view
  navigator.ts             screens and modals
  frame-host.ts            a NativeScript Frame as the navigator's host
  owner.ts                 an owner for @service and getOwner
  nativescript-app.ts      createNativeApp()
  list.ts                  rows for a ListView, one render per cell
  bind.ts, native-view.ts  the {{bind}} and {{nativeView}} modifiers
  nativescript-adapter.ts  the real adapter on @nativescript/core
  fake-adapter.ts          in-memory views and frame for tests
  testing.ts, vitest.ts    startApp(), and the Vitest config with the core stub
types/glint.d.ts           Glint types for native tags, attributes and events
components/                NativeList, NativeFrame, IOS and Android
```
