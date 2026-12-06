# Screens and modals

A screen is a component, and the navigator puts it on a NativeScript page in the app's `Frame`. This is the screens
way; for routes, see [With Ember's router](/guide/application), and [Two ways](/guide/two-ways) to choose. With routes,
the navigator is still there for modals and for screens without a URL.

## The navigator

Every screen gets the navigator as `@nav`. Any component can also inject it, as the `navigator` service:

```ts
import { service } from '@ember/service';
import type { Navigator } from 'ember-nativescript';

export default class Logout extends Component {
  @service declare navigator: Navigator;
}
```

```ts
nav.navigate(Details, { args: { id: 7 }, name: 'details' }); // push
nav.navigate(Inbox, { clearHistory: true }); // after login: nothing to go back to
nav.navigate(Splash, { backstackVisible: false }); // skipped by back
nav.back();
```

A screen receives `args` as its arguments, plus `@nav`:

```gts
import Component from '@glimmer/component';
import type { Navigator } from 'ember-nativescript';

export default class Details extends Component<{ Args: { id: number; nav: Navigator } }> {
  <template>
    <actionBar title='Details'>
      <navigationButton text='Back' {{on 'tap' @nav.back}} />
    </actionBar>
    <label text='Contact {{@id}}' />
  </template>
}
```

### Options

| Option             | Does                                                                        |
| ------------------ | --------------------------------------------------------------------------- |
| `args`             | the screen's arguments                                                      |
| `name`             | a name for `nav.current` and tests                                          |
| `animated`         | animates the change of page; true except for the first screen               |
| `transition`       | a NativeScript `NavigationTransition`: `{ name: 'slide', duration: 250 }`   |
| `clearHistory`     | drops every screen before this one                                          |
| `backstackVisible` | `false` leaves this screen out of the back stack once the next one is shown |

### State

`nav.depth`, `nav.current` (the screen's name), `nav.canGoBack` and `nav.modals` are tracked, so a template can read
them.

### Going back, and when a screen is destroyed

A screen is destroyed when its page leaves the Frame going back, whatever started the back: `nav.back()`, Android's back
button or iOS's swipe. Screens the Frame drops without a back (`clearHistory`, `backstackVisible: false`) are destroyed
once the next page has arrived. Destroying a screen runs its destructors and removes its views' listeners.

## Modals

```ts
const name = await nav.showModal<string>(Rename, { args: { name: this.name } });
if (name !== undefined) this.name = name;
```

The modal gets `@closeModal`. `showModal` resolves with what it's called with, or `undefined` when the user dismisses
the modal (a swipe down on iOS).

```gts
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { bind } from 'ember-nativescript';

export default class Rename extends Component<{ Args: { name: string; closeModal: (result?: string) => void } }> {
  @tracked draft = this.args.name;

  <template>
    <stackLayout padding='24'>
      <textField {{bind this 'draft'}} />
      <button {{on 'tap' (fn @closeModal this.draft)}}>Save</button>
      <button {{on 'tap' (fn @closeModal undefined)}}>Cancel</button>
    </stackLayout>
  </template>
}
```

Options: `args`, `fullscreen`, `animated`, `stretched`, and `root`, the tag the modal renders into (a
`contentView` by default). Its render is destroyed when it closes.

## A frame per tab

```gts
import { NativeFrame } from 'ember-nativescript';

<template>
  <tabView>
    <tabViewItem title='Feed'><NativeFrame @main={{Feed}} /></tabViewItem>
    <tabViewItem title='Contacts'><NativeFrame @main={{Contacts}} /></tabViewItem>
  </tabView>
</template>
```

Each `NativeFrame` has a navigator of its own, given to its screens as `@nav`, so each tab keeps its own history.
`@args` and `@name` go to its first screen, and `@onNavigator` hands you its navigator to move between its screens from
outside. Destroying the frame destroys its screens.
