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
   * NativeScript has no replace: the page on screen (or the latest forward navigation still in `_navigationQueue`) is
   * marked to leave the back stack (`backstackVisible: false` on its NavigationEntry, which Frame reads when
   * navigating away from it), then the new page is navigated to. Not yet checked on a device.
   */
  replace(page: View, options: Parameters<FrameHost['show']>[1]): void {
    const queue = (
      this.frame as unknown as {
        _navigationQueue?: Array<{ isBackNavigation?: boolean; entry?: { entry?: { backstackVisible?: boolean } } }>;
      }
    )._navigationQueue;
    let queuedEntry: { backstackVisible?: boolean } | undefined;
    if (queue) {
      for (let index = queue.length - 1; index >= 0; index--) {
        const ctx = queue[index];
        if (ctx && !ctx.isBackNavigation && ctx.entry?.entry) {
          queuedEntry = ctx.entry.entry;
          break;
        }
      }
    }
    const target = queuedEntry ?? this.frame.currentEntry;
    if (target) target.backstackVisible = false;
    this.show(page, options);
  }

  /** Back to a page under the top one, dropping those between: Frame.goBack(entry). */
  backTo(page: View, options: { animated: boolean }): void {
    const entry = this.frame.backStack.find((each) => each.resolvedPage === page);
    if (!entry) return;
    // iOS _goBackCore reads `animated` from the outgoing `currentEntry`, not from the destination backstack entry.
    if (!options.animated && this.frame.currentEntry) this.frame.currentEntry.animated = false;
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
