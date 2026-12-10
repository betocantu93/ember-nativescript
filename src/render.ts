// Renders Ember components into native views with Ember's public `renderComponent`, which takes the
// document to build with (`env.document`). Nothing private from Ember is used here.

import { renderComponent } from '@ember/renderer';

import type { NativeAdapter } from './adapter.ts';
import { NativeDocument, NativeElement } from './dom.ts';
import { setPlatform } from './platform.ts';

// `renderComponent` checks `into instanceof Element` before clearing its target. Neither Node nor
// NativeScript has a global Element, so the shim's element class stands in for it. A browser has one: there the check
// fails, and renderComponent only skips clearing the target, which is a new element anyway.
const globals = globalThis as { Element?: unknown };
globals.Element ??= NativeElement;

export interface NativeRoot<View = unknown> {
  /** The root element; its view is what the toolkit shows. */
  element: NativeElement;
  view: View;
  destroy(): void;
}

export interface RenderNativeOptions {
  document: NativeDocument;
  /** The tag of the root view the component renders into, such as `page` or `stackLayout`. */
  root?: string;
  args?: Record<string, unknown>;
  owner?: object;
  /** An element to render into, made with `document.createElement`, in place of a new `root`. */
  into?: NativeElement;
}

export function createDocument(adapter: NativeAdapter): NativeDocument {
  setPlatform(adapter.platform);
  return new NativeDocument(adapter);
}

export function renderNative<View>(
  component: object,
  { document, root = 'page', args, owner = {}, into }: RenderNativeOptions,
): NativeRoot<View> {
  const element = into ?? document.createElement(root);
  if (!element.view) throw new Error(`[ember-nativescript] <${element.localName}> has no view, so it can't be a root.`);

  const result = renderComponent(component, {
    into: element as unknown as Element,
    owner,
    args,
    env: { document: document as unknown as Document, isInteractive: true, hasDOM: true } as never,
  });

  return {
    element,
    view: element.view as View,
    destroy: () => result.destroy(),
  };
}
