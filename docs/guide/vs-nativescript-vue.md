# Compared with NativeScript-Vue

NativeScript-Vue is the closest relative: the same idea, with Vue. This comparison is from NativeScript-Vue 3's
features as commonly documented, not re-checked against its current documentation.

|                                     | NativeScript-Vue 3                      | ember-nativescript                                                       |
| ----------------------------------- | --------------------------------------- | ------------------------------------------------------------------------ |
| Core views, ActionBar, spans, tabs  | yes                                     | yes                                                                      |
| Plugin views                        | `registerElement`                       | `registerElement`, plus a Glint type in one line                         |
| Template type checking              | Volar                                   | Glint: every attribute typed from @nativescript/core, and event data     |
| Navigation, modals with a result    | `$navigateTo`, `$showModal`             | `nav.navigate`, `nav.showModal`, kept in sync with the system back       |
| A router with routes and `model()`  | not built in                            | opt-in: Ember's router, each route a screen. [Two ways](/guide/two-ways) |
| A frame per tab                     | `<Frame>`                               | `<NativeFrame>`                                                          |
| Two-way binding                     | `v-model`                               | `{{bind}}`, with the field checked by Glint                              |
| Platform blocks                     | `<ios>`, `<android>`, `ios:` attributes | `<IOS>`, `<Android>`, `<Web>`, `ios:` attributes                         |
| Recycling list, several row kinds   | `<ListView>` with `v-template` and `if` | `NativeList` with `@rows` and `@rowKind`                                 |
| Dependency injection                | `provide`/`inject`, plugins             | services and `@service`, as in any Ember app                             |
| Tests without a device              | —                                       | `startApp` in Node: tap, type, navigate, lists; the tree as XML          |
| The same app in a browser           | —                                       | experimental: HTML elements, a URL per screen, the back button           |
| HMR that keeps state                | yes                                     | no: a save reloads the app                                               |
| Runs on devices, community, plugins | years of it                             | runs on an iPhone; Android and community plugins untried                 |

## From Vue to Ember

| NativeScript-Vue                  | ember-nativescript                 |
| --------------------------------- | ---------------------------------- |
| `<Label :text="name" />`          | `<label text={{this.name}} />`     |
| `@tap="save"`                     | `{{on 'tap' this.save}}`           |
| `v-model="name"`                  | `{{bind this 'name'}}`             |
| `v-if`, `v-for`                   | `{{#if}}`, `{{#each}}`             |
| `ref` and `.nativeView`           | `{{nativeView this.fn}}`           |
| `$navigateTo(Details, { props })` | `@nav.navigate(Details, { args })` |
| `$showModal(Rename)`              | `@nav.showModal(Rename)`           |
| `$modal.close(result)`            | `(fn @closeModal result)`          |
| `ref()` and `computed()`          | `@tracked` fields and getters      |
