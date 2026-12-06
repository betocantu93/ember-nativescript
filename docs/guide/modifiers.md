# bind and nativeView

## Two-way binding

```gts
import { bind } from 'ember-nativescript';

<template>
  <textField {{bind this 'name'}} />
  <switch {{bind this.settings 'notifications'}} />
  <slider {{bind this 'volume'}} />
  <datePicker {{bind this 'when'}} />
</template>
```

Like Vue's `v-model`: the view follows the tracked field, and the field follows the user. `{{bind}}` listens to the
property's change event (`textChange`, `checkedChange`…) and sets the field. Which property depends on the tag:

| Tag                                     | Property        |
| --------------------------------------- | --------------- |
| `textField`, `textView`, `searchBar`    | `text`          |
| `switch`                                | `checked`       |
| `slider`                                | `value`         |
| `datePicker`                            | `date`          |
| `timePicker`                            | `time`          |
| `listPicker`, `segmentedBar`, `tabView` | `selectedIndex` |

`property=` picks another one, and is needed on any other tag:

```gts
<pager {{bind this 'page' property='selectedIndex'}} />  {{! a plugin's view: see Plugins }}
```

Glint checks that the field exists on the object.

## The native view

`{{nativeView}}` hands a view to a function: for animations, focus, scrolling to a position, or a plugin's API.

```gts
import { nativeView } from 'ember-nativescript';
import type { StackLayout } from '@nativescript/core';

const fadeIn = (view: StackLayout) => {
  view.opacity = 0;
  view.animate({ opacity: 1, duration: 300 });
};

<template>
  <stackLayout {{nativeView fadeIn}}>…</stackLayout>
</template>
```

- **It runs once the native view exists.** On a page that is still being navigated to, that is at the view's
  `loaded` event, so core's animations don't read an undefined `nativeView`.
- **A returned function runs when the element goes away**: stop an animation, remove a listener.
- **If it throws, the error is logged** and the rest of the template still renders, `{{on}}` handlers included.

A loop that stops when the element goes away:

```ts
import type { View } from '@nativescript/core';

export function pulse(view: View): () => void {
  let stopped = false;
  let beating: ReturnType<View['animate']> | undefined;
  const beat = (): void => {
    if (stopped) return;
    view.scale = 1;
    beating = view.animate({ scale: { x: 1.5, y: 1.5 }, opacity: 0, duration: 1600, curve: 'easeOut' });
    beating.then(beat, () => undefined);
  };
  beat();
  return () => {
    stopped = true;
    beating?.cancel();
  };
}
```

::: tip
Avoid `iterations: Infinity` in NativeScript's `Animation` on iOS: loop with `then` as above.
:::

## Your own modifiers

`modifier` makes one from a function, on Ember's public modifier manager API:

```ts
import { modifier } from 'ember-nativescript';

export const focusOn = modifier<[boolean]>((element, [focused]) => {
  if (focused) (element as unknown as { view: { focus(): void } }).view.focus();
});
```

The element is ember-nativescript's; its `view` is the NativeScript view.
