// The adapter that drives NativeScript's views on a device. Not run in this repository's tests (they need iOS or
// Android); `pnpm typecheck` checks it against @nativescript/core's types.
//
// Static attributes arrive as strings, as they would from NativeScript's XML, and are assigned the same way;
// dynamic ones arrive as their values (an array, a Date, an ImageSource) and are assigned as they are.
// Strings: NativeScript's properties convert them themselves (`isEnabled="false"`, `columns="*, auto"` on a
// GridLayout), attached layout properties such as `col` go through their layout's setter, `class` sets className
// and `style` sets inline CSS. A dotted name sets a nested property (`ios.position` on an ActionItem).

import {
  AbsoluteLayout,
  ActionBar,
  ActionItem,
  ActivityIndicator,
  Button,
  ContentView,
  DatePicker,
  DockLayout,
  FlexboxLayout,
  FormattedString,
  Frame,
  GridLayout,
  HtmlView,
  Image,
  isIOS,
  type ItemEventData,
  Label,
  LayoutBase,
  ListPicker,
  ListView,
  NavigationButton,
  ObservableArray,
  Page,
  Placeholder,
  Progress,
  RootLayout,
  ScrollView,
  SearchBar,
  SegmentedBar,
  SegmentedBarItem,
  Slider,
  Span,
  StackLayout,
  Switch,
  TabView,
  TabViewItem,
  TextField,
  TextView,
  TimePicker,
  View,
  type ViewBase,
  WebView,
  WrapLayout,
} from '@nativescript/core';

import type { ListBinding, Listener, ListOptions, NativeAdapter } from './adapter.ts';
import { defineElement, type ElementDefinition } from './elements.ts';
import { FrameNavigationHost } from './frame-host.ts';
import type { FrameHost } from './navigator.ts';

const VIEWS = new Map<string, () => ViewBase>(
  Object.entries({
    absoluteLayout: () => new AbsoluteLayout(),
    actionBar: () => new ActionBar(),
    actionItem: () => new ActionItem(),
    activityIndicator: () => new ActivityIndicator(),
    button: () => new Button(),
    contentView: () => new ContentView(),
    datePicker: () => new DatePicker(),
    dockLayout: () => new DockLayout(),
    flexboxLayout: () => new FlexboxLayout(),
    formattedString: () => new FormattedString(),
    frame: () => new Frame(),
    gridLayout: () => new GridLayout(),
    htmlView: () => new HtmlView(),
    image: () => new Image(),
    label: () => new Label(),
    listPicker: () => new ListPicker(),
    listView: () => new ListView(),
    navigationButton: () => new NavigationButton(),
    page: () => new Page(),
    placeholder: () => new Placeholder(),
    progress: () => new Progress(),
    rootLayout: () => new RootLayout(),
    scrollView: () => new ScrollView(),
    searchBar: () => new SearchBar(),
    segmentedBar: () => new SegmentedBar(),
    segmentedBarItem: () => new SegmentedBarItem(),
    slider: () => new Slider(),
    span: () => new Span(),
    stackLayout: () => new StackLayout(),
    switch: () => new Switch(),
    tabView: () => new TabView(),
    tabViewItem: () => new TabViewItem(),
    textField: () => new TextField(),
    textView: () => new TextView(),
    timePicker: () => new TimePicker(),
    webView: () => new WebView(),
    wrapLayout: () => new WrapLayout(),
  }),
);

/**
 * Makes a tag available in templates, for a plugin's view: `registerElement('pager', () => new Pager(), { childSlot:
 * { property: 'items', list: true } })`. The definition says which children go into properties rather than being
 * child views (see elements.ts); leave it out for a view that lays out its children or has none.
 */
export function registerElement(tag: string, create: () => ViewBase, definition?: ElementDefinition): void {
  VIEWS.set(tag, create);
  if (definition) defineElement(tag, definition);
}

// Views whose text children become their `text` property.
const takesText = (view: ViewBase): boolean =>
  view instanceof Label ||
  view instanceof Button ||
  view instanceof TextField ||
  view instanceof TextView ||
  view instanceof Span;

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

type Bag = Record<string, unknown>;

export class NativeScriptAdapter implements NativeAdapter<ViewBase> {
  readonly platform = isIOS ? ('ios' as const) : ('android' as const);

  createView(tag: string): ViewBase | null {
    return VIEWS.get(tag)?.() ?? null;
  }

  setProperty(view: ViewBase, name: string, value: unknown): void {
    if (name === 'class') {
      view.className = value === null ? '' : String(value);
    } else if (name === 'style') {
      // NativeScript parses an inline CSS string assigned to `style`, as XML's style="…" does.
      (view as unknown as { style: unknown }).style = value ?? '';
    } else if (ATTACHED[name]) {
      if (value !== null) ATTACHED[name](view as View, String(value));
    } else if (name.includes('.')) {
      const path = name.split('.');
      const last = path.pop()!;
      let target = view as unknown as Bag;
      for (const key of path) target = (target[key] ??= {}) as Bag;
      target[last] = value === null ? undefined : value;
    } else {
      // Unset goes back to the property's default.
      (view as unknown as Bag)[name] = value === null ? undefined : value;
    }
  }

  // NativeScript defines its properties as accessors on each view class, so `in` finds them (`items` on a
  // ListPicker, `date` on a DatePicker). Layout properties such as `col` aren't, and stay strings.
  hasProperty(view: ViewBase, name: string): boolean {
    return name.replace(/^(ios|android):/, '') in view;
  }

  takesText(view: ViewBase): boolean {
    return takesText(view);
  }

  /** What `<NativeFrame>` navigates in: a Frame shows screens, nothing else does. */
  frameHost(view: ViewBase): FrameHost<View> | null {
    return view instanceof Frame ? new FrameNavigationHost(view) : null;
  }

  insertChild(parent: ViewBase, child: ViewBase, index: number): void {
    if (parent instanceof LayoutBase) {
      parent.insertChild(child as View, index);
    } else if (parent instanceof ContentView || parent instanceof Page || parent instanceof ScrollView) {
      parent.content = child as View;
    } else {
      throw new Error(`[ember-nativescript] <${parent.typeName}> can't hold views.`);
    }
  }

  removeChild(parent: ViewBase, child: ViewBase): void {
    if (parent instanceof LayoutBase) {
      parent.removeChild(child as View);
    } else if ((parent as ContentView).content === child) {
      (parent as ContentView).content = null as unknown as View;
    }
  }

  // A page always has an ActionBar (setting it to null throws): taking ours out puts back a blank one, as a page
  // that never had one shows.
  setSlot(parent: ViewBase, property: string, child: ViewBase | null): void {
    if (!child && parent instanceof Page && property === 'actionBar') {
      parent.actionBar = new ActionBar();
      return;
    }
    const bag = parent as unknown as Bag;
    if (child || bag[property]) bag[property] = child ?? null;
  }

  // NativeScript's list properties are set three ways: an ActionBar's actionItems through addItem and removeItem, a
  // FormattedString's spans as an ObservableArray it watches, and a SegmentedBar's or TabView's items by assigning a new
  // array, which its property handler compares with the old one.
  insertInSlot(parent: ViewBase, property: string, child: ViewBase, index: number): void {
    this.#updateList(parent, property, (items) => items.splice(index, 0, child));
  }

  removeFromSlot(parent: ViewBase, property: string, child: ViewBase): void {
    this.#updateList(parent, property, (items) => {
      const index = items.indexOf(child);
      if (index !== -1) items.splice(index, 1);
    });
  }

  #updateList(parent: ViewBase, property: string, change: (items: ViewBase[]) => void): void {
    if (parent instanceof ActionBar && property === 'actionItems') {
      const items = parent.actionItems.getItems();
      const next = [...items];
      change(next);
      for (const item of items) parent.actionItems.removeItem(item);
      for (const item of next) parent.actionItems.addItem(item as ActionItem);
      return;
    }

    const current = (parent as unknown as Bag)[property];
    if (current instanceof ObservableArray) {
      const next = [...current] as ViewBase[];
      change(next);
      current.splice(0, current.length, ...next);
      return;
    }

    const next = [...((current as ViewBase[] | undefined) ?? [])];
    change(next);
    (parent as unknown as Bag)[property] = next;
  }

  on(view: ViewBase, event: string, listener: Listener): void {
    view.on(event, listener);
  }

  off(view: ViewBase, event: string, listener: Listener): void {
    view.off(event, listener);
  }

  // Each cell is an empty StackLayout from the item template; ember-native renders the row into it. `items` is only a
  // count (an ItemsSource whose items are their indexes): the rows read their item from Ember's state, not from
  // NativeScript's binding context.
  bindList(
    view: ViewBase,
    cell: (container: ViewBase, index: number) => void,
    options: ListOptions = {},
  ): ListBinding | null {
    if (!(view instanceof ListView)) return null;

    const onItemLoading = (data: unknown) => {
      const args = data as ItemEventData;
      cell(args.view, args.index);
    };
    const { kinds, kindOf } = options;
    if (kinds && kindOf) {
      // One template per kind: the list keeps a pool of cells per kind, and reuses a cell only for its kind.
      view.itemTemplates = kinds.map((key) => ({ key, createView: () => new StackLayout() }));
      view.itemTemplateSelector = (_item: unknown, index: number) => kindOf(index);
    } else {
      view.itemTemplate = () => new StackLayout();
    }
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
