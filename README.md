# Ember Native

Can Ember render real native views, the way React Native or NativeScript-Vue do, rather than a WebView? This spike
says yes for the rendering core: Ember 7.4's public `renderComponent` takes the document to build with, so a small
DOM whose elements are native views is enough for Glimmer to build, update and tear down a native tree.

```
  src/
    adapter.ts               the interface a toolkit implements (create a view, set a property, insert, listen…)
    dom.ts                   the DOM Glimmer needs, mirrored onto views through an adapter
    render.ts                renderNative(): renderComponent into a root view
    navigator.ts             a stack of screens, each its own <page>
    list.ts                  rows for a ListView: one render per cell, updated in place when the cell is recycled
    modifier.ts              a modifier from a function, on Ember's public modifier manager API
    fake-adapter.ts          in-memory views for tests in Node; prints the tree as XML
    nativescript-adapter.ts  the real adapter on @nativescript/core (typechecked, not run here)
    index.ts
  components/                Counter, TodoList, Home, Details, NativeList, Contacts (.gts)
  tests/                     vitest, against the fake adapter
  app/                       a NativeScript app on @nativescript/vite that boots Home on a device
```

## Run the tests

```bash
pnpm install
```

```bash
pnpm test
```

```bash
pnpm typecheck
```

The tests render the .gts components (compiled by vite-plugin-ember-gts) into the fake adapter and assert the
native tree itself: the XML it would be in a NativeScript page, taps and typing through native-style events, `{{#if}}`
adding and removing views, keyed `{{#each}}` moving the same view objects when rows reorder, two-screen navigation,
and that destroying a render leaves no views and no listeners behind. They run in Node with no `window` or `document`
global, which is also the situation on a device.

## Build and run the app

The app bundles with Vite here; running it needs a machine with the platform SDKs.

```bash
cd app
```

```bash
npx vite build -- --env.android
```

That writes `.ns-vite-build/` (bundle.mjs with the app and the compiled templates, vendor.mjs with Ember and
@nativescript/core). `-- --env.ios` builds for iOS.

On a Mac with Xcode, or with the Android SDK, install the CLI and add the native resources a new app gets from its
template (this spike doesn't commit them):

```bash
npm install -g nativescript
```

```bash
ns create resources --template @nativescript/template-blank-ts && cp -r resources/App_Resources . && rm -rf resources
```

```bash
ns run ios
```

```bash
ns run android
```

`ns debug ios` / `ns debug android` start the Vite dev server with HMR.

## What Glimmer needs from the DOM

Recorded by `tests/dom-usage.test.ts` while the components render, update, navigate and are destroyed:

- `document.createElement`, `createTextNode`, `createComment`
- `insertBefore`, `removeChild` (on elements and fragments)
- `setAttribute` (and `removeAttribute` when an attribute goes away)
- `addEventListener`, `removeEventListener` (from `{{on}}`)
- `nodeValue =` on text nodes, for dynamic text
- `innerHTML = ''` on the root, once, from `renderComponent`
- `tagName`, `id`, `classList`, read by the development build of `{{on}}` for its error messages
- the tree fields: `parentNode`, `firstChild`, `lastChild`, `nextSibling`, `previousSibling`, `nodeType`,
  `namespaceURI`

A dynamic attribute is set as a property when the element has one of that name (`'id' in element`), so every getter on
the shim's element needs a setter. `renderComponent` checks `into instanceof Element`; there is no global `Element` on
a device, so the shim's element class stands in for it.

## What works, what doesn't

Works, with tests:

- Tracked state, `{{#if}}`, keyed `{{#each}}` (moves reuse views), `{{on}}` with native events (`tap`,
  `textChange` with its `value`), component arguments, two screens with a back button.
- Long lists on a recycling `ListView` (`NativeList`, see below).
- Attributes become view properties as strings, as NativeScript's XML assigns them; `class` and `style` are passed
  through. Grid, dock, absolute and flexbox child properties (`col`, `row`, `dock`…) go through their layout's setter.
- Text inside a label, button or text field becomes its `text`.
- Destroying a screen removes its views and listeners.

Not supported, and failing loudly rather than half-working:

- Triple-curlies and `htmlSafe` HTML (`insertAdjacentHTML`, `innerHTML`): there is no HTML to parse.
- SVG and MathML (namespaced elements and attributes).
- A view inside an element that has no view (a `<div>` around a `<label>`).

Known gaps:

- Text outside a text view (between two buttons) has nowhere to go. It is dropped and recorded in
  `document.droppedText`; a lint rule could catch it at build time.
- Glint: `ember-tsc` accepts the layout tags but types elements, attributes and events as HTML's, so `{{on 'textChange'}}`,
  `isEnabled` and `col` are errors. A native element/attribute/event map for Glint is needed before this is pleasant.
- Lists: `NativeList` covers `ListView` with one kind of row. Several row templates (`itemTemplateSelector`),
  sections, pull to refresh, load-more and `CollectionView` aren't wrapped. Cells the list drops without reusing
  (Android does when the list is replaced) keep their render until the list is destroyed.
- `ScrollView`/`Page` hold one child; the adapter replaces `content`. Several children there are an error in the fake
  adapter and silently keep the last one on a device.
- Gestures beyond events, animations, `ActionBar` and modal pages are not wrapped. They are reachable from the view
  objects (`element.view`), but there are no components or modifiers for them.
- CSS is NativeScript's subset (no grid, no media queries the way the web has them); styles are NativeScript's, not
  the web app's.

## Long lists

`{{#each}}` builds a view for every row, which is fine for a screenful and not for a thousand. NativeScript's
`ListView` keeps only the cells on screen: when one scrolls away, the list hands its container back to show another
row, and asks for it in an `itemLoading` event right before measuring it. `NativeList` drives that from Ember:

```gts
<NativeList @items={{this.contacts}} @row={{ContactRow}} />
```

- Each cell is a render root of its own: `@row` is rendered once into the container the list made, with `@item` and
  `@index` read from tracked state.
- When the list recycles the container, only that state changes, and Glimmer updates the cell in place inside a run
  loop, so it is done before the list measures it. No views are made while scrolling.
- `@items` changing (a new array, or a tracked array whose items change) sets the row count and refreshes the list.
- Destroying the list destroys every cell's render and its listeners.

The row shouldn't keep state about its item, since the same row object shows other items as cells are recycled:
anything per item belongs on the item. `components/Contacts.gts` is a thousand contacts with a star each;
`tests/list.test.ts` scrolls it through a fake list that recycles the way ListView does, and checks that ten rows
render for the whole list, that a recycled cell shows its new row before the list measures it, that a star stays with
its contact rather than its cell, and that taps in a recycled cell reach the contact it shows now.

## Proven and unverified

Proven here: Ember 7.4 and Glimmer render, update and tear down a non-DOM tree through public API only; the shim is
about 360 lines; .gts components compile with vite-plugin-ember-gts both for the tests and for the NativeScript
bundle; `vite build` with @nativescript/vite produces Android and iOS bundles that include the app entry, the compiled
templates and Ember.

Not verified (no Android SDK, emulator, KVM or Xcode in this container):

- Anything on a device or simulator: that the bundle boots, that Ember's runloop and microtasks behave on V8/JSC under
  NativeScript, that `Frame.navigate` before the frame is loaded shows the first page.
- The NativeScript adapter at runtime. It typechecks against @nativescript/core 9.1.4, but string conversion of every
  property (`isEnabled="false"`, `columns="*, auto"`), assigning a CSS string to `style`, and `insertChild` order on
  each layout are assumed from how NativeScript's XML builder does it.
- `NativeList` on a device: that `itemLoading` hands over the template's StackLayout as NativeScript's source says,
  that a cell updated in the event is measured with its new content, and how scrolling a thousand rows feels.
- HMR with `ns debug`, and performance (startup, bundle size on device).

## Estimates

For one developer who knows Ember's renderer and has a Mac with devices:

- **Alpha** (runs on iOS and Android, core views and layouts, navigation with ActionBar and modals, Glint types for native elements, a starter template): about 3–5 weeks.
- **Production quality** (the full view catalogue and gestures, animations, ListView/CollectionView recycling tuned,
  HMR that keeps state, error overlays, device tests in CI, docs, plugins such as camera and storage wrapped as
  services, a story for sharing code and data with an Inertia web app): about 4–6 months, more if it has to track
  Glimmer internals across Ember releases rather than staying on `renderComponent`.
