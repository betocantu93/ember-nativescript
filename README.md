# ember-nativescript

Ember components that render real native views on iOS and Android, through NativeScript, the way NativeScript-Vue
and React NativeScript do. No WebView: Ember 7.4's public `renderComponent` takes the document to build with, so a
small DOM whose elements are NativeScript views is enough for Glimmer to build, update and tear down a native tree.

```gts
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import { bind, type Navigator } from 'ember-nativescript';

export default class Home extends Component<{ Args: { nav: Navigator } }> {
  @tracked name = 'Ember';

  about = () => this.args.nav.navigate(About, { args: { name: this.name } });

  <template>
    <actionBar title='Hello' />
    <stackLayout padding='16'>
      <label text='Hello, {{this.name}}' class='title' />
      <textField hint='Your name' {{bind this 'name'}} />
      <button {{on 'tap' this.about}}>About</button>
    </stackLayout>
  </template>
}
```

**Docs:** https://betocantu93.github.io/ember-nativescript/

**Status:** early (0.2). Everything below is tested in Node against an in-memory toolkit, typechecked against
@nativescript/core, and bundles for both platforms with @nativescript/vite. On iOS it runs: the demo on the simulator,
and Pace (`run/`: MapKit, the GPS, animations, navigation) on an iPhone. Android hasn't run yet, nor a release build;
see [Proven and unverified](#proven-and-unverified).

**Screens or routes, your choice:** open screens with a navigator (`createNativeApp`, as in NativeScript-Vue), or
boot a full Ember Application with its router, routes and `model()` hooks (`createNativeApplication` from
`ember-nativescript/application`, opt-in and experimental), and each route is a native screen. Same views, same back,
same tests. See [Two ways](https://betocantu93.github.io/ember-nativescript/guide/two-ways).

**In a browser, too (experimental):** the same screens on HTML elements, each at its own URL, with the browser's back
button as back: `npm run web` in an app from the template. For links, demos and previews; native code needs a
`__WEB__` branch. See [In a browser](https://betocantu93.github.io/ember-nativescript/guide/web).

## Start an app

```bash
ns create my-app --template ember-nativescript-template
```

```bash
cd my-app && ns run ios
```

The template is a small to-do app: three screens as .gts components, a recycling list, a service kept with
ApplicationSettings, Glint, and tests that run in Node (`npm test`). `ns create` gives it the app id you pass with
`--appid` and NativeScript's default App_Resources. Don't name the app's folder `app`: NativeScript names the iOS binary
after it, and the app's JavaScript goes in an `app` folder inside the bundle, so Xcode fails with "Multiple commands
produce …/app.app/app".

An app is a first screen and its services:

```ts
// src/app.ts
import { createNativeApp } from 'ember-nativescript';
import Home from './components/Home.gts';
import Session from './services/session.ts';

createNativeApp({ main: Home, services: { session: Session } });
```

```ts
// vite.config.mts
import { defineConfig } from 'vite';
import { emberConfig } from 'ember-nativescript/vite';

export default defineConfig(({ mode }) => emberConfig({ mode }));
```

`emberConfig` is NativeScript's TypeScript config with vite-plugin-ember-gts, and keeps Ember out of the vendor bundle
that `ns run` (HMR) pre-bundles with esbuild: ember-source has no root entry, and `@ember/*` and `@glimmer/*` only
resolve through the plugin, so Ember and the packages that build on it are served module by module instead.

`createNativeApp` makes an owner, a NativeScript `Frame` and a `Navigator`, registers the navigator as the
`navigator` service, and shows `main` as the first screen. Services are singletons looked up lazily, as in an Ember
app; `modules` takes an `import.meta.glob('./services/**/*.ts', { eager: true })` instead.

## Templates

### Elements and properties

Every NativeScript core view is a tag: `stackLayout`, `gridLayout`, `flexboxLayout`, `label`, `textField`, `image`,
`listView`, `datePicker`, `webView`, `tabView`… A dynamic value reaches the view as it is: `items={{this.colors}}`
gives a ListPicker the array, `date={{this.when}}` a DatePicker the `Date`. A static attribute is a string, as
NativeScript's XML gives it, and the property converts it: `isEnabled='false'`, `columns='*, auto'`, `color='red'`.
Dotted names set a nested property (`ios.position='right'`).

### Types for every tag (Glint)

```ts
// src/types.d.ts
import 'ember-nativescript/glint';
```

Attributes are typed from @nativescript/core's own classes, so the checker knows every settable property of every
view, and what a static string may say:

```gts
<listPicker items={{1}} />          {{! error: any[] | ItemsSource expected }}
<button isEnabled='maybe' />        {{! error: boolean | 'true' | 'false' expected }}
<stackLayout notAProperty='x' />    {{! error: not a property of StackLayout }}
<button {{on 'tap' this.onTap}} />  {{! onTap gets TapGestureEventData & { currentTarget } }}
```

Events are typed with their real data (`textChange` has a string `value`, `swipe` a `direction`, `itemTap` an
`index`), and `event.currentTarget` is the element, at runtime too. `{{bind}}` checks the field exists, and
`{{nativeView}}` hands over the view typed by tag. A plugin's view is added with
`declare module 'ember-nativescript/glint' { interface NativeElementTagNameMap { pager: Pager } }`.

### Two-way binding

```gts
<textField {{bind this 'name'}} />
<switch {{bind this.settings 'notifications'}} />
<slider {{bind this 'volume'}} />
<datePicker {{bind this 'when'}} />
```

Like `v-model`: the view follows the tracked field, and the field follows the user (`textChange`, `checkedChange`,
`valueChange`…). `property=` picks another property.

### The native view

```gts
<stackLayout {{nativeView this.fadeIn}} />
```

```ts
fadeIn = (view: StackLayout) => {
  view.opacity = 0;
  view.animate({ opacity: 1, duration: 300 });
};
```

For animations, focus, scrolling to a position, a plugin's API. The function runs once the native view exists: on a
page that is still being navigated to, that's at the view's `loaded`, so core's animations don't read an undefined
`nativeView`. If it returns another function, that runs when the element goes away. If it throws, the error is logged
and the rest of the template still renders, its `{{on}}` handlers included.

### Platforms

`ios:text='Tap'` and `android:text='Press'` set a property on one platform only. `<IOS>…</IOS>` and
`<Android>…</Android>` render their block on one platform only. In code, `isIOS()`, `isAndroid()` and `platform()`.

### Children that go into a property

Some NativeScript views take children as properties rather than as child views. ember-nativescript does what
NativeScript's XML builder does:

```gts
<actionBar title='Contacts'>
  <navigationButton text='Back' {{on 'tap' @nav.back}} />
  {{#if this.editing}}<actionItem text='Done' ios.position='right' {{on 'tap' this.done}} />{{/if}}
</actionBar>
<label>
  <formattedString><span text='Bold ' fontWeight='bold' /><span text={{this.rest}} /></formattedString>
</label>
```

| Child                                                            | Goes into                                                                      |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `actionBar` in `page`                                            | `page.actionBar`                                                               |
| `navigationButton` in `actionBar`                                | `actionBar.navigationButton`                                                   |
| `actionItem` in `actionBar`                                      | `actionBar.actionItems`, in template order (`{{#if}}` and `{{#each}}` keep it) |
| a view in `actionItem`                                           | `actionItem.actionView`                                                        |
| `formattedString` in `label`, `button`, `textField`, `textView`  | `formattedText`                                                                |
| `span` in `formattedString`                                      | `spans`                                                                        |
| `segmentedBarItem` in `segmentedBar`, `tabViewItem` in `tabView` | `items`                                                                        |
| a view in `tabViewItem`                                          | `tabViewItem.view`                                                             |

A plugin's view is registered with the same rules:

```ts
import { registerElement } from 'ember-nativescript';
registerElement('pager', () => new Pager(), { childSlot: { property: 'items', list: true } });
```

## Screens and modals

Every screen gets the navigator as `@nav`; any component can also inject it with `@service navigator`.

```ts
nav.navigate(Details, { args: { id: 7 }, name: 'details' }); // push
nav.navigate(Inbox, { clearHistory: true }); // after login: nothing to go back to
nav.navigate(Splash, { backstackVisible: false }); // skipped by back
nav.back();
const name = await nav.showModal<string>(Rename, { args: { name } }); // undefined when dismissed
```

- Options are NativeScript's: `animated`, `transition`, `clearHistory`, `backstackVisible`; modals take
  `fullscreen`, `animated`, `stretched`.
- A screen is destroyed when its page leaves the Frame going back (`navigatedFrom` with `isBackNavigation`),
  whatever started the back: `nav.back()`, Android's back button or iOS's swipe. Screens the Frame drops without a
  back (`clearHistory`, `backstackVisible: false`) are destroyed once the next page has arrived.
- A modal gets `@closeModal`; `showModal` resolves with what it is called with, or `undefined` when the user
  dismisses it. Its render is destroyed when it closes.
- `nav.depth`, `nav.current` (the screen's name) and `nav.modals` are tracked.

### A frame per tab

```gts
<tabView>
  <tabViewItem title='Feed'><NativeFrame @main={{Feed}} /></tabViewItem>
  <tabViewItem title='Contacts'><NativeFrame @main={{Contacts}} /></tabViewItem>
</tabView>
```

Each `NativeFrame` has a navigator of its own, given to its screens as `@nav`, so each tab keeps its own history.
Destroying the frame destroys its screens.

## Long lists

`{{#each}}` builds a view for every row, which is fine for a screenful and not for a thousand. NativeScript's
`ListView` keeps only the cells on screen: when one scrolls away, the list hands its container back to show another
row, and asks for it in an `itemLoading` event right before measuring it. `NativeList` drives that from Ember:

```gts
<NativeList @items={{this.contacts}} @row={{ContactRow}} @onItemTap={{this.open}} @onLoadMore={{this.fetchMore}} />
```

- Each cell is a render root of its own: `@row` is rendered once into the container the list made, with `@item` and
  `@index` read from tracked state.
- When the list recycles the container, only that state changes, and Glimmer updates the cell in place inside a run
  loop, so it is done before the list measures it. No views are made while scrolling.
- `@items` changing (a new array, or a tracked array whose items change) sets the row count and refreshes the list.
- `@onItemTap` gets the item and its index; `@onLoadMore` fires when the last row is shown.
- Destroying the list destroys every cell's render and its listeners.

Rows of several kinds take one component per kind and a function that picks it; they map to ListView's
`itemTemplates` and `itemTemplateSelector`, so a cell is only reused for a row of its kind:

```gts
<NativeList @items={{this.entries}} @rows={{hash header=DayHeader post=PostRow}} @rowKind={{this.kindOf}} />
```

The row shouldn't keep state about its item, since the same row object shows other items as cells are recycled:
anything per item belongs on the item. `components/Contacts.gts` is a thousand contacts with a star each and
`components/Feed.gts` an endless feed of day headers and posts; `tests/list.test.ts` scrolls them through a fake list
that recycles the way ListView does.

## Tests without a phone

An app's screens run in Node: they render into fake views that keep their properties, children and listeners, in a
fake Frame that navigates as NativeScript's does.

```ts
import { startApp } from 'ember-nativescript/testing';

const app = await startApp(Home, { services: { todos: Todos } });
await app.type('#draft', 'Buy milk');
await app.tap('#add');
expect(app.findAll('.todo-title')[0]!.text).toBe('Buy milk');

await app.tapRow('#list', 0);
expect(app.find('#title').text).toBe('Buy milk');
await app.back();
```

```ts
// vitest.config.mts
import { defineConfig } from 'vitest/config';
import { emberTestConfig } from 'ember-nativescript/vitest';

export default defineConfig(emberTestConfig());
```

- `find` and `findAll` take `#id`, `.class` or a tag; a miss throws with the screen printed as XML (`app.page.toXML()`).
- `tap`, `type`, `fire`, `tapRow` and `back` wait for Ember to re-render, then lay out the screen's lists as the
  phone's next frame would, so the rows that fit are on screen.
- `emberTestConfig` compiles .gts and decorators, and stands a stub in for @nativescript/core: its views, `isIOS`,
  `Application`, and an in-memory `ApplicationSettings`. Native code (animations, the GPS, a plugin's view) doesn't run
  in Node; stub it with `vi.mock`. `{{nativeView}}` callbacks get the fake view.

## Compared with NativeScript-Vue

From NativeScript-Vue 3's features as commonly documented; not re-checked against its current documentation.

|                                     | NativeScript-Vue 3                      | ember-nativescript                                                   |
| ----------------------------------- | --------------------------------------- | -------------------------------------------------------------------- |
| Core views, ActionBar, spans, tabs  | yes                                     | yes                                                                  |
| Plugin views                        | `registerElement`                       | `registerElement`, plus a Glint type in one line                     |
| Template type checking              | Volar                                   | Glint: every attribute typed from @nativescript/core, and event data |
| Navigation, modals with a result    | `$navigateTo`, `$showModal`             | `nav.navigate`, `nav.showModal`, kept in sync with the system back   |
| A frame per tab                     | `<Frame>`                               | `<NativeFrame>`                                                      |
| Two-way binding                     | `v-model`                               | `{{bind}}`, with the field checked by Glint                          |
| Platform blocks                     | `<ios>`, `<android>`, `ios:` attributes | `<IOS>`, `<Android>`, `ios:` attributes                              |
| Recycling list, several row kinds   | `<ListView>` with `v-template` and `if` | `NativeList` with `@rows` and `@rowKind`                             |
| Dependency injection                | `provide`/`inject`, plugins             | services and `@service`, as in any Ember app                         |
| Tests without a device              | —                                       | `startApp` in Node: tap, type, navigate, lists; the tree as XML      |
| HMR that keeps state                | yes                                     | no                                                                   |
| Runs on devices, community, plugins | years of it                             | runs on an iPhone; Android and community plugins untried             |

## Layout

```
  src/
    adapter.ts               the interface a toolkit implements (create a view, set a property, fill a slot, listen…)
    dom.ts                   the DOM Glimmer needs, mirrored onto views through an adapter
    elements.ts              which children go into a property of their parent (page.actionBar, label.formattedText)
    render.ts                renderNative(): renderComponent into a root view
    navigator.ts             screens and modals, the way NativeScript-Vue's navigateTo and showModal work
    frame-host.ts            a NativeScript Frame as the navigator's host
    owner.ts                 an owner for @service and getOwner, without @ember/application
    platform.ts              isIOS(), isAndroid()
    nativescript-app.ts      createNativeApp(): owner, Frame, navigator service, first screen
    list.ts                  rows for a ListView: one render per cell, updated in place when the cell is recycled
    bind.ts, native-view.ts  the {{bind}} and {{nativeView}} modifiers
    modifier.ts              a modifier from a function, on Ember's public modifier manager API
    fake-adapter.ts          in-memory views and frame for tests in Node; prints the tree as XML
    testing.ts               startApp(): an app on the fake views, with tap, type, back and lists laid out
    testing-core.ts, vitest.ts  the @nativescript/core stub, and the Vitest config that uses it
    nativescript-adapter.ts  the real adapter on @nativescript/core (typechecked, not run here)
  types/glint.d.ts           Glint types for native tags, attributes and events
  components/                NativeList, NativeFrame, Platform (the package); the rest are the demo's screens
  template/                  the starter app published as ember-nativescript-template (its tests run in pnpm test)
  tests/                     vitest against the fake adapter; tests/types is checked by Glint
  demo/                      the demo on @nativescript/vite, booting components/Home.gts
  run/                       Pace, a running app: MapKit, GPS, haptics and animations from JavaScript (see run/README.md)
```

## Develop

```bash
pnpm install
```

```bash
pnpm test
```

```bash
pnpm typecheck
```

```bash
pnpm build
```

The tests render the .gts components (compiled by vite-plugin-ember-gts) into the fake adapter and assert the
native tree itself: the XML it would be in a NativeScript page, taps and typing through native-style events, slots,
navigation with the system back, modals, lists recycling, and that destroying a render leaves no views and no
listeners behind. They run in Node with no `window` or `document` global, which is also the situation on a device.
`pnpm typecheck` runs Glint, including `tests/types/elements.gts`, which checks what the native types accept and
refuse. `pnpm build` writes `dist/` (JavaScript, declarations, the Glint types).

`pnpm test` also runs the template's tests against this source, and `pnpm typecheck` checks the template, so a
change that breaks a new app fails here.

To publish a version, raise `version` in the root package.json and the `ember-nativescript` range in
`template/package.json`, add it to CHANGELOG.md, then publish the package before the template, which depends on it. The
template's own version follows NativeScript's major (9.x), as NativeScript's templates do: `ns create --template` without
a version asks for `^<CLI major>.0.0`.

```bash
npm publish
```

```bash
cd template && npm publish
```

`pnpm build:android` and `pnpm build:ios` bundle the demo app in `demo/`, `pnpm build:run:android` and
`pnpm build:run:ios` the running app in `run/`. Running them needs the platform SDKs; `demo/` also needs the native
resources, as in [Start an app](#start-an-app).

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

## Known gaps

- Text outside a text view (between two buttons) has nowhere to go. It is dropped and recorded in
  `document.droppedText`; a lint rule could catch it at build time.
- Triple-curlies and `htmlSafe` HTML, SVG and MathML fail loudly: there is no HTML to parse. A view inside an element
  that has no view (a `<div>` around a `<label>`) too.
- Glint types: a static attribute is accepted as any string where the property is a string or a color; `scroll`,
  `submit`, `focus` and `blur` keep HTML's event types; `label`, `button`, `span`, `progress` and `frame` are typed
  as HTML elements for modifiers (their attributes are NativeScript's).
- Lists: pull to refresh, sections with sticky headers and `CollectionView` aren't wrapped (they are plugins, which
  `registerElement` reaches). Cells the list drops without reusing (Android does when the list is replaced) keep their
  render until the list is destroyed.
- `ScrollView`/`Page` hold one child; the adapter replaces `content`. Several children there are an error in the fake
  adapter and silently keep the last one on a device.
- HMR keeps no state, and there is no error overlay on the device.
- CSS is NativeScript's subset; styles are NativeScript's, not a web app's.

## Proven and unverified

Proven here: Ember 7.4 and Glimmer render, update and tear down a non-DOM tree through public API only; .gts
components compile with vite-plugin-ember-gts for the tests, the package and the NativeScript bundle; `vite build`
with @nativescript/vite produces Android and iOS bundles; the packed tarball installed into a clean copy of the
template builds for both platforms and passes Glint, which catches wrong attributes there.

Run on a device: Pace (`run/`) on an iPhone, under `ns run ios` with HMR: its home screen with Core Animation, taps,
navigation with a transition to the run screen, and MapKit drawing a route; an error in a `{{nativeView}}` callback
reaching the terminal while the screen keeps working. `ns create --template` with the packed template, then its tests
and both bundles, on Linux with the NativeScript CLI 9.1.2.

Not verified:

- Android: neither the demo nor Pace has run on an emulator or a device.
- A release build (`ns build --release`), and startup time and binary size on a device.
- Modals on a device, including `closeCallback` firing once on a swipe-down dismissal, and a Frame inside a TabView
  showing its first page.
- The NativeScript adapter's less common paths: assigning a CSS string to `style`, the slot setters (`actionItems`
  rebuilt through `addItem`/`removeItem`, `spans` spliced), and `insertChild` order on every layout.
- `NativeList` with a thousand rows on a device: that a cell updated in `itemLoading` is measured with its new
  content, and how scrolling feels.
- `{{bind}}` on a device: that setting `text` only when it differs keeps the cursor where it is while typing.
- On the iPhone, still: the GPS in Pace, the countdown since `{{nativeView}}` waits for `loaded`, haptics, and the
  template app itself.
