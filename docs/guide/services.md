# Services

Services work as in any Ember app: classes looked up by name, made once and shared, injected with `@service`.

```ts
// src/services/session.ts
import { tracked } from '@glimmer/tracking';
import { ApplicationSettings } from '@nativescript/core';

export default class Session {
  @tracked token = ApplicationSettings.getString('token');

  get signedIn(): boolean {
    return this.token !== undefined;
  }

  signIn(token: string): void {
    this.token = token;
    ApplicationSettings.setString('token', token);
  }
}
```

```ts
// src/app.ts
createNativeApp({ main: Home, services: { session: Session } });
```

```gts
import Component from '@glimmer/component';
import { service } from '@ember/service';
import type Session from '../services/session.ts';

export default class Home extends Component {
  @service declare session: Session;

  <template>{{#if this.session.signedIn}}<label text='Welcome back' />{{/if}}</template>
}
```

## Registering them

`services` takes them by name. Classes and Ember factories are made lazily, the first time something looks them up;
a plain object is registered as the instance itself. Nested names work: `'auth/jwt'`.

```ts
createNativeApp({
  main: Home,
  services: { session: Session, 'auth/jwt': Jwt, config: { api: 'https://api.example.com' } },
});
```

Or let a glob find every file in `services/`, named by its path there (`services/auth/jwt.ts` is `auth/jwt`):

```ts
createNativeApp({ main: Home, modules: import.meta.glob('./services/**/*.ts', { eager: true }) });
```

## The owner

`getOwner(this)` works in components and services. `createNativeApp` returns
it with the root navigator:

```ts
const { owner, navigator } = createNativeApp({ main: Home });
```

The `navigator` service is always there: it's the app's root [navigator](/guide/navigation).

## Keeping data on the phone

`ApplicationSettings` from @nativescript/core is a key-value store that survives restarts (UserDefaults on iOS,
SharedPreferences on Android): good for settings and small lists. Larger data wants SQLite or a file through
`knownFolders`. In [tests](/guide/testing), `ApplicationSettings` is kept in memory.
