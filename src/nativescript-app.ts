// Starts an Ember app on NativeScript: a document whose elements are NativeScript views, an owner for services, a
// Frame for screens, and the first screen. The Navigator is the `navigator` service, so any component can
// `@service navigator` to move between screens; screens also get it as `@nav`.
//
//   createNativeApp({ main: Home, services: { session: SessionService } });

import { Application, Frame } from '@nativescript/core';

import { createOwner, type Modules, type NativeOwner, type ServiceEntry } from './owner.ts';
import { NativeScriptAdapter } from './nativescript-adapter.ts';
import { FrameNavigationHost } from './frame-host.ts';
import { type FrameHost, Navigator } from './navigator.ts';
import { createDocument } from './render.ts';

export interface NativeAppOptions {
  /** The first screen. */
  main: object;
  args?: Record<string, unknown>;
  /** Services by name, or a module glob of ./services. */
  services?: Record<string, ServiceEntry>;
  modules?: Modules;
}

export interface NativeApp {
  owner: NativeOwner;
  navigator: Navigator;
}

export { FrameNavigationHost };

export function createNativeApp(options: NativeAppOptions): NativeApp {
  const document = createDocument(new NativeScriptAdapter());
  const owner = createOwner({ services: options.services, modules: options.modules });
  const frame = new Frame();
  const navigator = new Navigator(document, new FrameNavigationHost(frame) as FrameHost, owner);
  owner.register('service:navigator', navigator, { instantiate: false });

  Application.run({
    create() {
      // A Frame queues navigations made before it is loaded and runs them once it is.
      navigator.navigate(options.main, { args: options.args, name: 'main', animated: false });
      return frame;
    },
  });

  return { owner, navigator };
}
