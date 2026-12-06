// Hands the view to a function once its native view exists, for what templates don't cover: animations, focus,
// scrolling to a position, a plugin's API. A view on a page that is still being navigated to has no native view yet
// (core's animations would read `nativeView.layer` from undefined), so the function waits for the view's `loaded`.
//
//   <stackLayout {{nativeView this.fadeIn}} />
//
//   fadeIn = (view: StackLayout) => { view.opacity = 0; view.animate({ opacity: 1, duration: 300 }); };
//
// If the function returns another one, that runs when the element goes away. If the function throws, the error is
// logged and the render goes on: otherwise the modifiers after it, such as a button's {{on 'tap'}}, never install.
import type { ModifierLike } from '@glint/template';
import type { View as NSView } from '@nativescript/core';

import type { NativeElement } from './dom.ts';
import { modifier } from './modifier.ts';

function run(callback: (view: unknown) => void | (() => void), view: unknown): void | (() => void) {
  try {
    return callback(view);
  } catch (error) {
    console.error('{{nativeView}} callback failed:', error instanceof Error ? (error.stack ?? error.message) : error);
    return undefined;
  }
}

const nativeViewModifier = modifier<[(view: unknown) => void | (() => void)]>((element, [callback]) => {
  const view = (element as unknown as NativeElement).view;
  if (view === undefined) return undefined;
  if ((view as { isLoaded?: boolean }).isLoaded !== false) return run(callback, view);

  let cleanup: void | (() => void);
  const loaded = (): void => {
    element.removeEventListener('loaded', loaded);
    cleanup = run(callback, view);
  };
  element.addEventListener('loaded', loaded);
  return () => {
    element.removeEventListener('loaded', loaded);
    cleanup?.();
  };
});

export const nativeView = nativeViewModifier as unknown as abstract new <
  El extends Element = Element,
>() => InstanceType<
  ModifierLike<{
    Element: El;
    // Tags HTML also has (label, button…) keep HTML's element type: their view is typed as NativeScript's View.
    Args: { Positional: [callback: (view: El extends { view: infer View } ? View : NSView) => void | (() => void)] };
  }>
>;
