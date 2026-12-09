// The routing tree on a phone: NativeScript's Frame is the root stack; `<Stack />` and `<Tabs />` add Frames inside
// pages. No history: a phone has no URL bar, and the tree is its own back stack.
import { Application, Frame } from '@nativescript/core';

import { FrameNavigationHost } from '../frame-host.ts';
import { NativeScriptAdapter } from '../nativescript-adapter.ts';
import type { FrameHost } from '../navigator.ts';
import { createDocument } from '../render.ts';
import { startTreeApp, type TreeApp, type TreeApplicationOptions } from './start.ts';

export function createNativeTreeApplication(options: Omit<TreeApplicationOptions, 'history'> = {}): Promise<TreeApp> {
  const document = createDocument(new NativeScriptAdapter());
  const frame = new Frame();
  Application.run({ create: () => frame });
  return startTreeApp(document, new FrameNavigationHost(frame) as FrameHost, options).catch((error: unknown) => {
    console.error('[ember-nativescript] The Ember Application failed to boot:', error);
    throw error;
  });
}
