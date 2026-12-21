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
  return startTreeApp(document, new FrameNavigationHost(frame) as FrameHost, options).then(
    (app) => withTabBack(app),
    (error: unknown) => {
      console.error('[ember-nativescript] The Ember Application failed to boot:', error);
      throw error;
    },
  );
}

// Android's back button goes to the first tab from the root of another tab, before the Frame takes it (which would
// leave the tabs' page). iOS has no button; its swipe is the Frame's own.
function withTabBack(app: TreeApp): TreeApp {
  const android = Application.android;
  if (!android) return app;
  const onBack = (args: { cancel?: boolean }): void => {
    if (app.controller.tabBack()) args.cancel = true;
  };
  android.on('activityBackPressed', onBack);
  const destroy = app.destroy;
  return {
    ...app,
    destroy() {
      android.off('activityBackPressed', onBack);
      destroy();
    },
  };
}
