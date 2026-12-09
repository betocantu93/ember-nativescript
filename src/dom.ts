// A minimal DOM for Glimmer whose elements are native views. Glimmer builds and updates a tree of
// elements, text nodes and comments through a small part of the DOM API; this file implements that part
// and mirrors every change onto views through a NativeAdapter.
//
// - An element gets a view from the adapter by its tag. Its element children with views become the
//   view's children, in order; comments, text nodes and elements without views are skipped when the
//   native index is worked out.
// - Text children of a view that takes text (label, button, textField) become its `text` property.
//   Text anywhere else has no native counterpart and is dropped (`droppedText` counts it).
// - Some children go into a property of their parent instead (a page's ActionBar, a label's FormattedString): see
//   elements.ts.
// - `ios:`, `android:` and `web:` attributes only apply on that platform, as in NativeScript's XML.
// - Attributes become view properties: a static attribute as the string it is, as NativeScript's XML assigns it, and
//   a dynamic one as its value (an array of items, a Date, an image), the way Vue and React set props.
// - Event listeners become view listeners.
// - What a native toolkit can't do (HTML strings, SVG) throws with a message instead of half-working.

import type { Listener, NativeAdapter } from './adapter.ts';
import { type Slot, slotFor, waitsForChild } from './elements.ts';

export const ELEMENT_NODE = 1;
export const TEXT_NODE = 3;
export const COMMENT_NODE = 8;
export const DOCUMENT_NODE = 9;
export const DOCUMENT_FRAGMENT_NODE = 11;

export const HTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';

const unsupported = (what: string): never => {
  throw new Error(`[ember-nativescript] ${what} has no native counterpart.`);
};

export abstract class NativeNode {
  abstract readonly nodeType: number;
  parentNode: NativeParent | null = null;
  previousSibling: NativeNode | null = null;
  nextSibling: NativeNode | null = null;

  constructor(readonly ownerDocument: NativeDocument) {}

  get parentElement(): NativeElement | null {
    return this.parentNode instanceof NativeElement ? this.parentNode : null;
  }

  abstract get nodeName(): string;
}

abstract class NativeParent extends NativeNode {
  firstChild: NativeNode | null = null;
  lastChild: NativeNode | null = null;

  get childNodes(): NativeNode[] {
    const nodes: NativeNode[] = [];
    for (let node = this.firstChild; node; node = node.nextSibling) nodes.push(node);
    return nodes;
  }

  appendChild<T extends NativeNode>(node: T): T {
    return this.insertBefore(node, null);
  }

  insertBefore<T extends NativeNode>(node: T, reference: NativeNode | null): T {
    if (node instanceof NativeFragment) {
      for (let child = node.firstChild; child;) {
        const next = child.nextSibling;
        this.insertBefore(child, reference);
        child = next;
      }
      return node;
    }

    if (reference && reference.parentNode !== this) {
      throw new Error('[ember-nativescript] insertBefore: the reference node is not a child of this node.');
    }

    node.parentNode?.removeChild(node);

    const previous = reference ? reference.previousSibling : this.lastChild;
    node.parentNode = this;
    node.previousSibling = previous;
    node.nextSibling = reference;
    if (previous) previous.nextSibling = node;
    else this.firstChild = node;
    if (reference) reference.previousSibling = node;
    else this.lastChild = node;

    this.childInserted(node);
    return node;
  }

  removeChild<T extends NativeNode>(node: T): T {
    if (node.parentNode !== this) {
      throw new Error('[ember-nativescript] removeChild: the node is not a child of this node.');
    }

    this.childRemoving(node);

    if (node.previousSibling) node.previousSibling.nextSibling = node.nextSibling;
    else this.firstChild = node.nextSibling;
    if (node.nextSibling) node.nextSibling.previousSibling = node.previousSibling;
    else this.lastChild = node.previousSibling;
    node.parentNode = node.previousSibling = node.nextSibling = null;

    this.childRemoved(node);
    return node;
  }

  /** Empties the node, then appends `nodes`. Ember 7.6's renderComponent clears its target with it. */
  replaceChildren(...nodes: NativeNode[]): void {
    while (this.lastChild) this.removeChild(this.lastChild);
    for (const node of nodes) this.appendChild(node);
  }

  protected childInserted(_node: NativeNode): void {}
  protected childRemoving(_node: NativeNode): void {}
  protected childRemoved(_node: NativeNode): void {}
}

export class NativeText extends NativeNode {
  readonly nodeType = TEXT_NODE;
  #data: string;

  constructor(document: NativeDocument, data: string) {
    super(document);
    this.#data = data;
  }

  get nodeName(): string {
    return '#text';
  }

  get nodeValue(): string {
    return this.#data;
  }

  // Glimmer updates dynamic text by assigning nodeValue.
  set nodeValue(value: string) {
    this.#data = value;
    this.parentElement?.syncText();
  }

  get data(): string {
    return this.#data;
  }

  set data(value: string) {
    this.nodeValue = value;
  }

  get textContent(): string {
    return this.#data;
  }
}

export class NativeComment extends NativeNode {
  readonly nodeType = COMMENT_NODE;

  constructor(
    document: NativeDocument,
    public nodeValue: string,
  ) {
    super(document);
  }

  get nodeName(): string {
    return '#comment';
  }
}

export class NativeFragment extends NativeParent {
  readonly nodeType = DOCUMENT_FRAGMENT_NODE;

  get nodeName(): string {
    return '#document-fragment';
  }
}

export class NativeElement extends NativeParent {
  readonly nodeType = ELEMENT_NODE;
  readonly namespaceURI = HTML_NAMESPACE;
  readonly attributes = new Map<string, string>();
  /** Values set as properties, as they are: what dynamic attributes such as `items={{this.list}}` assigned. */
  readonly properties = new Map<string, unknown>();
  readonly view: unknown;
  readonly #listeners = new Map<string, Map<Listener, Listener>>();
  #text: string | undefined;
  /** Whether the child this element waits for (Slot.required) is in. */
  #filled = false;

  constructor(
    document: NativeDocument,
    readonly localName: string,
    view?: unknown,
  ) {
    super(document);
    this.view = view === undefined ? document.adapter.createView(localName) : view;
    if (this.view) exposeViewProperties(this);
  }

  get tagName(): string {
    return this.localName.toUpperCase();
  }

  get nodeName(): string {
    return this.tagName;
  }

  // Ember's development build of {{on}} names the element in its errors with these.
  get id(): string {
    return this.attributes.get('id') ?? '';
  }

  // Glimmer sets a dynamic attribute as a property when `name in element`, which a getter makes true.
  set id(value: string) {
    this.setAttribute('id', value);
  }

  get classList(): string[] {
    return (this.attributes.get('class') ?? '').split(/\s+/).filter(Boolean);
  }

  get #adapter(): NativeAdapter {
    return this.ownerDocument.adapter;
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }

  setAttribute(name: string, value: string): void {
    const local = this.#forThisPlatform(name);
    if (local === undefined) return;
    if (local !== name) return this.setAttribute(local, value);
    const string = String(value);
    this.attributes.set(name, string);
    this.properties.delete(name);
    if (this.view) this.#adapter.setProperty(this.view, name, string);
  }

  removeAttribute(name: string): void {
    const local = this.#forThisPlatform(name);
    if (local === undefined) return;
    if (local !== name) return this.removeAttribute(local);
    this.attributes.delete(name);
    this.properties.delete(name);
    if (this.view) this.#adapter.setProperty(this.view, name, null);
  }

  /** Sets a view property to a value as it is. Glimmer does this for dynamic attributes, through `element[name] = value`. */
  setProperty(name: string, value: unknown): void {
    const local = this.#forThisPlatform(name);
    if (local === undefined) return;
    if (local !== name) return this.setProperty(local, value);
    if (value === null || value === undefined) {
      this.attributes.delete(name);
      this.properties.delete(name);
    } else {
      this.properties.set(name, value);
      if (typeof value === 'object' || typeof value === 'function') this.attributes.delete(name);
      else this.attributes.set(name, String(value));
    }

    if (this.view) this.#adapter.setProperty(this.view, name, value ?? null);
  }

  // Glimmer only uses namespaced attributes for SVG and xlink.
  setAttributeNS(namespace: string | null, name: string, value: string): void {
    if (namespace) unsupported(`The attribute ${name} in namespace ${namespace}`);
    this.setAttribute(name, value);
  }

  removeAttributeNS(_namespace: string | null, name: string): void {
    this.removeAttribute(name);
  }

  addEventListener(event: string, listener: Listener | { handleEvent: Listener }): void {
    let byListener = this.#listeners.get(event);
    if (!byListener) this.#listeners.set(event, (byListener = new Map()));
    if (byListener.has(listener as Listener)) return;

    const handle: Listener =
      typeof listener === 'function' ? listener : (data) => (listener as { handleEvent: Listener }).handleEvent(data);
    // As on the web, the handler can tell which element it was added on.
    const call: Listener = (data) => {
      if (data !== null && typeof data === 'object') (data as { currentTarget?: unknown }).currentTarget = this;
      handle(data);
    };
    byListener.set(listener as Listener, call);
    if (this.view) this.#adapter.on(this.view, event, call);
  }

  removeEventListener(event: string, listener: Listener): void {
    const call = this.#listeners.get(event)?.get(listener);
    if (!call) return;

    this.#listeners.get(event)!.delete(listener);
    if (this.view) this.#adapter.off(this.view, event, call);
  }

  /** How many listeners the element holds, for tests that check clean-up. */
  get listenerCount(): number {
    let count = 0;
    for (const byListener of this.#listeners.values()) count += byListener.size;
    return count;
  }

  get textContent(): string {
    return this.childNodes.map((node) => (node as { textContent?: string }).textContent ?? '').join('');
  }

  // `renderComponent` clears its target the first time; nothing else may be assigned.
  set innerHTML(html: string) {
    if (html !== '') unsupported('Setting innerHTML (a triple-curly {{{html}}} or htmlSafe string)');
    while (this.firstChild) this.removeChild(this.firstChild);
  }

  insertAdjacentHTML(): never {
    return unsupported('insertAdjacentHTML (a triple-curly {{{html}}} or htmlSafe string)');
  }

  // `ios:title` is `title` on iOS and nothing elsewhere; `android:` and `web:` likewise.
  #forThisPlatform(name: string): string | undefined {
    const match = /^(ios|android|web):(.+)$/.exec(name);
    if (!match) return name;
    return match[1] === this.#adapter.platform ? match[2] : undefined;
  }

  /** Recomputes the text property of a view that takes text from its text children. */
  syncText(): void {
    if (!this.view || !this.#adapter.takesText(this.view)) return;

    let text = '';
    for (let node = this.firstChild; node; node = node.nextSibling) {
      if (node instanceof NativeText) text += node.nodeValue;
    }

    if (text !== this.#text) {
      this.#text = text;
      this.#adapter.setProperty(this.view, 'text', text);
    }
  }

  protected override childInserted(node: NativeNode): void {
    if (node instanceof NativeText) {
      if (this.view && this.#adapter.takesText(this.view)) this.syncText();
      else if (node.nodeValue.trim()) this.ownerDocument.droppedText.push(node.nodeValue);
      return;
    }

    const slot = node instanceof NativeElement ? this.#slotOf(node) : undefined;

    if (slot && this.view && (node as NativeElement).view) {
      const element = node as NativeElement;
      if (slot.list) {
        // An item that waits for its own child goes in when the child does: see #place.
        if (element.#ready)
          this.#adapter.insertInSlot(this.view, slot.property, element.view, this.#indexIn(slot, element));
        return;
      }
      this.#adapter.setSlot(this.view, slot.property, element.view);
      if (slot.required) {
        this.#filled = true;
        if (this.parentNode instanceof NativeElement) this.parentNode.#place(this);
      }
    } else if (node instanceof NativeElement && node.view && this.view) {
      this.#adapter.insertChild(this.view, node.view, this.#nativeIndexOf(node));
    } else if (node instanceof NativeElement && node.view && !this.view) {
      unsupported(`A <${node.localName}> inside <${this.localName}>, which has no view,`);
    }
  }

  protected override childRemoving(node: NativeNode): void {
    if (!(node instanceof NativeElement) || !node.view || !this.view) return;

    const slot = this.#slotOf(node);
    if (slot?.list) {
      if (node.#ready) this.#adapter.removeFromSlot(this.view, slot.property, node.view);
    } else if (slot) {
      if (slot.required && this.#filled) {
        // Without its child it can't stay in its parent's list either.
        if (this.parentNode instanceof NativeElement) this.parentNode.#displace(this);
        this.#filled = false;
      }
      this.#adapter.setSlot(this.view, slot.property, null);
    } else this.#adapter.removeChild(this.view, node.view);
  }

  protected override childRemoved(node: NativeNode): void {
    if (node instanceof NativeText) this.syncText();
  }

  #slotOf(child: NativeElement): Slot | undefined {
    return slotFor(this.localName, child.localName);
  }

  /** Whether this element can go into a list of its parent: it waits for no child, or the child is in. */
  get #ready(): boolean {
    return this.#filled || !waitsForChild(this.localName);
  }

  // A child that was waiting for its own child now has it: into the list, where it would have gone.
  #place(child: NativeElement): void {
    const slot = this.#slotOf(child);
    if (slot?.list && this.view && child.view)
      this.#adapter.insertInSlot(this.view, slot.property, child.view, this.#indexIn(slot, child));
  }

  #displace(child: NativeElement): void {
    const slot = this.#slotOf(child);
    if (slot?.list && this.view && child.view) this.#adapter.removeFromSlot(this.view, slot.property, child.view);
  }

  // Where a child view goes among its parent's views: children that went into a slot don't count.
  #nativeIndexOf(target: NativeElement): number {
    let index = 0;
    for (let node = this.firstChild; node && node !== target; node = node.nextSibling) {
      if (node instanceof NativeElement && node.view && !this.#slotOf(node)) index++;
    }
    return index;
  }

  // Where a child goes in a list slot: after the earlier children in the same slot.
  #indexIn(slot: Slot, target: NativeElement): number {
    let index = 0;
    for (let node = this.firstChild; node && node !== target; node = node.nextSibling) {
      if (node instanceof NativeElement && node.view && node.#ready && this.#slotOf(node)?.property === slot.property)
        index++;
    }
    return index;
  }
}

// Glimmer sets a dynamic attribute as a property when `name in element`, and otherwise turns its value into a string
// for setAttribute. Each element with a view gets a prototype that answers `in` for the properties its view has
// (adapter.hasProperty) and sends assignments to them to setProperty, so `items={{this.contacts}}` reaches a
// ListPicker as an array. It's a proxy in the prototype chain rather than around the element, which would break the
// element's private fields; it only sees names the element itself doesn't have.
function exposeViewProperties(element: NativeElement): void {
  const { view } = element;
  const adapter = element.ownerDocument.adapter;
  const isViewProperty = (target: object, key: string | symbol): key is string =>
    typeof key === 'string' && !Reflect.has(target, key) && Boolean(adapter.hasProperty?.(view, key));

  Object.setPrototypeOf(
    element,
    new Proxy(NativeElement.prototype, {
      getPrototypeOf: () => NativeElement.prototype,
      has: (target, key) => Reflect.has(target, key) || isViewProperty(target, key),
      get(target, key, receiver) {
        return receiver === element && isViewProperty(target, key)
          ? element.properties.get(key)
          : Reflect.get(target, key, receiver);
      },
      set(target, key, value, receiver) {
        if (receiver !== element || !isViewProperty(target, key)) return Reflect.set(target, key, value, receiver);
        element.setProperty(key, value);
        return true;
      },
    }),
  );
}

export class NativeDocument extends NativeParent {
  readonly nodeType = DOCUMENT_NODE;
  /** Text that landed outside a view that takes text, so nothing shows it. */
  readonly droppedText: string[] = [];

  constructor(readonly adapter: NativeAdapter) {
    super(undefined as unknown as NativeDocument);
    (this as { ownerDocument: NativeDocument }).ownerDocument = this;
  }

  get nodeName(): string {
    return '#document';
  }

  createElement(tag: string): NativeElement {
    return new NativeElement(this, tag);
  }

  createElementNS(namespace: string | null, tag: string): NativeElement {
    if (namespace && namespace !== HTML_NAMESPACE) unsupported(`<${tag}> in namespace ${namespace} (SVG or MathML)`);
    return this.createElement(tag);
  }

  /** An element for a view the toolkit made itself, such as a list's cell, so Glimmer can render into it. */
  adopt(view: unknown, tag = 'cell'): NativeElement {
    return new NativeElement(this, tag, view);
  }

  createTextNode(data: string): NativeText {
    return new NativeText(this, data);
  }

  createComment(data: string): NativeComment {
    return new NativeComment(this, data);
  }

  createDocumentFragment(): NativeFragment {
    return new NativeFragment(this);
  }
}
