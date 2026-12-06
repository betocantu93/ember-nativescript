// What the DOM shim needs from a native UI toolkit. One implementation drives NativeScript's views
// (nativescript-adapter.ts); the other records a tree in memory for tests in Node (fake-adapter.ts).

import type { FrameHost } from './navigator.ts';
import type { Platform } from './platform.ts';

export type Listener = (data: unknown) => void;

/** A list view's rows, for {@link NativeAdapter.bindList}. */
export interface ListOptions {
  /** The kinds of row, when there is more than one. The list only reuses a cell for a row of the same kind. */
  kinds?: readonly string[];
  /** The kind of the row at an index. */
  kindOf?: (index: number) => string;
}

export interface ListBinding {
  /** How many rows the list has. The list asks for the cells it shows on its next layout, not right away. */
  setCount(count: number): void;
  /** Stops asking for cells. */
  release(): void;
}

export interface NativeAdapter<View = unknown> {
  /** A view for an element's tag, or `null` for tags that have no view (they render nothing natively). */
  createView(tag: string): View | null;
  /**
   * Sets a property from a template attribute: a string for a static attribute, as NativeScript's XML gives it, and the
   * value itself for a dynamic one. `null` unsets it.
   */
  setProperty(view: View, name: string, value: unknown): void;
  /**
   * Whether the view has a property by this name. A dynamic attribute for one (`items={{this.list}}`) is set to its
   * value as is; any other attribute is set as a string, as in NativeScript's XML.
   */
  hasProperty?(view: View, name: string): boolean;
  /** Whether text children of this view become its `text` property (labels, buttons, text fields). */
  takesText(view: View): boolean;
  /** Which platform the views are for, for `ios:`, `android:` and `web:` attributes and the isIOS/isAndroid helpers. */
  readonly platform?: Platform;
  /** Puts `child` at `index` among the views `parent` holds. */
  insertChild(parent: View, child: View, index: number): void;
  removeChild(parent: View, child: View): void;
  /** Puts `child` in a property of `parent` that holds one view (a page's actionBar), or empties it with `null`. */
  setSlot(parent: View, property: string, child: View | null): void;
  /** Puts `child` at `index` in a property of `parent` that holds a list (an ActionBar's actionItems). */
  insertInSlot(parent: View, property: string, child: View, index: number): void;
  removeFromSlot(parent: View, property: string, child: View): void;
  on(view: View, event: string, listener: Listener): void;
  off(view: View, event: string, listener: Listener): void;
  /**
   * For views that make and recycle their own cells, such as NativeScript's ListView: calls `cell` with a cell's
   * container, new or recycled, and the row it is about to show. `null` when the view isn't a list.
   */
  /** Shows screens in a frame view (a Frame inside a tab), or `null` if the view isn't one. */
  frameHost?(view: View): FrameHost<View> | null;
  bindList?(view: View, cell: (container: View, index: number) => void, options?: ListOptions): ListBinding | null;
}
