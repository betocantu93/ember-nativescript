// Shows screens in a NativeScript Frame, and modals over its current page.
import type { Frame, NavigationTransition, Page, View } from '@nativescript/core';

import type { FrameHost } from './navigator.ts';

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
