# Platforms

## One property per platform

```gts
<button ios:text='Tap' android:text='Press' />
<label ios:fontSize='17' android:fontSize='16' text='Hello' />
```

`ios:`, `android:` and `web:` set a property on that platform only. `web` is the [browser](/guide/web).

## One block per platform

```gts
import { IOS, Android, Web } from 'ember-nativescript';

<template>
  <IOS><label text='Swipe right to go back' /></IOS>
  <Android><label text='Press back to go back' /></Android>
  <Web><label text="Use the browser's back button" /></Web>
</template>
```

## In code

```ts
import { isIOS, isAndroid, isWeb, platform } from 'ember-nativescript';

if (isIOS()) {
  // UIKit is here: UIApplication.sharedApplication…
}
platform(); // 'ios' | 'android' | 'web'
```

NativeScript's own `isIOS` and `isAndroid` from @nativescript/core work too, as do `__IOS__`, `__ANDROID__` and
`__WEB__`, which the bundler replaces so the other platforms' code is dropped.
