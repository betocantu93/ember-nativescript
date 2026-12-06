# To-dos, on Ember and NativeScript

A native iOS and Android app written as Ember components: real native views, no WebView.

```bash
ns run ios
```

```bash
ns run android
```

```bash
npm run web
```

```bash
npm test
```

```bash
npm run typecheck
```

- `ns run` builds, installs and reloads the app on a simulator, an emulator or a plugged-in phone as you save.
- `npm run web` serves the same app in a browser, each screen with its own URL (`src/main.web.ts`). An experiment:
  plugins with native code need a web branch.
- `npm test` runs the screens in Node, without a phone (`tests/`).
- `npm run typecheck` checks the templates with Glint: tags, attributes, events and `{{bind}}` fields.

## What's where

```
src/
  app.ts                 the first screen and the services
  app.css                NativeScript's CSS: a subset of the web's, sizes without units
  components/Home.gts    a field to add a to-do, and the list (NativeList recycles its rows)
  components/TodoRow.gts one row
  components/Todo.gts    one to-do: mark it done, delete it
  services/todos.ts      the list every screen shares, kept on the phone with ApplicationSettings
tests/app.test.ts        the app in Node: type, tap, open a row, go back
App_Resources/           icons, splash screens, Info.plist, AndroidManifest.xml
nativescript.config.ts   the app id and the build setup
```

## How it fits together

- A screen is a component. It gets `@nav` (the `navigator` service) to open another one:
  `this.args.nav.navigate(TodoScreen, { args: { id } })`, then `@nav.back`.
- Native views are lowercase tags: `<stackLayout>`, `<gridLayout>`, `<label>`, `<textField>`, `<button>`… with
  NativeScript's attributes and events (`{{on 'tap'}}`, `{{on 'returnPress'}}`).
- `{{bind this 'draft'}}` keeps a field and a text field in step both ways, like `v-model`.
- Services are Ember services: `@service declare todos: Todos;`, registered in `app.ts`.
- `{{nativeView this.fn}}` hands a view to a function, for animations or a plugin's API.

The ember-nativescript README covers the rest: every tag, modals, tabs, platform blocks, lists with several kinds of
rows, and plugins: https://github.com/betocantu93/ember-nativescript#readme

Don't rename the app's folder to `app`: Xcode fails with "Multiple commands produce …/app.app/app".
