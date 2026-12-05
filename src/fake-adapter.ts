// An in-memory stand-in for NativeScript's views, for tests in Node: the same tags, a parent/children
// tree, `content` for single-child views, properties and listeners. `toXML()` prints the tree the way a
// NativeScript XML page would describe it.

import type { Listener, NativeAdapter } from './adapter.ts';

const LAYOUTS = new Set(['stackLayout', 'flexboxLayout', 'gridLayout', 'wrapLayout', 'absoluteLayout', 'dockLayout']);
const CONTENT_VIEWS = new Set(['page', 'scrollView', 'contentView']);
const TEXT_VIEWS = new Set(['label', 'button', 'textField', 'textView']);
const LEAF_VIEWS = new Set([...TEXT_VIEWS, 'image', 'switch', 'slider', 'activityIndicator']);
export const FAKE_TAGS = new Set([...LAYOUTS, ...CONTENT_VIEWS, ...LEAF_VIEWS]);

export class FakeView {
  readonly props = new Map<string, string>();
  readonly children: FakeView[] = [];
  readonly listeners = new Map<string, Set<Listener>>();
  parent: FakeView | null = null;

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
}
