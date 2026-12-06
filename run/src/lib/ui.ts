// Small pieces the screens share, as functions for {{nativeView}}: what NativeScript's views do that a template
// doesn't say, such as hiding the page's bar or animating a view in.
import type { View } from '@nativescript/core';

/** A full-bleed screen: no ActionBar, light status bar text, and on iOS no swipe back if `locked`. */
export function bare(locked = false): (view: View) => void {
  return (view) => {
    const page = view.page;
    if (!page) return;
    page.actionBarHidden = true;
    page.statusBarStyle = 'dark';
    page.enableSwipeBackNavigation = !locked;
  };
}

/** Grows a bar from its base, after `delay` ms: up for a column, right for a row. */
export function grow(direction: 'up' | 'right', delay = 0): (view: View) => void {
  return (view) => {
    if (direction === 'up') {
      view.originY = 1;
      view.scaleY = 0.01;
    } else {
      view.originX = 0;
      view.scaleX = 0.01;
    }
    view.animate({ scale: { x: 1, y: 1 }, duration: 700, delay, curve: 'easeOut' }).catch(() => undefined);
  };
}

/** Fades a view in from a little below. */
export function rise(delay = 0): (view: View) => void {
  return (view) => {
    view.opacity = 0;
    view.translateY = 24;
    view
      .animate({ opacity: 1, translate: { x: 0, y: 0 }, duration: 450, delay, curve: 'easeOut' })
      .catch(() => undefined);
  };
}

/**
 * A ring that keeps swelling and fading behind the start button. One beat at a time rather than `iterations:
 * Infinity`, which core turns into the C macro FLT_MAX on iOS.
 */
export function pulse(view: View): () => void {
  let stopped = false;
  let beating: ReturnType<View['animate']> | undefined;
  const beat = (): void => {
    if (stopped) return;
    view.scaleX = 1;
    view.scaleY = 1;
    view.opacity = 0.55;
    beating = view.animate({ scale: { x: 1.55, y: 1.55 }, opacity: 0, duration: 1600, curve: 'easeOut' });
    beating.then(beat, () => undefined);
  };
  beat();
  return () => {
    stopped = true;
    beating?.cancel();
  };
}

/** A number that lands: big and faint, then its size. */
export function pop(view: View): void {
  view.scaleX = 2.2;
  view.scaleY = 2.2;
  view.opacity = 0;
  view.animate({ scale: { x: 1, y: 1 }, opacity: 1, duration: 420, curve: 'spring' }).catch(() => undefined);
}
