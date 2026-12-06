import { renderSettled } from '@ember/renderer';

import { createDocument } from '../src/render.ts';
import { FakeAdapter, type FakeView } from '../src/fake-adapter.ts';
import type { FrameHost, ModalHostOptions, ShowOptions } from '../src/navigator.ts';

export function setup() {
  const adapter = new FakeAdapter();
  const document = createDocument(adapter);
  return { adapter, document };
}

/** Fires a native event on a view and waits for Ember to re-render. */
export async function fire(view: FakeView, event = 'tap', extra: Record<string, unknown> = {}): Promise<void> {
  view.notify(event, extra);
  await renderSettled();
}

export async function type(view: FakeView, value: string): Promise<void> {
  view.type(value);
  await renderSettled();
}

/**
 * NativeScript's Frame, in memory: a stack of pages that fire `navigatedFrom` and `navigatedTo` with
 * `isBackNavigation` as the real one does, honouring clearHistory and backstackVisible, plus modals over the top page.
 */
export class FakeFrame implements FrameHost<FakeView> {
  readonly stack: FakeView[] = [];
  readonly shown: Array<{ page: FakeView } & ShowOptions> = [];
  readonly modals: Array<{ view: FakeView } & ModalHostOptions> = [];
  // The page on screen stays out of the back stack once another is shown when it was shown with backstackVisible: false.
  readonly #hidden = new WeakSet<FakeView>();

  get top(): FakeView {
    return this.stack.at(-1)!;
  }

  show(page: FakeView, options: ShowOptions): void {
    const previous = this.stack.at(-1);
    this.shown.push({ page, ...options });
    previous?.notify('navigatedFrom', { isBackNavigation: false });
    if (options.clearHistory) this.stack.length = 0;
    else if (previous && this.#hidden.has(previous)) this.stack.pop();
    if (!options.backstackVisible) this.#hidden.add(page);
    this.stack.push(page);
    page.notify('navigatedTo', { isBackNavigation: false });
  }

  /** What Frame.goBack() does, and what Android's back button and iOS's swipe do. */
  back(): void {
    if (this.stack.length < 2) return;
    const page = this.stack.pop()!;
    page.notify('navigatedFrom', { isBackNavigation: true });
    this.top.notify('navigatedTo', { isBackNavigation: true });
  }

  showModal(view: FakeView, options: ModalHostOptions): void {
    this.modals.push({ view, ...options });
  }

  closeModal(view: FakeView, result: unknown): void {
    const index = this.modals.findIndex((modal) => modal.view === view);
    if (index === -1) return;
    const [modal] = this.modals.splice(index, 1);
    modal!.onClose(result);
  }

  /** What a swipe down on iOS or the back button on Android does to a modal: it closes with no result. */
  dismissModal(): void {
    const modal = this.modals.pop();
    modal?.onClose();
  }
}
