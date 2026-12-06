# Status and known gaps

ember-nativescript is at 0.2. The package and the template are published, and the API may still change.

## Proven

- Ember 7.4 and Glimmer render, update and tear down a non-DOM tree through public API only.
- .gts components compile with vite-plugin-ember-gts for the tests, the package and the NativeScript bundle.
- `vite build` with @nativescript/vite produces Android and iOS bundles.
- The packed package installed into a clean copy of the template builds for both platforms and passes Glint, which
  catches wrong attributes there.
- `ns create --template` with the template, then its tests and both bundles, with the NativeScript CLI 9.1.
- In a browser, through the [web adapter](/guide/web): the template and the demo in Chromium emulating an iPhone,
  with typing, navigation, the browser's back and forward, deep links after a reload, modals, tabs and a 360-row list.
- On an iPhone, under `ns run ios`: Pace's home screen with Core Animation, taps, navigation with a transition, and
  MapKit drawing a route; an error in a `{{nativeView}}` callback reaching the terminal while the screen keeps
  working.

## Not verified yet

- **Android**: neither the demo nor Pace has run on an emulator or a device.
- **A release build** (`ns build --release`), and startup time and binary size on a device.
- **Modals on a device**, including the result on a swipe-down dismissal, and a Frame inside a TabView showing its
  first page.
- **The adapter's less common paths**: a CSS string assigned to `style`, the slot setters (`actionItems` rebuilt,
  `spans` spliced), and child order on every layout.
- **NativeList with a thousand rows on a device**: that a cell updated as it's recycled is measured with its new
  content, and how scrolling feels.
- **`{{bind}}` on a device**: that the cursor stays put while typing.
- **On the iPhone**: the GPS in Pace, haptics, and the template app.
- **The web adapter** in Safari, iOS's browser and Firefox, and with thousands of rows.
- **[With Ember's router](/guide/application)** on a device: its bundles build for iOS and Android and its tests
  run in Node without `window` or `document`, but the Application hasn't booted under NativeScript's runtime.

## Known gaps

- Text outside a text view (between two buttons) has nowhere to go. It's dropped and recorded in
  `document.droppedText`.
- Triple curlies, `htmlSafe` HTML, SVG and MathML fail loudly: there is no HTML to parse. So does a view inside an
  element that has no view (a `<div>` around a `<label>`).
- Lists: pull to refresh, sections with sticky headers and `CollectionView` aren't wrapped. They are plugins, which
  [`registerElement`](/guide/plugins) reaches. Cells the list drops without reusing (Android does when the list is
  replaced) keep their render until the list is destroyed.
- `ScrollView` and `Page` hold one child; several children there keep the last one on a device.
- HMR keeps no state, and there is no error overlay on the device.
- CSS is NativeScript's subset.
- Glint: see [rough edges](/guide/types#rough-edges).
- In the browser: DockLayout is approximated, pan and pinch don't fire, and native code needs
  a `__WEB__` branch. See [In a browser](/guide/web#not-there-yet).
