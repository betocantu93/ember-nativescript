# What it is

ember-nativescript renders Ember components into real native views on iOS and Android, through
[NativeScript](https://nativescript.org), the way NativeScript-Vue and React NativeScript do for their frameworks.

There is no WebView. Ember 7.4's public `renderComponent` takes the document it builds with. ember-nativescript hands
it a small DOM whose elements are NativeScript views, and that is enough for Glimmer to build, update and tear down a
native tree. A `<button>` in your template is a `UIButton` on iOS and an `android.widget.Button` on Android.

What you write is a normal Ember app, minus the browser:

- **.gts components** with `@tracked` state, `{{on}}`, `{{#each}}`, `{{#if}}`, helpers and modifiers. `on`, `fn`,
  `hash`, `array`, `eq`, `not` and the other comparisons are Ember's built-in keywords: no import needed.
- **Services** with `@service`, and `getOwner(this)`.
- **NativeScript's views** as lowercase tags (`<stackLayout>`, `<gridLayout>`, `<label>`, `<textField>`…), with
  NativeScript's properties and events.
- **NativeScript's CSS**, a subset of the web's.
- **The platform's APIs** from JavaScript: UIKit, MapKit, CoreLocation and the Android SDK are reachable directly, as
  in any NativeScript app.

What you don't get: HTML elements, and anything that needs a browser's `window` or `document`.

## Two ways to build an app

You choose how the app moves between screens, and both are supported:

- **Screens:** a screen is a component, and you open it with the [navigator](/guide/navigation):
  `nav.navigate(Todo, { args: { todo } })`. As in NativeScript-Vue. The template starts this way.
- **Routes (opt-in):** a full Ember Application, with the [router](/guide/application), routes, `model()` hooks and
  controllers. Each route is a screen: `router.transitionTo('todos.todo', 42)`. As in an Ember web app.

Either way each screen is a native page, the system's back pops it, and the views, lists, services, tests and the
browser version are the same. [Two ways: screens or routes](/guide/two-ways) compares them and helps you choose.

The same app also runs [in a browser](/guide/web), experimentally: a web adapter draws the views with HTML elements and
gives each screen a URL. It's for links, demos and previews, not for building a website.

## How it compares

|                | ember-nativescript | Capacitor or Cordova | React Native           |
| -------------- | ------------------ | -------------------- | ---------------------- |
| UI             | native views       | a WebView            | native views           |
| Your framework | Ember              | any web framework    | React                  |
| Native APIs    | directly from JS   | through plugins      | through native modules |

Against NativeScript-Vue, feature by feature: [Compared with NativeScript-Vue](/guide/vs-nativescript-vue).

## Status

Early (0.3). Everything is tested in Node against an in-memory toolkit, typechecked against @nativescript/core, and
bundles for both platforms. On iOS it runs, on the simulator and on an iPhone (see [Pace](/guide/pace)). Android
hasn't run yet, nor a release build. [Status and known gaps](/guide/status) has the details.
