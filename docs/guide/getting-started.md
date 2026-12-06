# Getting started

## What you need

- The [NativeScript CLI](https://docs.nativescript.org/setup/) 9, with its iOS and/or Android setup (`ns doctor`
  says what's missing).
- Node 20 or later, and npm or pnpm.
- For iOS: a Mac with Xcode. For Android: Android Studio's SDK.

## Create an app

```bash
ns create my-app --template ember-nativescript-template
```

```bash
cd my-app && ns run ios
```

`ns run` builds the app, installs it on a simulator, an emulator or a plugged-in phone, and reloads it as you save.
`ns run android` does the same for Android.

::: tip
`--appid com.example.myapp` sets the app's id. Don't name the app's folder `app`: Xcode fails with "Multiple commands
produce …/app.app/app".
:::

The template is a small to-do app: three screens, a recycling list, a service kept on the phone with
`ApplicationSettings`, Glint, and tests that run in Node.

```bash
npm test
```

```bash
npm run typecheck
```

## What's in it

```
src/
  app.ts                 the first screen and the services
  app.css                NativeScript's CSS: a subset of the web's, sizes without units
  components/Home.gts    a field to add a to-do, and the list
  components/TodoRow.gts one row
  components/Todo.gts    one to-do: mark it done, delete it
  services/todos.ts      the list every screen shares
tests/app.test.ts        the app in Node: type, tap, open a row, go back
App_Resources/           icons, splash screens, Info.plist, AndroidManifest.xml
nativescript.config.ts   the app id and the build setup
vite.config.mts          the bundler
```

## The entry point

An app is a first screen and its services:

```ts
// src/app.ts
import { createNativeApp } from 'ember-nativescript';

import Home from './components/Home.gts';
import Todos from './services/todos.ts';

createNativeApp({ main: Home, services: { todos: Todos } });
```

`createNativeApp` makes an owner for services, a NativeScript `Frame` and a [navigator](/guide/navigation), registers
the navigator as the `navigator` service, and shows `main` as the first screen.

::: tip Screens or routes
The template opens screens with the navigator. If you'd rather use Ember's router, with routes and `model()` hooks,
start it with `createNativeApplication` instead: see [Two ways: screens or routes](/guide/two-ways).
:::

## The bundler

```ts
// vite.config.mts
import { defineConfig } from 'vite';
import { emberConfig } from 'ember-nativescript/vite';

export default defineConfig(({ mode }) => emberConfig({ mode }));
```

`emberConfig` is NativeScript's TypeScript config for [@nativescript/vite](https://www.npmjs.com/package/@nativescript/vite)
plus [vite-plugin-ember-gts](https://www.npmjs.com/package/vite-plugin-ember-gts), which compiles .gts files and
decorators. It also keeps Ember out of the vendor bundle that `ns run` pre-bundles with esbuild, because `@ember/*` and
`@glimmer/*` only resolve through the plugin. A second argument is merged into the config:

```ts
export default defineConfig(({ mode }) => emberConfig({ mode }, { define: { __API__: '"https://api.example.com"' } }));
```

## Add it to an existing NativeScript app

```bash
npm install ember-nativescript ember-source @glimmer/component
```

```bash
npm install -D vite-plugin-ember-gts @glint/ember-tsc @glint/template
```

Then use `emberConfig` in `vite.config.mts`, call `createNativeApp` from the app's entry file, and add
`import 'ember-nativescript/glint';` to a `.d.ts` file for [types](/guide/types). The template's
[tsconfig.json](https://github.com/betocantu93/ember-nativescript/blob/main/template/tsconfig.json) shows the compiler
options Glint needs.

## A first screen

A screen is a component. It gets the navigator as `@nav`:

```gts
// src/components/Home.gts
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import type { Navigator } from 'ember-nativescript';

export default class Home extends Component<{ Args: { nav: Navigator } }> {
  @tracked count = 0;

  increment = () => this.count++;

  <template>
    <actionBar title='Counter' />
    <stackLayout padding='24'>
      <label class='count' text={{this.count}} />
      <button {{on 'tap' this.increment}}>Tap me</button>
    </stackLayout>
  </template>
}
```

Next: [native elements](/guide/elements), then [screens and modals](/guide/navigation).
