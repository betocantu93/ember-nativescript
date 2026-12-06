// What the DOM shim needs from a native UI toolkit. One implementation drives NativeScript's views
// (nativescript-adapter.ts); the other records a tree in memory for tests in Node (fake-adapter.ts).

export type Listener = (data: unknown) => void;

/** A list view's rows, for {@link NativeAdapter.bindList}. */
export interface ListBinding {
  /** How many rows the list has. The list asks for the cells it shows on its next layout, not right away. */
  setCount(count: number): void;
  /** Stops asking for cells. */
  release(): void;
}

export interface NativeAdapter<View = unknown> {
  /** A view for an element's tag, or `null` for tags that have no view (they render nothing natively). */
  createView(tag: string): View | null;
  /** Sets a property from a template attribute. Values arrive as strings, as NativeScript's XML gives them. */
  setProperty(view: View, name: string, value: string | null): void;
  /** Whether text children of this view become its `text` property (labels, buttons, text fields). */
  takesText(view: View): boolean;
  /** Puts `child` at `index` among the views `parent` holds. */
  insertChild(parent: View, child: View, index: number): void;
  removeChild(parent: View, child: View): void;
  on(view: View, event: string, listener: Listener): void;
  off(view: View, event: string, listener: Listener): void;
  /**
   * For views that make and recycle their own cells, such as NativeScript's ListView: calls `cell` with a cell's
   * container, new or recycled, and the row it is about to show. `null` when the view isn't a list.
   */
  bindList?(view: View, cell: (container: View, index: number) => void): ListBinding | null;
}
