# Plugins and native APIs

## A plugin's view

Any NativeScript plugin that provides a view works once it's registered as a tag:

```ts
// src/app.ts
import { registerElement } from 'ember-nativescript';
import { Pager, PagerItem } from '@nativescript-community/ui-pager';

registerElement('pager', () => new Pager(), { childSlot: { property: 'items', list: true } });
registerElement('pagerItem', () => new PagerItem());
```

The third argument says where children go when they aren't child views, the same rules as
[ActionBar or TabView](/guide/elements#children-that-go-into-a-property). Leave it out for views whose children are
plain child views.

Then [one line for Glint](/guide/types#a-plugin-s-view), and `<pager>` is typed.

## A plugin's API

Plugins without a view are plain JavaScript: import them in a service or a component.

```ts
import { Haptics } from '@nativescript/haptics';

export default class Feedback {
  tap(): void {
    Haptics.selection();
  }
}
```

## The platform itself

NativeScript reaches every iOS and Android API from JavaScript, with no plugin. In a service:

```ts
export default class Screen {
  keepOn(on: boolean): void {
    if (__IOS__) UIApplication.sharedApplication.idleTimerDisabled = on;
  }
}
```

A view of your own, around a native one, is a NativeScript `View` subclass with `createNativeView`, registered like a
plugin's. [Pace](/guide/pace) draws its map that way, an `MKMapView` with its delegate written in JavaScript.

`{{nativeView}}` hands any view to a function, and its `nativeView` is the UIKit or Android object:

```ts
const round = (view: View) => {
  if (__IOS__) (view.nativeView as UIView).layer.cornerRadius = 12;
};
```

Types for UIKit and the Android SDK come from `@nativescript/types`; without it, declare what you use as `any`
(`declare const UIApplication: any;`), as Pace does.
