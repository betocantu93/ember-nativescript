# Tests without a phone

An app's screens run in Node: they render into fake views that keep their properties, children and listeners, in a
fake Frame that navigates as NativeScript's does. No simulator, no device, a few hundred milliseconds per file.

```ts
// tests/app.test.ts
import { beforeEach, expect, test } from 'vitest';
import { ApplicationSettings } from '@nativescript/core';
import { startApp } from 'ember-nativescript/testing';

import Home from '../src/components/Home.gts';
import Todos from '../src/services/todos.ts';

beforeEach(() => ApplicationSettings.clear());

test('adds a to-do and opens it', async () => {
  const app = await startApp(Home, { services: { todos: Todos } });

  await app.type('#draft', 'Buy milk');
  await app.tap('#add');
  expect(app.findAll('.todo-title')[0]!.text).toBe('Buy milk');

  await app.tapRow('#list', 0);
  expect(app.find('#title').text).toBe('Buy milk');

  await app.back();
  expect(app.nav.depth).toBe(1);
});
```

```ts
// vitest.config.mts
import { defineConfig } from 'vitest/config';
import { emberTestConfig } from 'ember-nativescript/vitest';

export default defineConfig(emberTestConfig());
```

```bash
npm test
```

## The test app

`startApp(main, { services, args, modules, platform })` starts the app on its first screen, as `createNativeApp` does
on a phone, and waits for it to render.

|                                 |                                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `find(selector)`                | the first view on the current screen that matches `#id`, `.class` or a tag; a miss throws with the screen printed as XML |
| `findAll(selector)`             | every match                                                                                                              |
| `tap(target)`                   | fires `tap`                                                                                                              |
| `type(target, text)`            | sets `text` on a TextField or TextView and fires `textChange`                                                            |
| `tapRow(target, index)`         | taps a row of a `NativeList`, as a finger on that cell does                                                              |
| `fire(target, event, data)`     | any event, with its data                                                                                                 |
| `back()`                        | Android's back button, or iOS's swipe                                                                                    |
| `service(name)`                 | a service                                                                                                                |
| `settled()`                     | waits for Ember to re-render, then lays out the screen's lists                                                           |
| `page`, `nav`, `frame`, `owner` | the page on screen, the navigator, the fake Frame, the owner                                                             |

A target is a selector or a view. Every action waits for Ember to re-render, then lays out the screen's lists as the
phone's next frame would, so the rows that fit are on screen.

A view's properties read as on the phone: `app.find('#title').text`, `.props.get('class')`. `app.page.toXML()`
prints the whole screen.

`platform: 'android'` runs the app as Android, for `ios:`/`android:` attributes and `<IOS>`/`<Android>` blocks.

## What's stubbed

`emberTestConfig` compiles .gts and decorators, and stands a stub in for @nativescript/core: its views, `isIOS`,
`Application`, `Screen`, `Device`, and an in-memory `ApplicationSettings`. Native code doesn't run in Node: animations,
the GPS, a plugin's view. Stub it with `vi.mock`:

```ts
vi.mock('../src/native/location.ts', () => ({ watchPosition: () => () => undefined }));
```

`{{nativeView}}` callbacks get the fake view, so an animation that calls `view.animate` needs a stub too, or a guard.

`emberTestConfig(overrides)` merges your own Vitest config on top.
