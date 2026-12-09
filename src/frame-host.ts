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

  /**
   * NativeScript has no replace: the page on screen is marked to leave the back stack (`backstackVisible: false` on
   * its NavigationEntry, which Frame reads when navigating away from it), then the new page is navigated to.
   * Not yet checked on a device.
   */
  replace(page: View, options: Parameters<FrameHost['show']>[1]): void {
    const current = this.frame.currentEntry;
    if (current) current.backstackVisible = false;
    this.show(page, options);
  }

  /** Back to a page under the top one, dropping those between: Frame.goBack(entry). */
  backTo(page: View, options: { animated: boolean }): void {
    const entry = this.frame.backStack.find((each) => each.resolvedPage === page);
    if (!entry) return;
    if (!options.animated) entry.entry.animated = false;
    this.frame.goBack(entry);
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
