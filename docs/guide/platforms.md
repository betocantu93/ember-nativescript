# Platforms

## One property per platform

```gts
<button ios:text='Tap' android:text='Press' />
<label ios:fontSize='17' android:fontSize='16' text='Hello' />
```

`ios:` and `android:` set a property on that platform only.

## One block per platform

```gts
import { IOS, Android } from 'ember-nativescript';

<template>
  <IOS><label text='Swipe right to go back' /></IOS>
  <Android><label text='Press back to go back' /></Android>
</template>
```

## In code

```ts
import { isIOS, isAndroid, platform } from 'ember-nativescript';

if (isIOS()) {
  // UIKit is here: UIApplication.sharedApplication…
}
platform(); // 'ios' | 'android'
```

NativeScript's own `isIOS` and `isAndroid` from @nativescript/core work too, as does `__IOS__` and `__ANDROID__`,
which the bundler replaces so the other platform's code is dropped.
