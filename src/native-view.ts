// Hands the native view to a function once the element is in the tree, for what templates don't cover: animations,
// focus, scrolling to a position, a plugin's API.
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

const nativeViewModifier = modifier<[(view: unknown) => void | (() => void)]>((element, [callback]) => {
  const view = (element as unknown as NativeElement).view;
  if (view === undefined) return undefined;
  try {
    return callback(view);
  } catch (error) {
    console.error('{{nativeView}} callback failed:', error instanceof Error ? (error.stack ?? error.message) : error);
    return undefined;
  }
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
