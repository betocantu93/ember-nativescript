# Troubleshooting

## The app opens and closes right away, with a 404 in the log

```
HTTP import failed: http://…:5173/ns/m/node_modules/source-map-js/lib/source-map-generator.js (status=404)
Fatal: the main module failed to run
```

You installed with pnpm, and the app was made from a template before 9.0.2. Under `ns run`, @nativescript/vite
serves packages from `node_modules/<name>`, but pnpm keeps a dependency's own dependencies elsewhere. Make
node_modules flat, as npm does:

```bash
printf '\nshamefullyHoist: true\n' >> pnpm-workspace.yaml
```

```bash
rm -rf node_modules && pnpm install
```

The same goes for a 404 on `decorator-transforms/dist/runtime.js`, which is what `@tracked` compiles to.

## `__WEB__ is not defined` under `ns run`

```
ReferenceError: __WEB__ is not defined
```

The app reads `__WEB__`, and it was built with ember-nativescript 0.3.0 or earlier. A build replaces `__WEB__` with
`false`, but the dev server under `ns run` didn't: in development Vite leaves `define` to its browser client, which a
phone doesn't load. From 0.3.1, `emberConfig` writes the value into what the dev server serves: update
`ember-nativescript`. Until then, `typeof __WEB__ !== 'undefined' && __WEB__` works in both.

## pnpm stops with ERR_PNPM_IGNORED_BUILDS

pnpm 11 and later run no install scripts unless told to, and NativeScript needs three. In `pnpm-workspace.yaml`:

```yaml
allowBuilds:
  '@nativescript/core': true
  '@parcel/watcher': true
  esbuild: true
```

pnpm 10 takes the same list as `onlyBuiltDependencies`. The template has both.

## "No matching version found for ember-nativescript-template@^9.0.0"

`ns create --template` asks for the template's version that matches the CLI's major. Update the NativeScript CLI to 9,
or name a version: `--template ember-nativescript-template@9`.

## Xcode: "Multiple commands produce …/app.app/app"

The app's folder is named `app`. NativeScript names the iOS binary after the folder, and the app's JavaScript also
goes in an `app` folder in the bundle. Rename the folder.

## Text I wrote doesn't show

Text only shows inside a `label`, `button`, `textField`, `textView` or `span`. Text between two views in a layout is
dropped; it's kept in `document.droppedText` for debugging.

## An animation throws "Cannot read properties of undefined (reading 'layer')"

The view isn't on screen yet. Run it from `{{nativeView}}`, which waits for the view's `loaded`, rather than from a
constructor.

## `{{bind}}` doesn't know which property holds the value

`{{bind}}` knows the value property of the core inputs. On any other view, say which: `property='selectedIndex'`.

## Saving reloads the app and loses my state

Expected for now: HMR restarts the app on every save, and keeps no state. Keep what you're testing in
`ApplicationSettings`, or start the app on the screen you're working on.
