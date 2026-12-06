# Ember + NativeScript app

Copy this folder, add the native resources every NativeScript app has, and run it:

```bash
pnpm install
```

```bash
ns create resources --template @nativescript/template-blank-ts && cp -r resources/App_Resources . && rm -rf resources
```

`pnpm ios` or `pnpm android` runs it on a simulator or a device; `pnpm typecheck` checks the templates with Glint.
Screens are in `src/components`, services in `src/services`. See ember-nativescript's README for elements, navigation,
lists and two-way binding.
