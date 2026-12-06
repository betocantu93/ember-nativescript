# In a browser

The same app runs in a browser: the same `.gts` screens, services and CSS, with each screen at its own URL. A web
adapter draws NativeScript's views with HTML elements, so a `<label>` is a `<div>`, a `<textField>` an `<input>` and a
`<gridLayout>` a CSS grid. Nothing in your components changes.

It's for sharing a screen as a link, demos, previews and QA without a simulator. It isn't a way to build a website:
the browser shows the phone app, at a phone's width on a desktop.

::: warning Experimental
The web adapter is new and its API may change. It's in ember-nativescript 0.2.0 and the template 9.1.0. Native code
(a plugin's views, UIKit, the Android SDK) has no web version: see [Native code](#native-code).
:::

## Start it

An app made from the template has it set up:

```bash
npm run web
```

```bash
npm run build:web
```

`npm run web` serves the app with Vite and reloads it as you save. `npm run build:web` writes a static site to
`dist-web/`, which any static host serves. For links to a screen (`/todos/4`) to open, the host has to answer every
path with `index.html`, as single-page apps need: on GitHub Pages, a copy of it named `404.html`; on Netlify, a
`/* /index.html 200` rewrite.

Three files do it:

```ts
// src/main.web.ts: the web's app.ts
import './app.css';
import { createWebApp } from 'ember-nativescript/web';
import Home from './components/Home.gts';
import TodoScreen from './components/Todo.gts';
import Todos from './services/todos.ts';

createWebApp({
  main: Home,
  services: { todos: Todos },
  routes: {
    '/': { screen: Home, title: 'To-dos' },
    '/todos/:id': { screen: TodoScreen, args: ({ id }) => ({ id: Number(id) }), title: 'To-do' },
  },
});
```

```ts
// vite.web.config.mts
import { defineConfig } from 'vite';
import { emberWebConfig } from 'ember-nativescript/vite-web';

export default defineConfig(emberWebConfig({ build: { outDir: 'dist-web' } }));
```

```html
<!-- index.html -->
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>To-dos</title>
  </head>
  <body>
    <script type="module" src="/src/main.web.ts"></script>
  </body>
</html>
```

`emberWebConfig()` compiles `.gts`, replaces `@nativescript/core` with a browser version, sets `__WEB__` to `true`
(and `__IOS__`, `__ANDROID__` to `false`), and converts your NativeScript CSS to the browser's. Anything you pass is
merged over it, as Vite's `mergeConfig` does.

## URLs and the back button

Navigation is the same [navigator](/guide/navigation): `@nav.navigate`, `@nav.back`, `@nav.showModal`. The routes
only give screens a URL.

```ts
routes: {
  '/': Home,
  '/todos/:id': { screen: TodoScreen, args: ({ id }) => ({ id: Number(id) }), title: ({ id }) => `To-do ${id}` },
}
```

- **Navigating to a screen with a route puts its path in the address bar.** `:id` is filled from the screen's `id`
  argument, so `nav.navigate(TodoScreen, { args: { id: 4 } })` shows `/todos/4`.
- **A screen without a route keeps the URL it was opened from.** So does one whose route needs an argument it wasn't
  given.
- **Each screen is a history entry.** The browser's back and forward buttons go back and forward a screen, the same
  as `@nav.back` and the ActionBar's back button.
- **Opening a URL shows its screen over the first one**, so back from a link to `/todos/4` goes to Home, as it
  would on the phone. The screen gets what `args` reads from the path; arguments that aren't in the path (an object,
  a callback) aren't in the URL either.
- **A modal is a history entry too**: the browser's back closes it, and so does a tap outside it.
- **`title`** sets the document's title: a string, or a function of the screen's arguments.
- **Frames inside a screen**, such as a tab's [`<NativeFrame>`](/guide/navigation), keep their stack to themselves and
  don't change the URL.

Served below a path, pass it as `base`: `createWebApp({ base: '/app', … })`. Without `routes`, the URL doesn't change
and the browser's back still goes back a screen.

## What the browser version of @nativescript/core has

| Import                                  | In the browser                                                                |
| --------------------------------------- | ----------------------------------------------------------------------------- |
| `ApplicationSettings`                   | `localStorage`, under an `ns:` prefix, so what the app saves survives reloads |
| `alert`, `confirm`, `prompt`, `Dialogs` | the browser's dialogs                                                         |
| `Utils.openUrl`                         | opens the URL in a new tab                                                    |
| `Screen`, `Device`                      | the window's size, and `os: 'web'`                                            |
| `isIOS`, `isAndroid`                    | `false`                                                                       |

The rest is the in-memory toolkit the [tests](/guide/testing) use, so importing it doesn't fail, but it draws nothing.

## CSS

Your `app.css` is NativeScript's CSS, converted as Vite loads it:

```css
/* what you write */
.title Label {
  font-size: 28;
  padding: 12 16;
  horizontal-align: center;
}

/* what the browser gets */
.title .ns-label {
  font-size: 28px;
  padding: 12px 16px;
  --ns-ha: center;
}
```

Plain numbers on sizes become pixels, view names become the adapter's classes, and `horizontal-align` and
`vertical-align` become variables the layouts read. The views look like iOS's by default, in light and dark mode, and
your CSS goes on top.

## Platform checks

The web is a third platform, next to `ios` and `android`:

```gts
import { Web, isWeb } from 'ember-nativescript';

<template>
  <label web:text='Open it on your phone for the map' ios:text='Your route' />
  <Web><button {{on 'tap' this.download}}>Get the app</button></Web>
</template>
```

`platform()` returns `'web'`, `isWeb()` is true, and `__WEB__` is `true` in the bundle, so the native platforms' code
is dropped from it.

## Native code

Anything that reaches the platform directly has no web version: a plugin's view registered with
[`registerElement`](/guide/plugins), UIKit or Android SDK calls, `{{nativeView}}` callbacks that use a view's native
API. Put it behind a check, and give the web something else or nothing:

```ts
if (__WEB__) {
  // navigator.geolocation, or nothing
} else {
  // the NativeScript plugin
}
```

`{{nativeView}}` hands the browser's HTML element to your function, so `view.animate` is the Web Animations API, not
NativeScript's.

## Long lists

[`NativeList`](/guide/lists) recycles its cells in the browser as ListView does on a phone: only the rows on screen,
and a screen's height more above and below, exist. A row that scrolls out lends its cell to the next row of its kind.
A thousand contacts take about 30 cells, however far you scroll.

Rows can be of different heights. A row not shown yet counts as the average of its kind; it's measured as it's shown,
and again when its size changes (an image loads). When a row above the screen turns out taller or shorter, the list
scrolls by the difference, so what you're reading stays put.

As on a phone, the list scrolls itself, so it needs a height from its parent: the rest of a page, or a `*` row in a
GridLayout. In a StackLayout it grows with its rows and shows only the first screenful.

## Not there yet

- **DockLayout** is approximated with flexbox; pan and pinch gestures don't fire; `HtmlView` shows its HTML as text.
- **`clearHistory`** can't erase the browser's history: going back past it opens those URLs again.
- **Checked** in Chromium, emulating an iPhone and on a desktop. Safari, iOS's browser and Firefox haven't been tried.
