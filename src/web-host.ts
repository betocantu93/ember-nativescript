// Shows screens in a browser the way NativeScript's Frame does on a phone: a stack of pages, the new one sliding in
// over the last, back sliding it out; modals as a sheet over the page. The root frame also keeps the browser's history
// in step: each screen is a history entry, so the browser's back button is a back, and a screen with a route has its
// own URL (see web-router.ts). Frames inside a screen (a tab's) keep their stack to themselves.

import type { FrameHost, ModalHostOptions, ShowOptions } from './navigator.ts';
import { emit, emitLoaded } from './web-adapter.ts';
import type { WebRouter } from './web-router.ts';

/** What the host asks of a router: a WebRouter's routes table, or Ember's router in the full Application. */
export type ScreenUrls = Pick<WebRouter, 'pathFor' | 'titleFor' | 'href'> & {
  /** Shows the screen a URL names. May finish later, as Ember's router does: the host waits for it. */
  open(pathname: string, options: { replace: boolean }): unknown;
};

type View = HTMLElement;

interface Entry {
  page: View;
  backstackVisible: boolean;
  /** The document's title on this screen, put back when a back shows it again. */
  title?: string;
}

interface Modal {
  view: View;
  backdrop: HTMLElement;
  onClose: (result?: unknown) => void;
}

interface HistoryState {
  /** Which app's entries these are: entries from before a reload or a clearHistory aren't ours. */
  app: string;
  /** How many screens deep this entry is, from 1. */
  depth: number;
  modal?: boolean;
}

const DURATION = 280;
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/** Moves between screens in a browser. With a router, it keeps the URL and the browser's history in step. */
export class WebFrameHost implements FrameHost<View> {
  readonly #stack: Entry[] = [];
  readonly #modals: Modal[] = [];
  #app = Math.random().toString(36).slice(2);
  // A back the host started itself through history.back(): its popstate is already handled.
  #ignorePops = 0;
  // Set while the browser's forward button re-opens a screen: the history entry is already there.
  #restoring = false;

  constructor(
    readonly frame: View,
    readonly router?: ScreenUrls,
  ) {
    if (router) addEventListener('popstate', this.#onPopState);
  }

  show(page: View, options: ShowOptions): void {
    const previous = this.#stack.at(-1);
    const dropped = options.clearHistory
      ? this.#stack.splice(0)
      : previous && !previous.backstackVisible
        ? [this.#stack.pop()!]
        : [];
    this.#stack.push({ page, backstackVisible: options.backstackVisible });

    if (this.router) this.#record(options);

    page.classList.add('ns-current');
    this.frame.append(page);
    emitLoaded(page);
    if (previous) emit(previous.page, 'navigatingFrom', { isBackNavigation: false });
    emit(page, 'navigatingTo', { isBackNavigation: false });

    const finish = (): void => {
      // A back during the slide (a loading page taken off at once) showed the previous page again: it stays shown.
      if (previous && this.#stack.at(-1)?.page !== previous.page) {
        previous.page.classList.remove('ns-current');
        previous.page.inert = true;
        emit(previous.page, 'navigatedFrom', { isBackNavigation: false });
      }
      for (const entry of dropped) entry.page.remove();
      emit(page, 'navigatedTo', { isBackNavigation: false });
    };

    if (!options.animated || !previous || prefersLessMotion()) return finish();
    slideIn(page, previous.page, options).then(finish);
  }

  /**
   * Shows a page in place of the top one, which leaves at once; with NativeScript's `slideRight` transition (a back the
   * browser made to a page the stack didn't have), the old one slides out as a back's would.
   */
  replace(page: View, options: ShowOptions): void {
    const previous = this.#stack.pop();
    this.#stack.push({ page, backstackVisible: options.backstackVisible });
    page.classList.add('ns-current');
    this.frame.append(page);
    emitLoaded(page);
    const finish = (): void => {
      if (previous) {
        emit(previous.page, 'navigatedFrom', { isBackNavigation: false });
        previous.page.remove();
      }
      emit(page, 'navigatedTo', { isBackNavigation: false });
    };
    if (!options.animated || !previous || !isBack(options) || prefersLessMotion()) return finish();
    slideIn(page, previous.page, options).then(finish);
  }

  /** Back to `page`: the pages between it and the top one go at once, the top one slides out. */
  backTo(page: View, options: { animated: boolean }): void {
    const index = this.#stack.findIndex((entry) => entry.page === page);
    if (index === -1 || index >= this.#stack.length - 1) return;
    for (const entry of this.#stack.splice(index + 1, this.#stack.length - index - 2)) entry.page.remove();
    this.#pop(options.animated);
  }

  back(): void {
    if (this.#stack.length < 2) return;
    // With history, the browser goes back and the popstate does the rest, as when the user presses back.
    if (this.router && history.state?.app === this.#app) history.back();
    else this.#pop(true);
  }

  // The top page leaves: it's destroyed by the navigator on navigatedFrom with isBackNavigation.
  #pop(animated: boolean): void {
    const leaving = this.#stack.pop();
    const showing = this.#stack.at(-1);
    if (!leaving || !showing) return;

    showing.page.inert = false;
    showing.page.classList.add('ns-current');
    if (showing.title) document.title = showing.title;
    emit(leaving.page, 'navigatingFrom', { isBackNavigation: true });
    emit(showing.page, 'navigatingTo', { isBackNavigation: true });

    const finish = (): void => {
      leaving.page.remove();
      emit(leaving.page, 'navigatedFrom', { isBackNavigation: true });
      emit(showing.page, 'navigatedTo', { isBackNavigation: true });
    };
    if (!animated || prefersLessMotion()) return finish();
    slide(leaving.page, ['0%', '100%'], showing.page, ['-30%', '0%']).then(finish);
  }

  showModal(view: View, options: ModalHostOptions): void {
    const backdrop = document.createElement('div');
    backdrop.className = 'ns-modal-backdrop';
    view.classList.add(options.fullscreen ? 'ns-modal-fullscreen' : 'ns-modal');
    backdrop.append(view);
    // A tap outside the sheet dismisses it, as a swipe down does on iOS.
    backdrop.addEventListener('click', (click) => {
      if (click.target === backdrop) this.#dismiss(view, undefined, true);
    });
    (this.frame.closest('.ns-app') ?? document.body).append(backdrop);
    this.#modals.push({ view, backdrop, onClose: options.onClose });

    if (this.router) history.pushState(this.#state(this.#stack.length, true), '', location.href);
    emitLoaded(view);
    if (options.animated && !prefersLessMotion()) {
      view.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], {
        duration: DURATION,
        easing: EASE,
      });
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DURATION });
    }
  }

  closeModal(view: View, result: unknown): void {
    this.#dismiss(view, result, true);
  }

  // Closes a modal. `fromApp` when the app or a tap closed it: then its history entry goes too.
  #dismiss(view: View, result: unknown, fromApp: boolean): void {
    const index = this.#modals.findIndex((modal) => modal.view === view);
    if (index === -1) return;
    const [modal] = this.#modals.splice(index, 1);
    if (fromApp && this.router && history.state?.modal && history.state.app === this.#app) {
      this.#ignorePops++;
      history.back();
    }
    const done = (): void => modal!.backdrop.remove();
    if (prefersLessMotion()) done();
    else
      Promise.all([
        modal!.view.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], {
          duration: DURATION,
          easing: EASE,
        }).finished,
        modal!.backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURATION }).finished,
      ]).then(done, done);
    modal!.onClose(result);
  }

  // The browser's back or forward button.
  #onPopState = (event: PopStateEvent): void => {
    if (this.#ignorePops > 0) {
      this.#ignorePops--;
      return;
    }
    const state = event.state as HistoryState | null;
    const top = this.#modals.at(-1);
    if (top) return this.#dismiss(top.view, undefined, false);

    if (!state || state.app !== this.#app) {
      // An entry from before a reload or a clearHistory: there's no screen for it, so show what the URL says.
      this.router?.open(location.pathname, { replace: true });
      return;
    }
    if (state.depth < this.#stack.length) {
      while (this.#stack.length > Math.max(state.depth, 1)) this.#pop(this.#stack.length === state.depth + 1);
    } else if (state.depth > this.#stack.length) {
      // Forward: open the screen the URL names again. Its history entry is already there, so the screen replaces it,
      // whenever it arrives.
      this.#restoring = true;
      const done = (): void => {
        this.#restoring = false;
      };
      let opening: unknown;
      try {
        opening = this.router?.open(location.pathname, { replace: false });
      } finally {
        if (isThenable(opening)) opening.then(done, done);
        else done();
      }
    }
  };

  // The history entry for a screen just shown: pushed, or replacing the current one for the first screen, after
  // clearHistory, and when the browser already moved (forward).
  #record(options: ShowOptions): void {
    const path = this.router!.pathFor(options.screen) ?? location.pathname;
    const state = this.#state(this.#stack.length);
    const replace = this.#restoring || this.#stack.length === 1 || options.clearHistory;
    if (options.clearHistory) this.#app = state.app = Math.random().toString(36).slice(2);
    if (replace) history.replaceState(state, '', this.router!.href(path));
    else history.pushState(state, '', this.router!.href(path));
    const title = this.router!.titleFor(options.screen);
    if (title) document.title = this.#stack.at(-1)!.title = title;
  }

  #state(depth: number, modal = false): HistoryState {
    return { app: this.#app, depth, ...(modal ? { modal } : {}) };
  }

  /** Stops following the browser's history. */
  destroy(): void {
    removeEventListener('popstate', this.#onPopState);
  }
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  value !== null && typeof value === 'object' && typeof (value as PromiseLike<unknown>).then === 'function';

function prefersLessMotion(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Whether a page comes in as a back would show it: NativeScript's `slideRight` transition. */
const isBack = (options: ShowOptions): boolean =>
  (options.transition as { name?: unknown } | undefined)?.name === 'slideRight';

// A page coming in: from the right over the one on screen, or, as a back, from the left, the one on screen sliding out
// to the right.
function slideIn(page: View, previous: View, options: ShowOptions): Promise<unknown> {
  return isBack(options)
    ? slide(page, ['-30%', '0%'], previous, ['0%', '100%'], true)
    : slide(page, ['100%', '0%'], previous, ['0%', '-30%']);
}

// The incoming page slides over the outgoing one, which moves a little the other way, as UINavigationController does.
// `underOnTop` keeps the outgoing page over the incoming one while they move (a back).
function slide(
  moving: View,
  movingX: [string, string],
  under: View,
  underX: [string, string],
  underOnTop = false,
): Promise<unknown> {
  const timing = { duration: DURATION, easing: EASE };
  const frames = ([from, to]: [string, string]) => [
    { transform: `translateX(${from})` },
    { transform: `translateX(${to})` },
  ];
  if (underOnTop) under.style.zIndex = '1';
  return Promise.all([moving.animate(frames(movingX), timing).finished, under.animate(frames(underX), timing).finished])
    .catch(() => undefined)
    .finally(() => {
      if (underOnTop) under.style.zIndex = '';
    });
}
