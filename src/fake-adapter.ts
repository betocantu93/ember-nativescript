// An in-memory stand-in for NativeScript's views, for tests in Node: the same tags, a parent/children
// tree, `content` for single-child views, properties and listeners. `toXML()` prints the tree the way a
// NativeScript XML page would describe it.

import type { ListBinding, Listener, NativeAdapter } from './adapter.ts';

const LAYOUTS = new Set(['stackLayout', 'flexboxLayout', 'gridLayout', 'wrapLayout', 'absoluteLayout', 'dockLayout']);
const CONTENT_VIEWS = new Set(['page', 'scrollView', 'contentView']);
const TEXT_VIEWS = new Set(['label', 'button', 'textField', 'textView']);
// A listView's children are the cells it shows, which only the list itself puts there.
const LEAF_VIEWS = new Set([...TEXT_VIEWS, 'image', 'switch', 'slider', 'activityIndicator', 'listView']);
export const FAKE_TAGS = new Set([...LAYOUTS, ...CONTENT_VIEWS, ...LEAF_VIEWS]);

export class FakeView {
  readonly props = new Map<string, string>();
  readonly children: FakeView[] = [];
  readonly listeners = new Map<string, Set<Listener>>();
  parent: FakeView | null = null;
  /** For a listView bound to rows: what scrolling and layout do to it. */
  list?: FakeList;

  constructor(readonly tag: string) {}

  get content(): FakeView | undefined {
    return CONTENT_VIEWS.has(this.tag) ? this.children[0] : undefined;
  }

  get text(): string | undefined {
    return this.props.get('text');
  }

  /** Fires an event the way NativeScript's View.notify does, with { eventName, object }. */
  notify(eventName: string, extra: Record<string, unknown> = {}): void {
    for (const listener of [...(this.listeners.get(eventName) ?? [])]) {
      listener({ eventName, object: this, ...extra });
    }
  }

  /** What a user typing does to a TextField: set `text`, then fire `textChange`. */
  type(value: string): void {
    const old = this.props.get('text');
    this.props.set('text', value);
    this.notify('textChange', { propertyName: 'text', value, oldValue: old });
  }

  get listenerCount(): number {
    let count = 0;
    for (const set of this.listeners.values()) count += set.size;
    for (const child of this.children) count += child.listenerCount;
    return count;
  }

  find(predicate: (view: FakeView) => boolean): FakeView | undefined {
    if (predicate(this)) return this;
    for (const child of this.children) {
      const found = child.find(predicate);
      if (found) return found;
    }
    return undefined;
  }

  findAll(predicate: (view: FakeView) => boolean, into: FakeView[] = []): FakeView[] {
    if (predicate(this)) into.push(this);
    for (const child of this.children) child.findAll(predicate, into);
    return into;
  }

  byId(id: string): FakeView {
    const found = this.find((view) => view.props.get('id') === id);
    if (!found) throw new Error(`No view with id ${id} in\n${this.toXML()}`);
    return found;
  }

  toXML(indent = ''): string {
    const props = [...this.props].map(([name, value]) => ` ${name}="${value}"`).join('');
    if (!this.children.length) return `${indent}<${this.tag}${props} />`;
    const inner = this.children.map((child) => child.toXML(`${indent}  `)).join('\n');
    return `${indent}<${this.tag}${props}>\n${inner}\n${indent}</${this.tag}>`;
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
  released = false;
  readonly #shown = new Map<number, FakeView>();
  readonly #pool: FakeView[] = [];
  #stale = false;

  constructor(
    readonly view: FakeView,
    readonly adapter: FakeAdapter,
    readonly cell: (container: FakeView, index: number) => void,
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

  /**
   * The platform's layout pass: rows that left the screen give their containers to the pool, rows that came on get
   * one (from the pool first), and after a change of rows every row on screen is asked for again, as
   * ListView.refresh() does.
   */
  layout(): void {
    if (this.released) return;

    const end = Math.min(this.first + this.visible, this.count);

    for (const [index, container] of this.#shown) {
      if (index < this.first || index >= end) {
        this.#shown.delete(index);
        this.#pool.push(container);
      }
    }

    for (let index = this.first; index < end; index++) {
      let container = this.#shown.get(index);

      if (!container) {
        container = this.#pool.pop() ?? this.adapter.createView('stackLayout')!;
        this.#shown.set(index, container);
      } else if (!this.#stale) {
        continue;
      }

      this.loads++;
      this.cell(container, index);
    }

    this.#stale = false;

    for (const child of this.view.children) child.parent = null;
    const shown = [...this.#shown].sort(([a], [b]) => a - b).map(([, container]) => container);
    this.view.children.splice(0, this.view.children.length, ...shown);
    for (const child of shown) child.parent = this.view;
  }

  /** Every container the list has made, on screen or in the pool. */
  get containers(): FakeView[] {
    return [...this.#shown.values(), ...this.#pool];
  }
}

export class FakeAdapter implements NativeAdapter<FakeView> {
  /** Every view the adapter made, to check that destroyed screens let go of theirs. */
  readonly created: FakeView[] = [];

  createView(tag: string): FakeView | null {
    if (!FAKE_TAGS.has(tag)) return null;
    const view = new FakeView(tag);
    this.created.push(view);
    return view;
  }

  setProperty(view: FakeView, name: string, value: string | null): void {
    if (value === null) view.props.delete(name);
    else view.props.set(name, value);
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

  on(view: FakeView, event: string, listener: Listener): void {
    let set = view.listeners.get(event);
    if (!set) view.listeners.set(event, (set = new Set()));
    set.add(listener);
  }

  off(view: FakeView, event: string, listener: Listener): void {
    view.listeners.get(event)?.delete(listener);
  }

  bindList(view: FakeView, cell: (container: FakeView, index: number) => void): ListBinding | null {
    if (view.tag !== 'listView') return null;
    const list = (view.list = new FakeList(view, this, cell));
    return {
      setCount: (count) => list.setCount(count),
      release: () => {
        list.released = true;
      },
    };
  }
}
