// Boots Ember on a device: a document whose elements are NativeScript views, a navigator whose screens
// are Frame pages, and the Home screen pushed as the first page.

import { Application, Frame, type Page } from '@nativescript/core';
import { createDocument, Navigator, NativeScriptAdapter, type FrameHost } from 'ember-native-spike';
import Home from 'ember-native-spike/components/Home.gts';

const document = createDocument(new NativeScriptAdapter());

const frame = new Frame();

const host: FrameHost<Page> = {
  show(page, { animated }) {
    frame.navigate({ create: () => page, animated });
  },
  back() {
    frame.goBack();
  },
};

Application.run({
  create() {
    // A Frame queues navigations made before it is loaded and runs them once it is.
    new Navigator(document, host as FrameHost).push(Home, {}, 'home');
    return frame;
  },
});
