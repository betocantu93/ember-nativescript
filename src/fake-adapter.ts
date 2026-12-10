// An in-memory stand-in for NativeScript's views, for tests in Node: the same tags, a parent/children
// tree, `content` for single-child views, properties and listeners. `toXML()` prints the tree the way a
// NativeScript XML page would describe it.

import type { ListBinding, Listener, ListOptions, NativeAdapter } from './adapter.ts';
import type { FrameHost, ModalHostOptions, ShowOptions } from './navigator.ts';

const LAYOUTS = new Set([
  'stackLayout',
  'flexboxLayout',
  'gridLayout',
  'wrapLayout',
  'absoluteLayout',
  'dockLayout',
  'rootLayout',
]);
const CONTENT_VIEWS = new Set(['page', 'scrollView', 'contentView']);
const TEXT_VIEWS = new Set(['label', 'button', 'textField', 'textView', 'span']);
// A listView's children are the cells it shows, which only the list itself puts there. The rest hold no child views,
// though some take children into properties (see elements.ts).
const LEAF_VIEWS = new Set([
  ...TEXT_VIEWS,
  'frame',
  'image',
  'switch',
  'slider',
  'activityIndicator',
  'listView',
  'actionBar',
  'actionItem',
  'navigationButton',
  'datePicker',
  'timePicker',
  'listPicker',
  'progress',
  'searchBar',
  'segmentedBar',
  'segmentedBarItem',
  'tabView',
  'tabViewItem',
  'webView',
  'htmlView',
  'placeholder',
  'formattedString',
]);
// Names that aren't properties of a NativeScript view: what a layout or a stylesheet sets, and `element`, which
// renderComponent probes (`'element' in into`) to tell a cursor from an element. Fake views have every other property.
const NOT_PROPERTIES = new Set([
  'class',
  'style',
  'row',
  'col',
  'rowSpan',
  'colSpan',
  'dock',
  'left',
  'top',
  'order',
  'element',
]);
export const FAKE_TAGS = new Set([...LAYOUTS, ...CONTENT_VIEWS, ...LEAF_VIEWS]);
/** Tags whose views start without a native view, like those on a page still being navigated to, until `loaded`. */
export const FAKE_UNLOADED_TAGS = new Set<string>();

export class FakeView {
  /** Properties as strings, for toXML() and assertions. */
  readonly props = new Map<string, string>();
  /** Properties as they were set. */
  readonly values = new Map<string, unknown>();
  readonly children: FakeView[] = [];
  readonly listeners = new Map<string, Set<Listener>>();
  /** Children that went into a property (a page's actionBar, an ActionBar's actionItems). */
  readonly slots = new Map<string, FakeView | FakeView[]>();
  parent: FakeView | null = null;
  /** For a listView bound to rows: what scrolling and layout do to it. */
  list?: FakeList;
  /** For a frame: its pages and modals. */
  frame?: FakeFrame;

  /** Whether its native view exists; see FAKE_UNLOADED_TAGS. `notify('loaded')` sets it. */
  isLoaded: boolean;

  constructor(readonly tag: string) {
    this.isLoaded = !FAKE_UNLOADED_TAGS.has(tag);
  }

  get content(): FakeView | undefined {
    return CONTENT_VIEWS.has(this.tag) ? this.children[0] : undefined;
  }

  get text(): string | undefined {
    return this.props.get('text');
  }

  /** Fires an event the way NativeScript's View.notify does, with { eventName, object }. */
  notify(eventName: string, extra: Record<string, unknown> = {}): void {
    if (eventName === 'loaded') this.isLoaded = true;
    for (const listener of [...(this.listeners.get(eventName) ?? [])]) {
      listener({ eventName, object: this, ...extra });
    }
  }

  /** What a user typing does to a TextField: set `text`, then fire `textChange`. */
  type(value: string): void {
    const old = this.props.get('text');
    this.props.set('text', value);
    this.values.set('text', value);
    this.notify('textChange', { propertyName: 'text', value, oldValue: old });
  }

  /** A slot's content: one view, a list, or nothing. */
  slot(property: string): FakeView | FakeView[] | undefined {
    return this.slots.get(property);
  }

  /** Every view under this one, in slots first and then children. */
  get descendants(): FakeView[] {
    const slotted = [...this.slots.values()].flat();
    return [...slotted, ...this.children];
  }

  get listenerCount(): number {
    let count = 0;
    for (const set of this.listeners.values()) count += set.size;
    for (const child of this.descendants) count += child.listenerCount;
    return count;
  }

  find(predicate: (view: FakeView) => boolean): FakeView | undefined {
    if (predicate(this)) return this;
    for (const child of this.descendants) {
      const found = child.find(predicate);
      if (found) return found;
    }
    return undefined;
  }

  findAll(predicate: (view: FakeView) => boolean, into: FakeView[] = []): FakeView[] {
    if (predicate(this)) into.push(this);
    for (const child of this.descendants) child.findAll(predicate, into);
    return into;
  }

  byId(id: string): FakeView {
    const found = this.find((view) => view.props.get('id') === id);
    if (!found) throw new Error(`No view with id ${id} in\n${this.toXML()}`);
    return found;
  }

  // Slots print the way NativeScript's XML writes a property set to views: <page.actionBar>…</page.actionBar>.
  toXML(indent = ''): string {
    const props = [...this.props].map(([name, value]) => ` ${name}="${value}"`).join('');
    const slots = [...this.slots].map(([property, content]) => {
      const views = [content].flat();
      const inner = views.map((view) => view.toXML(`${indent}    `)).join('\n');
      return `${indent}  <${this.tag}.${property}>\n${inner}\n${indent}  </${this.tag}.${property}>`;
    });
    const inner = [...slots, ...this.children.map((child) => child.toXML(`${indent}  `))];
    if (!inner.length) return `${indent}<${this.tag}${props} />`;
    return `${indent}<${this.tag}${props}>\n${inner.join('\n')}\n${indent}</${this.tag}>`;
  }
}

/**
 * What a ListView does with its cells, in memory: it shows `visible` rows from `first`, keeps a container per row on
 * screen, and puts the containers of rows that scroll away in a pool to show the next ones. As on a device, it asks
 * for cells on a layout pass, not when the row count changes.
 */
export class FakeList {
  count = 0;
  first = 0;
  /** How many times the list asked for a cell. */
  loads = 0;
  /** How many times the list fired loadMoreItems. */
  loadMores = 0;
  released = false;
  readonly #shown = new Map<number, FakeView>();
  readonly #pools = new Map<string, FakeView[]>();
  readonly #kinds = new WeakMap<FakeView, string>();
  #stale = false;

  constructor(
    readonly view: FakeView,
    readonly adapter: FakeAdapter,
    readonly cell: (container: FakeView, index: number) => void,
    readonly options: ListOptions = {},
    public visible = 10,
  ) {}

  setCount(count: number): void {
    this.count = count;
    this.#stale = true;
  }

  /** Scrolls so that row `first` is at the top, and lays out. */
  scrollTo(first: number): void {
    this.first = first;
    this.layout();
  }

  /** The kind of a container: the template it was made from. */
  kindOf(container: FakeView): string | undefined {
    return this.#kinds.get(container);
  }

  #kindAt(index: number): string {
    return this.options.kindOf?.(index) ?? 'default';
  }

  #pool(kind: string): FakeView[] {
    let pool = this.#pools.get(kind);
    if (!pool) this.#pools.set(kind, (pool = []));
    return pool;
  }

  #release(index: number, container: FakeView): void {
    this.#shown.delete(index);
    this.#pool(this.#kinds.get(container)!).push(container);
  }

  /**
   * The platform's layout pass: rows that left the screen give their containers back to the pool of their kind, rows
   * that came on get one of their kind (from the pool first), and after a change of rows every row on screen is asked
   * for again, as ListView.refresh() does. Loading the last row fires loadMoreItems, as ListView does on both platforms.
   */
  layout(): void {
    if (this.released) return;

    const end = Math.min(this.first + this.visible, this.count);

    for (const [index, container] of this.#shown) {
      const gone = index < this.first || index >= end;
      // After a refresh, a row whose kind changed needs a cell of its new kind.
      if (gone || (this.#stale && this.#kinds.get(container) !== this.#kindAt(index))) this.#release(index, container);
    }

    let loadedLast = false;

    for (let index = this.first; index < end; index++) {
      let container = this.#shown.get(index);

      if (!container) {
        const kind = this.#kindAt(index);
        container = this.#pool(kind).pop();
        if (!container) {
          container = this.adapter.createView('stackLayout')!;
          this.#kinds.set(container, kind);
        }
        this.#shown.set(index, container);
      } else if (!this.#stale) {
        continue;
      }

      this.loads++;
      this.cell(container, index);
      if (index === this.count - 1) loadedLast = true;
    }

    this.#stale = false;

    for (const child of this.view.children) child.parent = null;
    const shown = [...this.#shown].sort(([a], [b]) => a - b).map(([, container]) => container);
    this.view.children.splice(0, this.view.children.length, ...shown);
    for (const child of shown) child.parent = this.view;

    if (loadedLast) {
      this.loadMores++;
      this.view.notify('loadMoreItems');
    }
  }

  /** What a tap on the row at an index does: the list fires itemTap with that index and the cell. */
  tap(index: number): void {
    this.view.notify('itemTap', { index, view: this.#shown.get(index) });
  }

  /** Every container the list has made, on screen or in the pools. */
  get containers(): FakeView[] {
    return [...this.#shown.values(), ...[...this.#pools.values()].flat()];
  }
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

  /** Shows a page in place of the top one, which leaves the stack as a back would drop it. */
  replace(page: FakeView, options: ShowOptions): void {
    const previous = this.stack.at(-1);
    this.shown.push({ page, ...options });
    previous?.notify('navigatedFrom', { isBackNavigation: false });
    if (previous) this.stack.pop();
    this.stack.push(page);
    page.notify('navigatedTo', { isBackNavigation: false });
  }

  /** What Frame.goBack(entry) does: back to a page under the top one, the pages above it dropped. */
  backTo(page: FakeView): void {
    const index = this.stack.indexOf(page);
    if (index === -1 || index === this.stack.length - 1) return;
    const top = this.stack.at(-1)!;
    this.stack.length = index + 1;
    top.notify('navigatedFrom', { isBackNavigation: true });
    page.notify('navigatedTo', { isBackNavigation: true });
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

export class FakeAdapter implements NativeAdapter<FakeView> {
  /** Every view the adapter made, to check that destroyed screens let go of theirs. */
  readonly created: FakeView[] = [];

  constructor(readonly platform: 'ios' | 'android' = 'ios') {}

  createView(tag: string): FakeView | null {
    if (!FAKE_TAGS.has(tag)) return null;
    const view = new FakeView(tag);
    this.created.push(view);
    return view;
  }

  setProperty(view: FakeView, name: string, value: unknown): void {
    if (value === null || value === undefined) {
      view.props.delete(name);
      view.values.delete(name);
    } else {
      view.props.set(name, value instanceof Date ? value.toISOString() : String(value));
      view.values.set(name, value);
    }
  }

  hasProperty(_view: FakeView, name: string): boolean {
    return !NOT_PROPERTIES.has(name);
  }

  takesText(view: FakeView): boolean {
    return TEXT_VIEWS.has(view.tag);
  }

  insertChild(parent: FakeView, child: FakeView, index: number): void {
    if (LEAF_VIEWS.has(parent.tag)) throw new Error(`<${parent.tag}> can't hold views`);
    if (CONTENT_VIEWS.has(parent.tag) && parent.children.length) {
      throw new Error(`<${parent.tag}> holds one view; it already has <${parent.children[0]!.tag}>`);
    }
    if (child.parent) throw new Error(`<${child.tag}> already has a parent`);
    child.parent = parent;
    parent.children.splice(index, 0, child);
  }

  removeChild(parent: FakeView, child: FakeView): void {
    const index = parent.children.indexOf(child);
    if (index === -1) throw new Error(`<${child.tag}> is not a child of <${parent.tag}>`);
    parent.children.splice(index, 1);
    child.parent = null;
  }

  setSlot(parent: FakeView, property: string, child: FakeView | null): void {
    const current = parent.slots.get(property);
    if (current && !Array.isArray(current)) current.parent = null;
    if (!child) {
      // Like NativeScript's Page, which throws on a null ActionBar: the adapter has to put back a blank one.
      if (parent.tag === 'page' && property === 'actionBar') child = new FakeView('actionBar');
      else {
        parent.slots.delete(property);
        return;
      }
    }
    if (child.parent) throw new Error(`<${child.tag}> already has a parent`);
    child.parent = parent;
    parent.slots.set(property, child);
  }

  insertInSlot(parent: FakeView, property: string, child: FakeView, index: number): void {
    if (child.parent) throw new Error(`<${child.tag}> already has a parent`);
    // As NativeScript's TabView does when its items are set.
    if (parent.tag === 'tabView' && !child.slots.has('view')) throw new Error('TabViewItem must have a view.');
    const list = (parent.slots.get(property) as FakeView[] | undefined) ?? [];
    list.splice(index, 0, child);
    parent.slots.set(property, list);
    child.parent = parent;
  }

  removeFromSlot(parent: FakeView, property: string, child: FakeView): void {
    const list = parent.slots.get(property) as FakeView[] | undefined;
    const index = list?.indexOf(child) ?? -1;
    if (index === -1) throw new Error(`<${child.tag}> is not in <${parent.tag}>.${property}`);
    list!.splice(index, 1);
    if (!list!.length) parent.slots.delete(property);
    child.parent = null;
  }

  on(view: FakeView, event: string, listener: Listener): void {
    let set = view.listeners.get(event);
    if (!set) view.listeners.set(event, (set = new Set()));
    set.add(listener);
  }

  off(view: FakeView, event: string, listener: Listener): void {
    view.listeners.get(event)?.delete(listener);
  }

  frameHost(view: FakeView): FrameHost<FakeView> | null {
    if (view.tag !== 'frame') return null;
    return (view.frame ??= new FakeFrame());
  }

  bindList(
    view: FakeView,
    cell: (container: FakeView, index: number) => void,
    options?: ListOptions,
  ): ListBinding | null {
    if (view.tag !== 'listView') return null;
    const list = (view.list = new FakeList(view, this, cell, options));
    return {
      setCount: (count) => list.setCount(count),
      release: () => {
        list.released = true;
      },
    };
  }
}
