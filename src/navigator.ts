// Screens and modals, the way NativeScript-Vue's navigateTo, navigateBack, showModal and closeModal work.
//
// Each screen is a component rendered into its own <page>, shown through the host (NativeScript's Frame on a
// device, an array in tests). The page's own events keep the stack honest: a page leaves with `navigatedFrom` and
// `isBackNavigation`, whether the back came from here, from Android's back button or from iOS's swipe, and that is
// when its render is destroyed. Pages the Frame drops without a back (clearHistory, backstackVisible: false) are
// destroyed once the next page has arrived (`navigatedTo`).
//
// A modal is a component rendered into a view of its own and shown over the current page. It gets `@closeModal`;
// showModal() resolves with what it passes, or with undefined when the user dismisses it.

import { tracked } from '@glimmer/tracking';

import type { NativeDocument } from './dom.ts';
import { type NativeRoot, renderNative } from './render.ts';

export interface ShowOptions {
  animated: boolean;
  /** The screen being shown, for a host that names it (the web host's URL). Native hosts ignore it. */
  screen?: { component: object; args?: Record<string, unknown>; name: string };
  /** Passed to the host as is: a NativeScript NavigationTransition. */
  transition?: unknown;
  clearHistory: boolean;
  backstackVisible: boolean;
}

export interface ModalHostOptions {
  fullscreen: boolean;
  animated: boolean;
  stretched: boolean;
  /** The host calls this once the modal is gone, with the result it was closed with (none when dismissed). */
  onClose: (result?: unknown) => void;
}

export interface FrameHost<View = unknown> {
  show(page: View, options: ShowOptions): void;
  back(): void;
  /** Shows `page` in place of the one on top, which leaves the stack (the routing tree's replaceWith). */
  replace?(page: View, options: ShowOptions): void;
  /** Goes back to `page`, a page under the top one, dropping every page above it at once. */
  backTo?(page: View, options: { animated: boolean }): void;
  showModal(view: View, options: ModalHostOptions): void;
  closeModal(view: View, result: unknown): void;
}

export interface NavigateOptions {
  args?: Record<string, unknown>;
  /** A name for the screen, for `navigator.current` and tests. */
  name?: string;
  /** Animates the change of page. Defaults to true except for the first screen. */
  animated?: boolean;
  transition?: unknown;
  /** Drops every screen before this one: there is nothing to go back to. */
  clearHistory?: boolean;
  /** False to leave this screen out of the back stack once the next one is shown (a splash, a login). */
  backstackVisible?: boolean;
}

export interface ModalOptions {
  args?: Record<string, unknown>;
  fullscreen?: boolean;
  animated?: boolean;
  stretched?: boolean;
  /** The tag of the view the modal renders into. */
  root?: string;
}

interface Screen {
  name: string;
  root: NativeRoot;
  backstackVisible: boolean;
  /** Stops listening to the page and destroys the render. */
  release(): void;
}

interface NavigatedData {
  isBackNavigation?: boolean;
}

export class Navigator {
  /** How many screens are in the stack. */
  @tracked depth = 0;
  /** The name of the screen on top. */
  @tracked current: string | undefined;
  /** How many modals are open. */
  @tracked modals = 0;
  readonly #stack: Screen[] = [];
  readonly #closers: Array<(result?: unknown) => void> = [];
  // Screens the Frame dropped without a back, destroyed when the next page has arrived.
  #dropped: Screen[] = [];

  constructor(
    readonly document: NativeDocument,
    readonly host: FrameHost,
    readonly owner: object = {},
  ) {}

  get canGoBack(): boolean {
    return this.depth > 1;
  }

  navigate = (component: object, options: NavigateOptions = {}): NativeRoot => {
    const root = renderNative(component, {
      document: this.document,
      root: 'page',
      owner: this.owner,
      args: { ...options.args, nav: this },
    });
    const onNavigatedTo = (): void => this.#destroyDropped();
    const onNavigatedFrom = (data: unknown): void => {
      if ((data as NavigatedData).isBackNavigation) this.#popped(screen);
    };
    const screen: Screen = {
      name: options.name ?? 'screen',
      root,
      backstackVisible: options.backstackVisible ?? true,
      release() {
        root.element.removeEventListener('navigatedTo', onNavigatedTo);
        root.element.removeEventListener('navigatedFrom', onNavigatedFrom);
        root.destroy();
      },
    };
    const previous = this.#stack.at(-1);

    if (options.clearHistory) this.#dropped.push(...this.#stack.splice(0));
    else if (previous && !previous.backstackVisible) this.#dropped.push(this.#stack.pop()!);

    root.element.addEventListener('navigatedTo', onNavigatedTo);
    root.element.addEventListener('navigatedFrom', onNavigatedFrom);

    this.#stack.push(screen);
    this.#changed();
    this.host.show(root.view, {
      animated: options.animated ?? this.#stack.length + this.#dropped.length > 1,
      transition: options.transition,
      clearHistory: options.clearHistory ?? false,
      backstackVisible: screen.backstackVisible,
      screen: { component, args: options.args, name: screen.name },
    });
    return root;
  };

  /** Goes back a screen. The screen is destroyed when its page has left. */
  back = (): void => {
    if (this.#stack.length > 1) this.host.back();
  };

  showModal = <Result = unknown>(component: object, options: ModalOptions = {}): Promise<Result | undefined> => {
    return new Promise((resolve) => {
      let open = true;
      let root: NativeRoot | undefined;

      const closeModal = (result?: unknown): void => {
        if (open && root) this.host.closeModal(root.view, result);
      };
      const onClose = (result?: unknown): void => {
        if (!open) return;
        open = false;
        this.#closers.splice(this.#closers.indexOf(closeModal), 1);
        this.modals = this.#closers.length;
        root?.destroy();
        resolve(result as Result | undefined);
      };

      root = renderNative(component, {
        document: this.document,
        root: options.root ?? 'contentView',
        owner: this.owner,
        args: { ...options.args, nav: this, closeModal },
      });
      this.#closers.push(closeModal);
      this.modals = this.#closers.length;
      this.host.showModal(root.view, {
        fullscreen: options.fullscreen ?? false,
        animated: options.animated ?? true,
        stretched: options.stretched ?? false,
        onClose,
      });
    });
  };

  /** Closes the modal on top with a result, as its own `@closeModal` would. */
  closeModal = (result?: unknown): void => {
    this.#closers.at(-1)?.(result);
  };

  /** Destroys every screen, and closes open modals with no result. For a frame that goes away (a tab's). */
  destroy = (): void => {
    for (const screen of [...this.#stack.splice(0), ...this.#dropped.splice(0)]) screen.release();
    this.#changed();
    for (const close of [...this.#closers].reverse()) close();
  };

  #popped(screen: Screen): void {
    const index = this.#stack.indexOf(screen);
    if (index === -1) return;
    this.#stack.splice(index, 1);
    this.#changed();
    screen.release();
  }

  #changed(): void {
    this.depth = this.#stack.length;
    this.current = this.#stack.at(-1)?.name;
  }

  #destroyDropped(): void {
    for (const screen of this.#dropped.splice(0)) screen.release();
  }
}
