// Opt-in: starts a full Ember Application on NativeScript, with Ember's router choosing the screens (see
// application.ts). The default, createNativeApp, stays as it is: a thin owner and the navigator.
//
//   // src/app.ts
//   import { createNativeApplication } from 'ember-nativescript/application';
//   createNativeApplication({
//     modules: import.meta.glob('./{router.ts,routes,controllers,services,templates}/**', { eager: true }),
//   });

import { Application, Frame } from '@nativescript/core';

import { type RoutedApp, type StartApplicationOptions, startRoutedApp } from './application.ts';
import { FrameNavigationHost } from './frame-host.ts';
import { NativeScriptAdapter } from './nativescript-adapter.ts';
import type { FrameHost } from './navigator.ts';
import { createDocument } from './render.ts';

/**
 * Runs NativeScript with a Frame, boots the Ember Application, and shows the route at `url` in the Frame. Resolves
 * once the first screen is on its way. NativeScript needs `Application.run` right away, so the Frame comes up empty
 * for the moment the boot takes (under the splash screen), and a Frame queues the first page until it's loaded.
 */
export function createNativeApplication(options: StartApplicationOptions = {}): Promise<RoutedApp> {
  const document = createDocument(new NativeScriptAdapter());
  const frame = new Frame();
  Application.run({ create: () => frame });
  return startRoutedApp(document, new FrameNavigationHost(frame) as FrameHost, options).catch((error: unknown) => {
    console.error('[ember-nativescript] The Ember Application failed to boot:', error);
    throw error;
  });
}
