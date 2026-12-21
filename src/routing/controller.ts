// The routing tree's controller: Ember's router decides where the app is, and this keeps the tree of pages in step,
// both ways.
//
// - Router → tree. Each finished transition (`routeDidChange`) is reconciled into the tree, level by level: in each
//   stack, the top entry with the same routes and params is kept, one below is popped back to, and otherwise a page is
//   pushed (or put in place of the top one when the router replaced the URL). Tabs select the destination's tab.
//   Reconciling is idempotent: reconciling the same destination twice changes nothing.
// - Tree → router. A page that leaves natively (Android's back, iOS's swipe, a modal swiped down, a tab tapped) changes
//   the tree first; the router then follows, to the newly focused page with the models that page already has, so its
//   `model()` doesn't run again.
// - On the web, each history entry's state holds the tree's snapshot. Back and forward restore it (by keys: pages kept
//   stay, pages missing come back as placeholders) and the router follows. A reload restores the snapshot the same way,
//   and renders only the focused page; the others fill in when revealed.
//
// The Ember API all this needs is in ember-api.ts.

import type ApplicationInstance from '@ember/application/instance';
import { renderSettled } from '@ember/renderer';
import type RouterService from '@ember/routing/router-service';
import type Transition from '@ember/routing/transition';

import RouteError from '../../components/RouteError.gts';
import EntryPage from '../../components/routing/EntryPage.gts';
import type { NativeDocument, NativeElement, NativeNode } from '../dom.ts';
import type { FrameHost } from '../navigator.ts';
import { type NativeRoot, renderNative } from '../render.ts';
import {
  chainOf,
  controllerOf,
  explainOutletError,
  isErrorSubstate,
  isLoadingSubstate,
  isSubstate,
  keepModels,
  type Level,
  lookupTemplate,
  presentationOf,
  queryOf,
  substateParent,
  templateNameOf,
  type TreeLocation,
  type UrlMethod,
} from './ember-api.ts';
import { type HistoryPort, isTreeState, type TreeHistoryState } from './history.ts';
import {
  activeStack,
  type BackAction,
  backAction,
  backActionFrom,
  diffStack,
  entriesIn,
  entryFromSnap,
  focusedKeyOf,
  focusedLeaf,
  focusedLeafOf,
  focusedPath,
  keysInSnap,
  type Nav,
  type NavSnap,
  planStack,
  popTo,
  push,
  replaceTop,
  snapshot,
  StackNav,
  type TabsBackBehavior,
  TabsNav,
  TreeEntry,
} from './tree.ts';

interface Context {
  method: UrlMethod;
  query: Record<string, unknown>;
  url: string;
  animated: boolean;
  /** Written to history with replaceState: the first screen, or a back or forward the browser already made. */
  replaceHistory: boolean;
  seq: number;
  /** A `push` link's stack: a new page goes on it even when one with the same routes and params is there. */
  pushIn?: StackNav;
}

/** How a link goes to its route. */
export type LinkMethod = 'navigate' | 'push' | 'replace';

/** Where a link goes. */
export interface LinkTarget {
  route: string;
  models?: readonly unknown[];
  query?: Record<string, unknown>;
  /**
   * `navigate` (the default): a page that shows the route below in a focused stack, or as another tab's page, is gone
   * back to, with its models; otherwise the router goes there. `push`: a new page on the stack of the link's page,
   * even when one with the same routes and params is there. `replace`: the router's `replaceWith`.
   */
  method?: LinkMethod;
}

interface Pending {
  chain: Level[];
  context: Context;
}

interface NavigatedData {
  isBackNavigation?: boolean;
}

interface TabsBinding {
  element: NativeElement;
  /** Each tab's frame, by its element: which tab a selected index is, while items come and go. */
  routeOf: Map<NativeElement, string>;
}

export interface TabsOptions {
  backBehavior?: TabsBackBehavior;
}

/** What `<Tabs>` holds of the tabs it attached. */
export interface TabsHandle {
  /** New options; with `routes`, the tabs changed: the frames for them are rendered. */
  update(options: TabsOptions, routes?: readonly string[]): void;
  detach(): void;
}

const controllers = new WeakMap<NativeDocument, NavigationController>();

/** How many keys of the entries before it a history entry keeps. */
const TRAIL = 50;
/** How long a rewind waits for its popstate before it writes anyway. */
const REWIND_TIMEOUT = 1000;
/** How long an animated pop waits for `navigatedFrom` before releasing its page anyway. */
const POP_RELEASE_TIMEOUT = 1000;

/** The keys of the history entries before this one, oldest first: none from a state an older version wrote. */
/** NativeScript's transition for a page that comes in as a back shows one: from the left. The web host follows it. */
const BACK_TRANSITION = { name: 'slideRight' };

/** A `<Tabs>`'s frames, one per `<tabViewItem>`, in order. */
const framesOf = (element: NativeElement): NativeElement[] =>
  element.childNodes
    .filter((node): node is NativeElement => (node as NativeElement).localName === 'tabViewItem')
    .map((item) => item.childNodes.find((node) => (node as NativeElement).localName === 'frame') as NativeElement);

/** Models, less the event data `{{on}}` adds after them: NativeScript's (`eventName`) or the DOM's. */
const withoutEvent = (models: unknown[]): unknown[] => {
  const last = models.at(-1);
  const isEvent =
    !!last &&
    typeof last === 'object' &&
    (typeof (last as { eventName?: unknown }).eventName === 'string' ||
      (typeof Event !== 'undefined' && last instanceof Event));
  return isEvent ? models.slice(0, -1) : models;
};

/** A link's models, then its query params, as the router's methods take them. */
const linkArgs = (target: LinkTarget): unknown[] => [
  ...(target.models ?? []),
  ...(target.query ? [{ queryParams: target.query }] : []),
];

const trailOf = (state: TreeHistoryState): string[] =>
  Array.isArray(state.trail) ? state.trail.filter((key): key is string => typeof key === 'string') : [];

/** What a page gets as `@nav`: its own place in the tree. */
export class EntryNavigation {
  constructor(
    readonly controller: NavigationController,
    readonly entry: TreeEntry,
  ) {}

  get key(): string {
    return this.entry.key;
  }

  /** Whether a back from this page has somewhere to go. */
  get canGoBack(): boolean {
    return backActionFrom(this.entry) !== undefined;
  }

  /**
   * Leaves this page, as the system's back would; at the root of its stack, leaves the stack's page, or, at the root of
   * a tab other than the first, goes to the first tab.
   */
  back = (): void => {
    this.controller.backFrom(this.entry);
  };

  /**
   * Goes to a route as a link does: back to a page that shows it, if there is one; otherwise the router goes there. An
   * event's data after the models (`{{on 'tap' (fn @nav.navigate 'route' id)}}`) isn't one of them.
   */
  navigate = (route: string, ...models: unknown[]): Promise<void> =>
    this.controller.navigate({ route, models: withoutEvent(models), method: 'navigate' }, this.entry);

  /** Goes to a route on a new page in this page's stack, even when a page there shows it. */
  push = (route: string, ...models: unknown[]): Promise<void> =>
    this.controller.navigate({ route, models: withoutEvent(models), method: 'push' }, this.entry);
}

export interface NavigationControllerOptions {
  instance: ApplicationInstance;
  router: RouterService;
  location: TreeLocation;
  document: NativeDocument;
  /** Where the root stack's pages go: the app's Frame. */
  host: FrameHost;
  /** The browser's history, on the web. None on a phone. */
  history?: HistoryPort;
}

export class NavigationController {
  readonly root = new StackNav();
  /** Errors a reconcile ran into, also logged: an error in a router event would end the app. */
  readonly errors: string[] = [];
  /** Every page rendered, by entry key, for tests that count renders. */
  renders = 0;

  readonly instance: ApplicationInstance;
  readonly router: RouterService;
  readonly location: TreeLocation;
  readonly document: NativeDocument;
  readonly history: HistoryPort | undefined;

  readonly #hosts = new WeakMap<StackNav, FrameHost>();
  readonly #pages = new Map<TreeEntry, NativeRoot>();
  readonly #pageListeners = new WeakMap<TreeEntry, { element: NativeElement; off: () => void }>();
  readonly #releasing = new Set<() => void>();
  readonly #entryOf = new WeakMap<NativeElement, TreeEntry>();
  readonly #navs = new WeakMap<TreeEntry, EntryNavigation>();
  readonly #pending = new Map<TreeEntry, Pending>();
  readonly #tabs = new WeakMap<TabsNav, TabsBinding>();
  /** Transitions started by a browser popstate: their history entry is already there. */
  readonly #popTransitions = new WeakSet<object>();
  /** Transitions a `push` link started, with the stack the new page goes on. */
  readonly #pushTransitions = new WeakMap<object, StackNav>();
  #animate = true;
  #startingPop = false;
  #first = true;
  #reconcileSeq = 0;
  #historyWritten = false;
  /** The router's transitions under way, for a loading page to know whether one is still coming. */
  readonly #inFlight = new Set<Transition>();
  /** The depth of the history entry on screen, as the tree wrote or restored it. */
  #depth: number | undefined;
  /** This reconcile put a page in an error page's place. */
  #replacedError = false;
  /** Counts the router's transitions, so a follow knows when another one (a redirect) took over from it. */
  #transitions = 0;
  #work: Promise<unknown> = Promise.resolve();
  #stopPop: (() => void) | undefined;
  /** A history write waiting for a rewind's popstate. */
  #writing: Promise<void> | undefined;
  /** Takes the popstate a rewind brings instead of following it. */
  #skipPop: (() => void) | undefined;

  constructor(options: NavigationControllerOptions) {
    this.instance = options.instance;
    this.router = options.router;
    this.location = options.location;
    this.document = options.document;
    this.history = options.history;
    this.#hosts.set(this.root, options.host);
    controllers.set(this.document, this);
    this.#stopPop = this.history?.onPop(this.#onPop);
  }

  static for(document: NativeDocument): NavigationController {
    const controller = controllers.get(document);
    if (!controller) {
      throw new Error(
        '[ember-nativescript] <Stack> and <Tabs> render inside a route template of an app started with the routing ' +
          'tree (createNativeTreeApplication, createWebTreeApplication or startTreeApplication).',
      );
    }
    return controller;
  }

  // Router → tree ---------------------------------------------------------------------------------------------------

  onRouteWillChange = (transition: Transition): void => {
    // A failed transition's error substate: Ember enters it in place, the URL unchanged.
    const to = transition.to;
    if (transition.isIntermediate && to && isErrorSubstate(to.name)) this.#errorSubstate(to.name);
    // A slow transition's loading substate: a provisional page at once.
    if (transition.isIntermediate && to && isLoadingSubstate(to.name)) this.#loadingSubstate(to.name);
    if (transition.isIntermediate || transition.isAborted) return;
    // A transition that doesn't finish (aborted, failed, redirected) leaves no loading page behind.
    this.#inFlight.add(transition);
    Promise.resolve(transition).then(
      () => this.#inFlight.delete(transition),
      () => {
        this.#inFlight.delete(transition);
        this.#transitionEnded();
      },
    );
    this.location.lastMethod = undefined;
    this.#transitions++;
  };

  onRouteDidChange = (transition: Transition): void => {
    // A handled error (an error substate) sends routeDidChange for the transition rolled back: nothing moved.
    if (transition.isIntermediate || transition.isAborted || !transition.to) return;
    const replaceHistory = this.#startingPop || this.#popTransitions.has(transition);
    const pushIn = this.#pushTransitions.get(transition);
    this.reconcile(transition.to as Parameters<typeof chainOf>[0], { replaceHistory, pushIn });
  };

  /** Shows the router's destination: the chain of routes `to` ends. */
  reconcile(
    to: Parameters<typeof chainOf>[0] | null | undefined,
    options?: { replaceHistory?: boolean; pushIn?: StackNav; method?: UrlMethod },
  ): void {
    if (!to) return;
    if (isSubstate(to.name)) return;
    try {
      const chain = chainOf(to, this.instance);
      const context: Context = {
        method: options?.method ?? this.location.lastMethod ?? 'push',
        query: queryOf(to),
        url: this.router.currentURL ?? '/',
        animated: this.#animate && !this.#first,
        replaceHistory: this.#first || Boolean(options?.replaceHistory),
        seq: ++this.#reconcileSeq,
        pushIn: options?.pushIn,
      };
      this.#first = false;
      this.#replacedError = false;
      this.#reconcileStack(this.root, chain, context);
      if (this.#replacedError) context.method = 'replace';
      this.#dropTransient();
      this.#commit(context);
    } catch (error) {
      this.#fail(error);
    }
  }

  #reconcileStack(stack: StackNav, chain: Level[], context: Context): void {
    const { span, rest } = this.#span(chain);
    let plan: ReturnType<typeof planStack> =
      context.pushIn === stack ? { kind: 'push' } : planStack(stack, span, context.method);
    // An error page isn't a page to go back to: the next page takes its place, and its history entry's. A loading page
    // is the transition's own: its page fills it, without a second slide.
    let filling = false;
    if (plan.kind === 'push' && stack.top?.transient) {
      if (stack.top.error) this.#replacedError = true;
      else filling = true;
      plan = { kind: 'replace' };
    }
    let entry: TreeEntry;
    if (plan.kind === 'keep') {
      entry = stack.top!;
    } else if (plan.kind === 'popTo') {
      this.#pop(stack, plan.index, context.animated);
      entry = stack.top!;
      // A replace takes the focused page's place: once a pop took it off (a modal, a login closing), the pages under
      // the one that shows now are pushed, not put in the place of another.
      if (context.method === 'replace') context = { ...context, method: 'push' };
    } else {
      entry = new TreeEntry({
        levels: span,
        url: context.url,
        query: context.query,
        modal: presentationOf(this.instance, span.at(-1)!.name) === 'modal',
      });
      if (plan.kind === 'replace') this.#replace(stack, entry, context.animated && !filling);
      else this.#push(stack, entry, context.animated);
    }
    this.#fill(entry, span, context);
    if (rest.length) this.#into(entry, rest, context);
  }

  // The routes of the chain one entry shows: up to the first with a template (a page, or a layout whose page holds the
  // next navigator). Routes without one are transparent: their children belong to the navigator above.
  #span(chain: Level[]): { span: Level[]; rest: Level[] } {
    for (let index = 0; index < chain.length; index++) {
      if (index === chain.length - 1 || lookupTemplate(this.instance, chain[index]!.name)) {
        return { span: chain.slice(0, index + 1), rest: chain.slice(index + 1) };
      }
    }
    throw new Error('[ember-nativescript] An empty chain of routes.');
  }

  #fill(entry: TreeEntry, span: Level[], context: Context): void {
    entry.levels = span.map((level) => ({ ...level }));
    entry.url = context.url;
    entry.query = context.query;
    if (entry.status !== 'ready') entry.status = 'ready';
  }

  // The rest of the chain goes in the entry's navigator; until its page renders one (a placeholder filling in), it
  // waits on the entry.
  #into(entry: TreeEntry, rest: Level[], context: Context): void {
    const nav = entry.child;
    if (!nav) {
      this.#pending.set(entry, { chain: rest, context });
      return;
    }
    if (nav.kind === 'stack') {
      this.#reconcileStack(nav, rest, context);
      return;
    }
    const branch = nav.branch(rest[0]!.name);
    // A replace into another tab doesn't replace that tab's page: the focused page is in the tab that was active.
    const method = nav.active === branch.tab!.route ? context.method : 'push';
    this.#select(nav, branch.tab!.route);
    this.#reconcileStack(branch, rest, {
      ...context,
      method,
      animated: context.animated && branch.entries.length > 0,
    });
  }

  // After a reconcile: once pages rendered (a placeholder's layout renders its navigator then), the entries that wait
  // get their routes, the layouts that rendered none say so, and the history entry is written.
  #commit(context: Context): void {
    this.#work = this.#work.then(() => this.#settle(context)).catch((error: unknown) => this.#fail(error));
  }

  async #settle(context: Context): Promise<void> {
    // Each round renders what the last one filled in: a layout's navigator appears, and its routes go in it, which may
    // fill in a layout deeper down. An entry still waiting after a whole render never got a navigator.
    for (let round = 0; this.#pending.size > 0 || round === 0; round++) {
      const waiting = new Set(this.#pending.keys());
      await renderSettled();
      await Promise.resolve();
      this.#flush();
      for (const entry of waiting) {
        const pending = this.#pending.get(entry);
        if (!pending || pending.context.seq > context.seq) continue;
        this.#pending.delete(entry);
        const template = templateNameOf(this.instance, entry.route);
        this.#fail(
          new Error(
            `[ember-nativescript] The route '${entry.route}' has child routes, so templates/${template}.gts must ` +
              `render <Stack /> or <Tabs /> where they go.`,
          ),
        );
      }
    }
    if (context.seq === this.#reconcileSeq) this.#writeHistory(context);
  }

  #flush(): void {
    for (const [entry, pending] of [...this.#pending]) {
      if (!entry.child) continue;
      this.#pending.delete(entry);
      this.#into(entry, pending.chain, pending.context);
    }
  }

  // Pages ----------------------------------------------------------------------------------------------------------

  #host(stack: StackNav): FrameHost {
    const host = this.#hosts.get(stack);
    if (!host) throw new Error('[ember-nativescript] A stack with no frame to show its pages in.');
    return host;
  }

  #render(entry: TreeEntry): NativeRoot {
    const route = entry.route;
    const template = lookupTemplate(this.instance, route);
    const templateName = templateNameOf(this.instance, route);
    let message: string | undefined;
    if (!template) {
      message = `[ember-nativescript] The route '${route}' has no template to show: add templates/${templateName}.gts.`;
      console.error(message);
    }
    const element = this.document.createElement('page');
    this.#entryOf.set(element, entry);
    let root: NativeRoot;
    try {
      root = renderNative(EntryPage, {
        document: this.document,
        into: element,
        owner: this.instance,
        args: {
          entry,
          page: template ?? RouteError,
          message,
          controller: controllerOf(this.instance, route),
          nav: this.navFor(entry),
          loading: lookupTemplate(this.instance, 'loading'),
        },
      });
    } catch (error) {
      throw explainOutletError(error, templateName);
    }
    this.renders++;
    this.#pages.set(entry, root);
    let off = (): void => {};
    if (!entry.modal) {
      const onNavigatedFrom = (data: unknown): void => {
        if ((data as NavigatedData).isBackNavigation) this.#leftNatively(entry);
      };
      element.addEventListener('navigatedFrom', onNavigatedFrom);
      off = () => element.removeEventListener('navigatedFrom', onNavigatedFrom);
    }
    this.#pageListeners.set(entry, { element, off });
    return root;
  }

  navFor(entry: TreeEntry): EntryNavigation {
    let nav = this.#navs.get(entry);
    if (!nav) this.#navs.set(entry, (nav = new EntryNavigation(this, entry)));
    return nav;
  }

  /** The page an entry rendered into, for tests. */
  pageOf(entry: TreeEntry): NativeRoot | undefined {
    return this.#pages.get(entry);
  }

  #push(stack: StackNav, entry: TreeEntry, animated: boolean, clearHistory = false, transition?: unknown): void {
    push(stack, entry);
    let root: NativeRoot;
    try {
      root = this.#render(entry);
    } catch (error) {
      popTo(stack, stack.entries.length - 2);
      throw error;
    }
    const host = this.#host(stack);
    if (entry.modal) {
      host.showModal(root.view, {
        fullscreen: true,
        animated,
        stretched: false,
        onClose: () => this.#leftNatively(entry),
      });
    } else {
      host.show(root.view, {
        animated: animated && stack.entries.length > 1,
        clearHistory,
        backstackVisible: true,
        ...(transition ? { transition } : {}),
      });
    }
  }

  #replace(stack: StackNav, entry: TreeEntry, animated: boolean, transition?: unknown): void {
    const old = replaceTop(stack, entry);
    let root: NativeRoot;
    try {
      root = this.#render(entry);
    } catch (error) {
      if (old) replaceTop(stack, old);
      else popTo(stack, stack.entries.length - 2);
      throw error;
    }
    const host = this.#host(stack);
    const options = { animated, clearHistory: false, backstackVisible: true, ...(transition ? { transition } : {}) };
    if (old?.modal) host.closeModal(this.#pages.get(old)!.view, undefined);
    if (entry.modal) {
      // A modal in a page's place (a loading page's, a replaceWith's): the page leaves its frame, the modal opens over
      // the one under it.
      if (old && !old.modal && stack.entries.some((each) => each !== entry && !each.modal)) {
        const finish = this.#releaseWhenGone(old);
        try {
          host.back();
        } catch (error) {
          finish?.();
          throw error;
        }
      } else if (old) this.#release(old);
      host.showModal(root.view, {
        fullscreen: true,
        animated,
        stretched: false,
        onClose: () => this.#leftNatively(entry),
      });
    } else if (old && !old.modal && host.replace) {
      host.replace(root.view, options);
    } else {
      // A host that can't replace (an old one) shows the page over the old one, which stays in its back stack.
      host.show(root.view, options);
    }
    // A page that slides out stays rendered until it's gone.
    if (old && !entry.modal) {
      if (animated && !old.modal) this.#releaseWhenGone(old);
      else this.#release(old);
    }
  }

  // Takes the entries above `index` off a stack: modals close, pages go back at once.
  #pop(stack: StackNav, index: number, animated: boolean): void {
    const removed = popTo(stack, index);
    const host = this.#host(stack);
    for (const entry of removed) {
      if (entry.modal) {
        const root = this.#pages.get(entry);
        if (root) host.closeModal(root.view, undefined);
      }
    }
    const pages = removed.filter((entry) => !entry.modal);
    const topPage = animated && pages.length > 0 ? pages[0] : undefined;
    for (const entry of removed) {
      if (entry !== topPage) this.#release(entry);
    }
    const finishRelease = topPage ? this.#releaseWhenGone(topPage) : undefined;
    const target = [...stack.entries].reverse().find((entry) => !entry.modal);
    try {
      if (pages.length === 1) host.back();
      else if (pages.length > 1) {
        if (target && host.backTo) host.backTo(this.#pages.get(target)!.view, { animated });
        else for (let count = 0; count < pages.length; count++) host.back();
      }
    } catch (error) {
      finishRelease?.();
      throw error;
    }
  }

  // A page that slides out: off the tree now, its page destroyed once NativeScript says it left (`navigatedFrom`), or a
  // second later. Returns what releases it at once.
  #releaseWhenGone(entry: TreeEntry): (() => void) | undefined {
    const detached = this.#detachRelease(entry);
    if (!detached) return undefined;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onNavigatedFrom = (): void => finish();
    const finish = (): void => {
      if (done) return;
      done = true;
      if (timer !== undefined) clearTimeout(timer);
      this.#releasing.delete(finish);
      detached.element.removeEventListener('navigatedFrom', onNavigatedFrom);
      for (const root of detached.roots) root.destroy();
    };
    this.#releasing.add(finish);
    detached.element.addEventListener('navigatedFrom', onNavigatedFrom);
    timer = setTimeout(finish, POP_RELEASE_TIMEOUT);
    (timer as { unref?: () => void }).unref?.();
    return finish;
  }

  #detachRelease(entry: TreeEntry): { element: NativeElement; roots: NativeRoot[] } | undefined {
    const topInfo = this.#pageListeners.get(entry);
    const topRoot = this.#pages.get(entry);
    if (!topInfo || !topRoot) {
      this.#release(entry);
      return undefined;
    }
    const roots: NativeRoot[] = [];
    const detachOne = (each: TreeEntry): void => {
      this.#pending.delete(each);
      const listener = this.#pageListeners.get(each);
      this.#pageListeners.delete(each);
      listener?.off();
      const root = this.#pages.get(each);
      this.#pages.delete(each);
      if (root) roots.push(root);
    };
    for (const inner of entriesIn(entry.child)) detachOne(inner);
    detachOne(entry);
    return { element: topInfo.element, roots };
  }

  #release(entry: TreeEntry): void {
    for (const inner of entriesIn(entry.child)) this.#destroyPage(inner);
    this.#destroyPage(entry);
  }

  #destroyPage(entry: TreeEntry): void {
    this.#pending.delete(entry);
    const listener = this.#pageListeners.get(entry);
    this.#pageListeners.delete(entry);
    listener?.off();
    const root = this.#pages.get(entry);
    this.#pages.delete(entry);
    root?.destroy();
  }

  // Navigators -----------------------------------------------------------------------------------------------------

  /** A `<Stack />` rendered in an entry's page: the entry's routes below go in it. */
  attachStack(element: NativeElement): () => void {
    const { entry, page } = this.#owning(element);
    const host = this.#frameHost(element);
    const stack = new StackNav(entry);
    this.#hosts.set(stack, host);
    return this.#attach(entry, page, stack);
  }

  /** A `<Tabs />` rendered in an entry's page, with a frame per tab, in the order of `routes`. */
  attachTabs(element: NativeElement, routes: string[], options: TabsOptions = {}): TabsHandle {
    const { entry, page } = this.#owning(element);
    const tabs = new TabsNav(entry, routes);
    tabs.backBehavior = options.backBehavior ?? 'firstTab';
    const binding: TabsBinding = { element, routeOf: new Map() };
    this.#tabs.set(tabs, binding);
    this.#bindFrames(tabs, binding);
    // The selectedIndex property's change event: NativeScript raises it for a tap (and for a set, which finds the tab
    // already active, or for items that came or went); the web adapter raises it for a click. The index is read
    // against the items as they are, which a render that changes the tabs updates before the tree hears of it.
    const onSelected = (data: unknown): void => {
      const { value, newIndex } = data as { value?: unknown; newIndex?: number };
      const index = typeof value === 'number' ? value : newIndex;
      const frames = framesOf(element);
      // Items that came or went (NativeScript clamps the index as they go): the tree's update selects the tab.
      if (frames.length !== tabs.tabs.length || frames.some((frame) => !binding.routeOf.has(frame))) return;
      const route = index === undefined ? undefined : binding.routeOf.get(frames[index]!);
      if (route !== undefined && route !== tabs.active) this.#tabTapped(tabs, route);
    };
    element.addEventListener('selectedIndexChange', onSelected);
    const detach = this.#attach(entry, page, tabs);
    let wanted: readonly string[] | undefined;
    let detached = false;
    return {
      update: (next, nextRoutes) => {
        tabs.backBehavior = next.backBehavior ?? 'firstTab';
        if (!nextRoutes) return;
        // After this render: the router may have to move, which a render mustn't start.
        const queued = wanted !== undefined;
        wanted = nextRoutes;
        if (queued) return;
        queueMicrotask(() => {
          const routes = wanted!;
          wanted = undefined;
          if (detached || entry.child !== tabs) return;
          try {
            this.#retab(tabs, binding, routes);
          } catch (error) {
            this.#fail(error);
          }
        });
      },
      detach() {
        detached = true;
        element.removeEventListener('selectedIndexChange', onSelected);
        detach();
      },
    };
  }

  // Each tab's frame, in order, to its stack: the ones already bound keep their hosts.
  #bindFrames(tabs: TabsNav, binding: TabsBinding): void {
    const frames = framesOf(binding.element);
    if (frames.length !== tabs.tabs.length || frames.some((frame) => !frame)) {
      throw new Error('[ember-nativescript] <Tabs> needs a <tabViewItem> with a <frame> for each tab.');
    }
    binding.routeOf.clear();
    tabs.tabs.forEach((route, index) => {
      const frame = frames[index]!;
      const branch = tabs.branch(route);
      if (!this.#hosts.has(branch)) this.#hosts.set(branch, this.#frameHost(frame));
      binding.routeOf.set(frame, route);
    });
  }

  // `@tabs` changed: new tabs start empty, the tabs that went release their pages, the others keep their stacks. When
  // the active tab went, the first tab takes over, and the router goes where it is. A history entry of a tab that went
  // stays in the browser's history: an app that removes a tab redirects its routes.
  #retab(tabs: TabsNav, binding: TabsBinding, routes: readonly string[]): void {
    if (routes.length === tabs.tabs.length && routes.every((route, index) => route === tabs.tabs[index])) return;
    for (const branch of tabs.retab(routes)) {
      for (const entry of entriesIn(branch)) {
        const root = this.#pages.get(entry);
        if (entry.modal && root) this.#hosts.get(branch)?.closeModal(root.view, undefined);
        this.#destroyPage(entry);
      }
      branch.entries = [];
      this.#hosts.delete(branch);
    }
    this.#bindFrames(tabs, binding);
    if (routes.includes(tabs.active)) {
      binding.element.setProperty('selectedIndex', routes.indexOf(tabs.active));
      return;
    }
    // As a back to the first tab: on the web, the entry before is often that tab's page, and the browser goes to it.
    this.#select(tabs, routes[0]!);
    this.#backToTab(tabs, routes[0]!);
  }

  #attach(entry: TreeEntry, page: NativeElement, nav: Nav): () => void {
    if (entry.child) throw new Error(`[ember-nativescript] The page of '${entry.route}' renders two navigators.`);
    entry.child = nav;
    // The page's content is a navigator: its own pages have action bars, so the outer one hides, as React Navigation's
    // headerShown: false.
    page.setAttribute('actionBarHidden', 'true');
    // Pages are rendered once this render is done, not inside it.
    queueMicrotask(() => {
      if (entry.child !== nav) return;
      try {
        if (entry.seed) {
          const seed = entry.seed;
          entry.seed = undefined;
          this.#restore(nav, seed);
        }
        this.#flush();
      } catch (error) {
        this.#fail(error);
      }
    });
    return () => {
      if (entry.child !== nav) return;
      for (const inner of entriesIn(nav)) this.#destroyPage(inner);
      entry.child = undefined;
    };
  }

  #owning(element: NativeElement): { entry: TreeEntry; page: NativeElement } {
    for (let node: NativeNode | null = element; node; node = node.parentNode) {
      const entry = this.#entryOf.get(node as NativeElement);
      if (entry) return { entry, page: node as NativeElement };
    }
    throw new Error(
      `[ember-nativescript] <${element.localName}> of <Stack> or <Tabs> isn't in a route's page: render it in a route template.`,
    );
  }

  #frameHost(element: NativeElement): FrameHost {
    const host = element.view === undefined ? undefined : element.ownerDocument.adapter.frameHost?.(element.view);
    if (!host) throw new Error(`[ember-nativescript] <${element.localName}> isn't a frame, so it can't show pages.`);
    return host as FrameHost;
  }

  #select(tabs: TabsNav, route: string): void {
    if (tabs.active === route) return;
    tabs.active = route;
    const binding = this.#tabs.get(tabs);
    binding?.element.setProperty('selectedIndex', tabs.tabs.indexOf(route));
  }

  // A tab tapped: the router goes to where that tab was (its focused page, with its models), or to the tab's route.
  #tabTapped(tabs: TabsNav, route: string): void {
    const branch = tabs.branch(route);
    const previous = tabs.active;
    this.#select(tabs, route);
    // A tab's first page: settled() waits for it, as for a follow.
    const transition = branch.top ? this.#follow() : this.#transition(route);
    // A guard that stops the tab: back to the tab the router is on.
    const done = Promise.resolve(transition)
      .catch(() => undefined)
      .then(() => {
        const stopped = branch.entries.length === 0 || focusedLeaf(this.root)?.url !== this.router.currentURL;
        if (tabs.active === route && stopped && tabs.branches.has(previous)) this.#select(tabs, previous);
      });
    this.#work = this.#work.then(() => done);
  }

  // Tree → router ----------------------------------------------------------------------------------------------------

  /** The stack a back from this entry pops: its own, or, at its root, the nearest one around it with more. */
  stackToPop(entry: TreeEntry): StackNav | undefined {
    let stack = entry.parent;
    while (stack) {
      if (stack.entries.length > 1) return stack;
      const owner = stack.owner ?? stack.tab?.tabs.owner;
      stack = owner?.parent;
    }
    return undefined;
  }

  /**
   * A back from the focused page: the innermost focused stack with somewhere to go back to pops, or, at the root of a
   * tab other than the first, the first tab shows.
   */
  back(): boolean {
    return this.#do(backAction(this.root));
  }

  /** `@nav.back()` of a page. */
  backFrom(entry: TreeEntry): boolean {
    return this.#do(backActionFrom(entry));
  }

  /**
   * Android's back button, before NativeScript's Frame takes it: goes to the first tab when the focused page is at the
   * root of another tab. Anything else is the Frame's own back (true when this took it).
   */
  tabBack(): boolean {
    const action = backAction(this.root);
    return action?.kind === 'tab' && this.#do(action);
  }

  #do(action: BackAction | undefined): boolean {
    if (!action) return false;
    if (action.kind === 'pop') this.#back(action.stack);
    else this.#backToTab(action.tabs, action.route);
    return true;
  }

  // A back to the first tab. On the web, the browser's back when the entry before this one shows that tab's page.
  #backToTab(tabs: TabsNav, route: string): void {
    const target = tabs.branch(route).top;
    const state = this.history?.state;
    if (target && isTreeState(state) && trailOf(state).at(-1) === focusedKeyOf(target)) {
      this.history!.go(-1);
      return;
    }
    this.#tabTapped(tabs, route);
  }

  // On the web, a back is the browser's when an entry before this one in history shows the page the pop shows, and the
  // entries in between are of the pages the pop takes off (step 2 of a wizard its stack around closes): the popstate
  // does the rest. Otherwise (the entry before is another tab, or a page a replace took off), the tree pops, and the
  // router's transition pushes an entry.
  #back(stack: StackNav, index = stack.entries.length - 2): void {
    const distance = this.history ? this.#historyDistance(stack, index) : 0;
    if (distance > 0) {
      this.history!.go(-distance);
      return;
    }
    this.#pop(stack, index, true);
    this.#follow();
  }

  /**
   * How many entries back history shows what popping `stack` to `index` shows; 0 when no entry the tree wrote does, or
   * one in between is of a page that stays.
   */
  #historyDistance(stack: StackNav, index: number): number {
    const top = stack.top;
    const target = stack.entries[index];
    // A loading page has no history entry: the tree takes it off.
    if (!top || !target || top.provisional || !focusedPath(this.root).includes(top)) return 0;
    const state = this.history!.state;
    if (!isTreeState(state)) return 0;
    const trail = trailOf(state);
    const at = trail.lastIndexOf(focusedKeyOf(target));
    if (at < 0) return 0;
    const leaving = new Set<string>();
    for (const entry of stack.entries.slice(index + 1)) {
      leaving.add(entry.key);
      for (const inner of entriesIn(entry.child)) leaving.add(inner.key);
    }
    const skipped = trail.slice(at + 1);
    return skipped.every((key) => leaving.has(key)) ? trail.length - at : 0;
  }

  // Error pages ------------------------------------------------------------------------------------------------------

  // Once Ember set the substate up (its controller's model is the error), its page goes over the focused one.
  #errorSubstate(name: string): void {
    queueMicrotask(() => {
      if (this.router.currentRouteName !== name) return;
      try {
        this.#showError(name);
      } catch (error) {
        this.#fail(error);
      }
    });
  }

  #showError(name: string): void {
    const model = (controllerOf(this.instance, name) as { model?: unknown } | undefined)?.model;
    const stack = this.#stackForOutletOf(substateParent(name));
    const entry = new TreeEntry({
      levels: [{ name, params: {}, model }],
      url: this.router.currentURL ?? '/',
      error: true,
    });
    const animated = this.#animate && stack.entries.length > 0;
    const top = stack.top;
    if (top?.transient) this.#replace(stack, entry, animated);
    else this.#push(stack, entry, animated);
    // On the web, a history entry of its own (the tree in it without the error page), so the browser's back closes it.
    // A loading page it takes the place of had no history entry; an error page had.
    this.#writeHistory({
      method: top?.error ? 'replace' : 'push',
      query: {},
      url: entry.url,
      animated,
      replaceHistory: false,
      seq: this.#reconcileSeq,
    });
  }

  // The deepest focused stack that shows `route`'s child routes: one whose layout is `route` or a route above it.
  #stackForOutletOf(route: string): StackNav {
    const stacks = focusedPath(this.root)
      .map((entry) => entry.parent)
      .filter((stack): stack is StackNav => stack !== undefined);
    for (const stack of stacks.reverse()) {
      const layout = (stack.owner ?? stack.tab?.tabs.owner)?.route;
      if (!layout || route === layout || route.startsWith(`${layout}.`)) return stack;
    }
    return this.root;
  }

  // Error and loading pages that aren't the focused page any more (another tab, a page that took the place of the one
  // under them) go: they aren't pages to come back to. With `all`, the focused one too, with its slide back.
  #dropTransient(all = false): void {
    const focused = focusedLeaf(this.root);
    for (const entry of [...entriesIn(this.root)]) {
      const stack = entry.parent;
      if (!stack || !(entry.error || entry.provisional)) continue;
      if (entry === focused && !(all && entry.provisional)) continue;
      const index = stack.entries.indexOf(entry);
      if (index > 0) this.#pop(stack, index - 1, entry === focused);
    }
  }

  // Loading pages ----------------------------------------------------------------------------------------------------

  #loadingSubstate(name: string): void {
    queueMicrotask(() => {
      if (this.router.currentRouteName !== name) return;
      try {
        this.#showLoading(name);
      } catch (error) {
        this.#fail(error);
      }
    });
  }

  // Over the focused page, in the stack of the substate's outlet; a deeper loading substate of the same transition, or
  // an error page, takes the place of the one there.
  #showLoading(name: string): void {
    const stack = this.#stackForOutletOf(substateParent(name));
    const top = stack.top;
    if (top?.provisional && top.route === name) return;
    const entry = new TreeEntry({
      levels: [{ name, params: {} }],
      url: this.router.currentURL ?? '/',
      provisional: true,
    });
    if (top?.transient) this.#replace(stack, entry, false);
    else this.#push(stack, entry, this.#animate && stack.entries.length > 0);
    this.#dropTransient();
  }

  // A transition that didn't finish: a loading page it left goes, unless another transition is under way (a redirect's,
  // or the one that took over), whose page or loading page takes its place.
  #transitionEnded(): void {
    queueMicrotask(() => {
      if (this.#inFlight.size > 0) return;
      try {
        this.#dropTransient(true);
      } catch (error) {
        this.#fail(error);
      }
    });
  }

  // Links ------------------------------------------------------------------------------------------------------------

  /** The URL a link goes to, as the router names it. */
  urlFor(target: LinkTarget): string {
    return (this.router.urlFor as (...args: unknown[]) => string)(target.route, ...linkArgs(target));
  }

  /** What a link's `href` is on the web: the URL as the address bar shows it. */
  hrefFor(target: LinkTarget): string {
    const url = this.urlFor(target);
    return this.history?.href?.(url) ?? url;
  }

  /** Whether the router is on a link's route (with its models and query params). */
  isActive(target: LinkTarget): boolean {
    return (this.router.isActive as (...args: unknown[]) => boolean)(target.route, ...linkArgs(target));
  }

  /** The page an element is in, if it's in one. */
  entryOf(element: NativeElement): TreeEntry | undefined {
    for (let node: NativeNode | null = element; node; node = node.parentNode) {
      const entry = this.#entryOf.get(node as NativeElement);
      if (entry) return entry;
    }
    return undefined;
  }

  /** A link's tap, from a page (`from`): see `LinkTarget.method`. Resolves once the pages show where it went. */
  navigate(target: LinkTarget, from?: TreeEntry): Promise<void> {
    const method = target.method ?? 'navigate';
    const args = linkArgs(target);
    try {
      if (method === 'replace') {
        this.#await((this.router.replaceWith as (...args: unknown[]) => unknown)(target.route, ...args));
        return this.settled();
      }
      const url = this.urlFor(target);
      if (method === 'navigate') {
        if (this.#goBackTo(url)) return this.settled();
        this.#await((this.router.transitionTo as (...args: unknown[]) => unknown)(target.route, ...args));
        return this.settled();
      }
      const pushIn = from?.parent;
      if (url === this.router.currentURL) {
        // The router is already there: the new page is the tree's alone.
        if (pushIn) this.reconcile(this.router.currentRoute, { pushIn, method: 'push' });
        return this.settled();
      }
      const transition = (this.router.transitionTo as (...args: unknown[]) => unknown)(target.route, ...args);
      if (pushIn && transition && typeof transition === 'object') this.#pushTransitions.set(transition, pushIn);
      this.#await(transition);
    } catch (error) {
      this.#fail(error);
    }
    return this.settled();
  }

  // A transition the work waits for: refused or not, a link's tap doesn't throw.
  #await(transition: unknown): void {
    const done = Promise.resolve(transition).catch(() => undefined);
    this.#work = this.#work.then(() => done);
  }

  /**
   * A `navigate` to a page the tree has: one below the top of a focused stack (innermost first) is popped back to, as a
   * back would; another tab whose page it is is selected. Either keeps the page's models.
   */
  #goBackTo(url: string): boolean {
    const path = focusedPath(this.root);
    for (let depth = path.length - 1; depth >= 0; depth--) {
      const stack = path[depth]!.parent;
      if (!stack) continue;
      const top = stack.entries.length - 1;
      for (let index = top - 1; index >= 0; index--) {
        if (focusedLeafOf(stack.entries[index]!).url !== url) continue;
        this.#back(stack, index);
        return true;
      }
      const tabs = stack.tab?.tabs;
      if (!tabs) continue;
      for (const [route, branch] of tabs.branches) {
        if (route === tabs.active || !branch.top || focusedLeafOf(branch.top).url !== url) continue;
        this.#tabTapped(tabs, route);
        return true;
      }
    }
    return false;
  }

  // A page left on its own: the Frame went back (Android's back, iOS's swipe) or a modal was swiped away.
  #leftNatively(entry: TreeEntry): void {
    const stack = entry.parent;
    if (!stack) return; // Already off the tree: the tree took it off.
    const index = stack.entries.indexOf(entry);
    const removed = popTo(stack, index - 1);
    for (const each of removed) {
      // Modals over a page that went back close with it.
      if (each !== entry && each.modal) this.#host(stack).closeModal(this.#pages.get(each)!.view, undefined);
      this.#release(each);
    }
    this.#follow();
  }

  /**
   * Takes the router to the focused page: with the models its routes have, so their `model()` doesn't run again; by
   * URL when one of them is a placeholder, whose models aren't loaded.
   */
  #follow(options?: { fromPop?: boolean }): Promise<unknown> {
    this.#dropTransient();
    const path = focusedPath(this.root);
    const leaf = path.at(-1);
    if (!leaf || leaf.provisional) return Promise.resolve();
    // A tab whose first page is an error page: its URL again, a retry.
    if (leaf.error) return this.#transition(leaf.url, options);
    const levels = path.flatMap((entry) => entry.levels);
    const dynamic = levels.filter((level) => level.paramNames?.length);
    const byModels =
      path.every((entry) => entry.status === 'ready') &&
      dynamic.every((level) => level.model !== undefined && level.model !== null);
    // The routes without dynamic segments get their kept models too: a back to a list doesn't load it again.
    const kept = byModels ? keepModels(this.instance, levels) : undefined;
    // Ember switches `router.currentRoute` to `loading` during async hooks and leaves it there if aborted.
    const previousRoute = this.router.currentRoute;
    let transition: unknown;
    if (options?.fromPop) this.#startingPop = true;
    try {
      transition = byModels
        ? this.router.transitionTo(leaf.route, ...(dynamic.map((level) => level.model) as never[]), {
            queryParams: leaf.query,
          })
        : this.router.transitionTo(leaf.url);
      kept?.bind(transition);
      if (options?.fromPop && transition && typeof transition === 'object') {
        this.#popTransitions.add(transition);
      }
    } catch (error) {
      kept?.restore();
      throw error;
    } finally {
      if (options?.fromPop) this.#startingPop = false;
    }
    const started = this.#transitions;
    let rejected = false;
    const done = Promise.resolve(transition)
      .catch(() => {
        rejected = true;
      })
      .finally(() => kept?.restore())
      .then(() => {
        // The router refused (a guard aborted, no redirect): the page is already off the screen, so it comes back,
        // and the tree shows where the router still is.
        const refused =
          rejected &&
          this.#transitions === started &&
          focusedLeaf(this.root) === leaf &&
          this.router.currentURL !== leaf.url;
        if (refused) {
          const current = this.router.currentRoute;
          const target = current && !isSubstate(current.name) ? current : previousRoute;
          this.reconcile(target as Parameters<typeof chainOf>[0]);
        }
      });
    this.#work = this.#work.then(() => done);
    return done;
  }

  // History ----------------------------------------------------------------------------------------------------------

  #writeHistory(context: Context): void {
    const history = this.history;
    const leaf = focusedLeaf(this.root);
    if (!history || !leaf) return;
    const write = { key: leaf.key, url: context.url, tree: snapshot(this.root) };
    // Nothing under way: a plain push or replace is written now, in this tick.
    if (!this.#writing) {
      const plan = this.#planWrite(write, context);
      if (typeof plan === 'string') return this.#write(write, plan);
    }
    // A rewind is under way, or this write needs one: it waits its turn, and plans against history as it is then.
    const run = async (): Promise<void> => {
      const plan = this.#planWrite(write, context);
      if (typeof plan === 'string') return this.#write(write, plan);
      await this.#rewind(plan.rewind);
      const now = history.state;
      // Back where expected: push after it, unless the replace landed on that expected page itself.
      this.#write(
        write,
        isTreeState(now) && now.key === plan.expected && write.key !== plan.expected ? 'push' : 'replace',
      );
    };
    const writing = (this.#writing ?? Promise.resolve()).then(run);
    this.#writing = writing;
    this.#work = this.#work.then(() => writing);
    void writing.finally(() => {
      if (this.#writing === writing) this.#writing = undefined;
    });
  }

  /**
   * How a write goes into history as it is now: a push, a replace, or, for a replace that took pages off with it (the
   * wizard the new card takes the place of), a rewind to the entry of the newest page still in the tree first, so
   * neither back nor forward shows the pages that went.
   */
  #planWrite(
    write: { key: string; url: string; tree: NavSnap },
    context: Context,
  ): 'push' | 'replace' | { rewind: number; expected: string } {
    const history = this.history!;
    const current = isTreeState(history.state) ? history.state : undefined;
    const same = current?.key === write.key && history.url === write.url;
    if (!this.#historyWritten || context.replaceHistory || same) return 'replace';
    if (context.method !== 'replace') return 'push';
    const trail = current ? trailOf(current) : [];
    const alive = keysInSnap(write.tree);
    let gone = 0;
    while (gone < trail.length && !alive.has(trail[trail.length - 1 - gone]!)) gone++;
    if (gone === 0 || gone === trail.length) return 'replace';
    return { rewind: gone + 1, expected: trail[trail.length - 1 - gone]! };
  }

  #write(write: { key: string; url: string; tree: NavSnap }, method: 'push' | 'replace'): void {
    const history = this.history!;
    const current = isTreeState(history.state) ? history.state : undefined;
    // A push adds the entry it leaves to the trail; a replace keeps the trail of the entry it replaces.
    const trail = current ? (method === 'push' ? [...trailOf(current), current.key] : trailOf(current)) : [];
    // An entry an older version wrote has no depth: its trail's length is it, up to 50.
    const base = current ? (current.depth ?? trailOf(current).length) : 0;
    const depth = current && method === 'push' ? base + 1 : base;
    const state: TreeHistoryState = {
      app: 'ember-nativescript',
      key: write.key,
      tree: write.tree,
      ...(trail.length ? { trail: trail.slice(-TRAIL) } : {}),
      depth,
    };
    this.#depth = depth;
    this.#historyWritten = true;
    if (method === 'replace') history.replace(state, write.url);
    else history.push(state, write.url);
  }

  /** Goes `distance` entries back in history, for a write: the popstate it brings isn't a back to follow. */
  #rewind(distance: number): Promise<void> {
    return new Promise<void>((resolve) => {
      const done = (): void => {
        clearTimeout(timer);
        if (this.#skipPop === done) this.#skipPop = undefined;
        resolve();
      };
      // The browser doesn't send popstate when it can't go back that far.
      const timer = setTimeout(done, REWIND_TIMEOUT);
      this.#skipPop = done;
      this.history!.go(-distance);
    });
  }

  // The browser's back or forward: the tree goes to the entry's snapshot, then the router follows.
  #onPop = (state: unknown): void => {
    if (this.#skipPop) return this.#skipPop();
    const url = this.history!.url;
    if (isTreeState(state)) {
      // Forward when the entry it went to is deeper in history than the one it left; back otherwise.
      const depth = state.depth ?? trailOf(state).length;
      const direction = this.#depth !== undefined && depth > this.#depth ? 'forward' : 'back';
      this.#depth = depth;
      try {
        this.#restore(this.root, state.tree, direction);
      } catch (error) {
        this.#fail(error);
      }
    }
    const leaf = focusedLeaf(this.root);
    const follow =
      leaf && leaf.url === url ? this.#follow({ fromPop: true }) : this.#transition(url, { fromPop: true });
    this.#work = this.#work
      .then(() => follow)
      .then(() => {
        // The router was already there (no transition): show the focused placeholder from where the router is.
        if (focusedLeaf(this.root)?.status === 'placeholder' && this.router.currentURL === url) {
          this.reconcile(this.router.currentRoute, { replaceHistory: true });
        }
      });
  };

  #transition(url: string, options?: { fromPop?: boolean }): Promise<unknown> {
    let transition: unknown;
    if (options?.fromPop) this.#startingPop = true;
    try {
      transition = this.router.transitionTo(url);
      if (options?.fromPop && transition && typeof transition === 'object') {
        this.#popTransitions.add(transition);
      }
    } catch {
      return Promise.resolve();
    } finally {
      if (options?.fromPop) this.#startingPop = false;
    }
    return Promise.resolve(transition).catch(() => undefined);
  }

  /** Brings the root stack to a snapshot from history (a reload). */
  restore(snap: NavSnap): void {
    if (snap.kind !== 'stack') throw new Error("[ember-nativescript] A history state whose root isn't a stack.");
    this.#restore(this.root, snap);
  }

  /** The frame a stack shows its pages in. */
  hostOf(stack: StackNav): FrameHost {
    return this.#host(stack);
  }

  /** The tabView a `<Tabs>` rendered, for tests that tap a tab. */
  tabViewOf(tabs: TabsNav): NativeElement | undefined {
    return this.#tabs.get(tabs)?.element;
  }

  /** Brings the tree to a snapshot: entries with the same keys stay, others go, missing ones come as placeholders. */
  /**
   * Brings a navigator to a snapshot. `direction` is the browser's: a back slides as a pop (also for a page the stack
   * didn't have, which comes in from the left: the entry before showed another page at that depth), a forward as a
   * push. Without one (a reload), nothing slides but a single page popped.
   */
  #restore(nav: Nav, snap: NavSnap, direction?: 'back' | 'forward'): void {
    if (nav.kind === 'tabs' && snap.kind === 'tabs') {
      if (nav.tabs.includes(snap.active)) this.#select(nav, snap.active);
      for (const [route, branchSnap] of Object.entries(snap.branches)) {
        const branch = nav.branches.get(route);
        if (branch) this.#restore(branch, branchSnap, direction);
      }
      return;
    }
    if (nav.kind !== 'stack' || snap.kind !== 'stack') return;
    const { keep, add } = diffStack(nav, snap);
    const clear = keep === 0 && nav.entries.length > 0;
    const popping = clear ? 0 : nav.entries.length - keep;
    const host = this.#host(nav);
    // Back over a page that took another's place: the one before slides in as a pop would show it.
    const backReplace =
      direction === 'back' &&
      popping === 1 &&
      add.length === 1 &&
      !nav.top!.modal &&
      !add[0]!.modal &&
      host.replace !== undefined;
    if (clear) {
      for (const entry of popTo(nav, -1)) {
        if (entry.modal) host.closeModal(this.#pages.get(entry)!.view, undefined);
        this.#release(entry);
      }
    } else if (backReplace) {
      this.#replace(nav, entryFromSnap(add[0]!), this.#animate, BACK_TRANSITION);
    } else if (popping > 0) {
      const animated = direction === 'back' ? add.length === 0 : direction === undefined && popping === 1;
      this.#pop(nav, keep - 1, animated);
    }
    for (let index = 0; index < keep; index++) {
      const entry = nav.entries[index]!;
      const child = snap.entries[index]!.child;
      if (!child) continue;
      if (entry.child) this.#restore(entry.child, child, direction);
      else entry.seed = child;
    }
    if (backReplace) return;
    add.forEach((entrySnap, index) => {
      // The page it ends on slides in: a forward's as the push that first showed it, a back's from the left.
      const animated = direction !== undefined && !clear && index === add.length - 1 && this.#animate;
      const transition = direction === 'back' ? BACK_TRANSITION : undefined;
      this.#push(nav, entryFromSnap(entrySnap), animated, clear && index === 0, animated ? transition : undefined);
    });
  }

  // Lifecycle --------------------------------------------------------------------------------------------------------

  /** Whether the next pages slide in: off while a link from outside opens its pages under it. */
  set animate(value: boolean) {
    this.#animate = value;
  }

  /** Resolves once the router followed the tree and every page rendered. */
  async settled(): Promise<void> {
    let work: Promise<unknown>;
    do {
      work = this.#work;
      await work;
      await renderSettled();
    } while (work !== this.#work);
  }

  /** The stack whose top a reload or a link shows first, for tests: the focused one. */
  get focusedStack(): StackNav {
    let stack = this.root;
    for (let next = activeStack(stack.top?.child); next; next = activeStack(next.top?.child)) stack = next;
    return stack;
  }

  #fail(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    this.errors.push(message);
    console.error(message);
  }

  destroy(): void {
    this.#stopPop?.();
    for (const finish of [...this.#releasing]) finish();
    for (const entry of entriesIn(this.root)) this.#destroyPage(entry);
    controllers.delete(this.document);
  }
}
