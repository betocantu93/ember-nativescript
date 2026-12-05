// What the DOM shim needs from a native UI toolkit. One implementation drives NativeScript's views
// (nativescript-adapter.ts); the other records a tree in memory for tests in Node (fake-adapter.ts).

export type Listener = (data: unknown) => void;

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
}
