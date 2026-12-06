# Types with Glint

One import gives every native tag its types:

```ts
// src/types.d.ts
import 'ember-nativescript/glint';
```

Attributes are typed from @nativescript/core's own classes, so the checker knows every settable property of every view,
and what a static string may say:

```gts
<listPicker items={{1}} />          {{! error: any[] | ItemsSource expected }}
<button isEnabled='maybe' />        {{! error: boolean | 'true' | 'false' expected }}
<stackLayout notAProperty='x' />    {{! error: not a property of StackLayout }}
<button {{on 'tap' this.onTap}} />  {{! onTap gets TapGestureEventData & { currentTarget } }}
```

- **Events carry their real data**: `textChange` has a string `value`, `swipe` a `direction`, `itemTap` an `index`.
  `event.currentTarget` is the element, at runtime too.
- **`{{bind}}` checks the field exists** on the object you bind.
- **`{{nativeView}}` hands over the view typed by tag**: a `StackLayout` for `<stackLayout>`.

```bash
npm run typecheck
```

The template's `typecheck` script runs `ember-tsc --noEmit`. In VS Code, the Glint extension shows the same errors as
you type.

## A plugin's view

Register the view (see [Plugins](/guide/plugins)), then tell Glint about it in one line:

```ts
import type { Pager } from '@nativescript-community/ui-pager';

declare module 'ember-nativescript/glint' {
  interface NativeElementTagNameMap {
    pager: Pager;
  }
}
```

`<pager>` then has Pager's properties and events.

## Rough edges

- A static attribute is accepted as any string where the property is a string or a color.
- `scroll`, `submit`, `focus` and `blur` keep HTML's event types.
- `label`, `button`, `span`, `progress` and `frame` are typed as HTML elements for modifiers, since HTML has those
  tags too. Their attributes are NativeScript's.
