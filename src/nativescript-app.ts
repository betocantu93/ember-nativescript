// Starts an Ember app on NativeScript: a document whose elements are NativeScript views, an owner for services, a
// Frame for screens, and the first screen. The Navigator is the `navigator` service, so any component can
// `@service navigator` to move between screens; screens also get it as `@nav`.
//
//   createNativeApp({ main: Home, services: { session: SessionService } });

import { Application, Frame, type NavigationTransition, type Page, type View } from '@nativescript/core';

import { createOwner, type Modules, type NativeOwner, type ServiceEntry } from './owner.ts';
import { NativeScriptAdapter } from './nativescript-adapter.ts';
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

/** Shows pages in a NativeScript Frame and modals over its current page. */
export class FrameNavigationHost implements FrameHost<View> {
  constructor(readonly frame: Frame) {}

  show(page: View, options: Parameters<FrameHost['show']>[1]): void {
    this.frame.navigate({
      create: () => page,
      animated: options.animated,
      transition: options.transition as NavigationTransition | undefined,
      clearHistory: options.clearHistory,
      backstackVisible: options.backstackVisible,
    });
  }

  back(): void {
    this.frame.goBack();
  }

  showModal(view: View, options: Parameters<FrameHost['showModal']>[1]): void {
    const parent: Page | View = this.frame.currentPage ?? this.frame;
    parent.showModal(view, {
      context: null,
      closeCallback: (result?: unknown) => options.onClose(result),
      fullscreen: options.fullscreen,
      animated: options.animated,
      stretched: options.stretched,
    });
  }

  closeModal(view: View, result: unknown): void {
    view.closeModal(result);
  }
}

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
