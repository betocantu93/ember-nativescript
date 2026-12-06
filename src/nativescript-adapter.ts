// The adapter that drives NativeScript's views on a device. Not run in this repository's tests (they need
// iOS or Android); `pnpm typecheck` checks it against @nativescript/core's types.
//
// Attributes arrive as strings, as they would from NativeScript's XML, and are assigned the same way:
// NativeScript's properties convert strings themselves (`isEnabled="false"`, `columns="*, auto"`,
// `columns="*, auto"` on a GridLayout), attached layout properties such as `col` go through their layout's
// setter, `class` sets className and `style` sets inline CSS.

import {
  AbsoluteLayout,
  ActivityIndicator,
  Button,
  ContentView,
  DockLayout,
  FlexboxLayout,
  GridLayout,
  Image,
  type ItemEventData,
  Label,
  LayoutBase,
  ListView,
  Page,
  ScrollView,
  Slider,
  StackLayout,
  Switch,
  TextField,
  TextView,
  View,
  WrapLayout,
} from '@nativescript/core';

import type { ListBinding, Listener, NativeAdapter } from './adapter.ts';

const VIEWS: Record<string, new () => View> = {
  absoluteLayout: AbsoluteLayout,
  activityIndicator: ActivityIndicator,
  button: Button,
  contentView: ContentView,
  dockLayout: DockLayout,
  flexboxLayout: FlexboxLayout,
  gridLayout: GridLayout,
  image: Image,
  label: Label,
  listView: ListView,
  page: Page,
  scrollView: ScrollView,
  slider: Slider,
  stackLayout: StackLayout,
  switch: Switch,
  textField: TextField,
  textView: TextView,
  wrapLayout: WrapLayout,
};

const TEXT_VIEWS = new Set<new () => View>([Label, Button, TextField, TextView]);

// Properties a view's parent layout reads, written on the child: GridLayout's row/col, DockLayout's dock,
// AbsoluteLayout's left/top, FlexboxLayout's order/flexGrow…
const ATTACHED: Record<string, (view: View, value: string) => void> = {
  row: (view, value) => GridLayout.setRow(view, Number(value)),
  col: (view, value) => GridLayout.setColumn(view, Number(value)),
  rowSpan: (view, value) => GridLayout.setRowSpan(view, Number(value)),
  colSpan: (view, value) => GridLayout.setColumnSpan(view, Number(value)),
  dock: (view, value) => DockLayout.setDock(view, value as never),
  left: (view, value) => AbsoluteLayout.setLeft(view, Number(value)),
  top: (view, value) => AbsoluteLayout.setTop(view, Number(value)),
  order: (view, value) => FlexboxLayout.setOrder(view, Number(value)),
  flexGrow: (view, value) => FlexboxLayout.setFlexGrow(view, Number(value)),
  flexShrink: (view, value) => FlexboxLayout.setFlexShrink(view, Number(value)),
};

export class NativeScriptAdapter implements NativeAdapter<View> {
  createView(tag: string): View | null {
    const Klass = VIEWS[tag];
    return Klass ? new Klass() : null;
  }

  setProperty(view: View, name: string, value: string | null): void {
    if (name === 'class') {
      view.className = value ?? '';
    } else if (name === 'style') {
      // NativeScript parses an inline CSS string assigned to `style`, as XML's style="…" does.
      (view as unknown as { style: string }).style = value ?? '';
    } else if (ATTACHED[name]) {
      if (value !== null) ATTACHED[name](view, value);
    } else {
      // Unset goes back to the property's default.
      (view as unknown as Record<string, unknown>)[name] = value === null ? undefined : value;
    }
  }

  takesText(view: View): boolean {
    return TEXT_VIEWS.has(view.constructor as new () => View);
  }

  insertChild(parent: View, child: View, index: number): void {
    if (parent instanceof LayoutBase) {
      parent.insertChild(child, index);
    } else if (parent instanceof ContentView || parent instanceof Page || parent instanceof ScrollView) {
      parent.content = child;
    } else {
      throw new Error(`[ember-native] <${parent.typeName}> can't hold views.`);
    }
  }

  removeChild(parent: View, child: View): void {
    if (parent instanceof LayoutBase) {
      parent.removeChild(child);
    } else if ((parent as ContentView).content === child) {
      (parent as ContentView).content = null as unknown as View;
    }
  }

  on(view: View, event: string, listener: Listener): void {
    view.on(event, listener);
  }

  off(view: View, event: string, listener: Listener): void {
    view.off(event, listener);
  }

  // Each cell is an empty StackLayout from the item template; ember-native renders the row into it. `items` is only a
  // count (an ItemsSource whose items are their indexes): the rows read their item from Ember's state, not from
  // NativeScript's binding context.
  bindList(view: View, cell: (container: View, index: number) => void): ListBinding | null {
    if (!(view instanceof ListView)) return null;

    const onItemLoading = (data: unknown) => {
      const args = data as ItemEventData;
      cell(args.view, args.index);
    };
    view.itemTemplate = () => new StackLayout();
    view.on(ListView.itemLoadingEvent, onItemLoading);

    return {
      setCount(count) {
        view.items = { length: count, getItem: (index: number) => index };
        view.refresh();
      },
      release() {
        view.off(ListView.itemLoadingEvent, onItemLoading);
      },
    };
  }
}
