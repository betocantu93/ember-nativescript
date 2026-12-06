// Glint types for NativeScript's views in templates: which tags exist, what each accepts, and what its events carry.
//
// Attributes are derived from @nativescript/core's own classes, so every settable property of a view is known and
// typed: `items={{this.colors}}` on a listPicker must be an array, `date={{this.when}}` on a datePicker a Date. Static
// attributes are strings, as NativeScript's XML gives them, and are accepted where the property converts them:
// `isEnabled='false'`, `width='100'`, `color='red'`.
//
// Load it once, from a .d.ts in your app:
//
//   import 'ember-nativescript/glint';
//
// A plugin's view is added the way a tag is registered at runtime:
//
//   declare module 'ember-nativescript/glint' {
//     interface NativeElementTagNameMap { pager: Pager }
//   }

import type * as NS from '@nativescript/core';

export interface NativeElementTagNameMap {
  absoluteLayout: NS.AbsoluteLayout;
  actionBar: NS.ActionBar;
  actionItem: NS.ActionItem;
  activityIndicator: NS.ActivityIndicator;
  button: NS.Button;
  contentView: NS.ContentView;
  datePicker: NS.DatePicker;
  dockLayout: NS.DockLayout;
  flexboxLayout: NS.FlexboxLayout;
  formattedString: NS.FormattedString;
  frame: NS.Frame;
  gridLayout: NS.GridLayout;
  htmlView: NS.HtmlView;
  image: NS.Image;
  label: NS.Label;
  listPicker: NS.ListPicker;
  listView: NS.ListView;
  navigationButton: NS.NavigationButton;
  page: NS.Page;
  placeholder: NS.Placeholder;
  progress: NS.Progress;
  rootLayout: NS.RootLayout;
  scrollView: NS.ScrollView;
  searchBar: NS.SearchBar;
  segmentedBar: NS.SegmentedBar;
  segmentedBarItem: NS.SegmentedBarItem;
  slider: NS.Slider;
  span: NS.Span;
  stackLayout: NS.StackLayout;
  switch: NS.Switch;
  tabView: NS.TabView;
  tabViewItem: NS.TabViewItem;
  textField: NS.TextField;
  textView: NS.TextView;
  timePicker: NS.TimePicker;
  webView: NS.WebView;
  wrapLayout: NS.WrapLayout;
}

/** The element a native tag makes in a template: what modifiers and `...attributes` receive. */
export type NativeElementFor<Tag extends string, View> = Element & { readonly localName: Tag; readonly view: View };

/** What a NativeScript event handler receives, plus the element it was added on. */
export type NativeEvent<Data = NS.EventData, El = Element> = Data & { currentTarget: El };

type IfEquals<X, Y, A, B> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? A : B;

// Properties that aren't read-only, aren't methods, and aren't internals (`_`-prefixed, the native view handles).
type SettableKeys<View> = {
  [K in keyof View]-?: K extends
    `_${string}` | 'ios' | 'android' | 'nativeView' | 'nativeViewProtected' | 'parent' | 'style'
    ? never
    : View[K] extends (...args: never[]) => unknown
      ? never
      : IfEquals<{ [Q in K]: View[K] }, { -readonly [Q in K]: View[K] }, K, never>;
}[keyof View];

// How a value of that type is written as a static attribute.
type Written<T> = T extends boolean
  ? 'true' | 'false'
  : T extends number
    ? `${number}` | `${number}px` | `${number}%`
    : T extends NS.Color
      ? string
      : never;

type Numeric = number | `${number}`;

/** What a layout reads from its children, and what every view takes besides its properties. */
export interface CommonNativeAttributes {
  id?: string;
  class?: string;
  style?: string;
  row?: Numeric;
  col?: Numeric;
  rowSpan?: Numeric;
  colSpan?: Numeric;
  dock?: 'left' | 'top' | 'right' | 'bottom';
  left?: NS.CoreTypes.LengthType | `${number}`;
  top?: NS.CoreTypes.LengthType | `${number}`;
  order?: Numeric;
  flexGrow?: Numeric;
  flexShrink?: Numeric;
  flexWrapBefore?: boolean | 'true' | 'false';
  alignSelf?: NS.AlignSelf;
  /** Set on one platform only: `ios:text='Tap'`. A dotted name sets a nested property: `ios.position='right'`. */
  [
    platformOnly: `ios:${string}` | `android:${string}` | `web:${string}` | `ios.${string}` | `android.${string}`
  ]: unknown;
}

export type NativeAttributes<View> = {
  [K in SettableKeys<View>]?: View[K] | Written<View[K]> | null;
} & CommonNativeAttributes;

type NativeTags = {
  [Tag in keyof NativeElementTagNameMap & string]: NativeElementFor<Tag, NativeElementTagNameMap[Tag]>;
};

type NativeTagAttributes = {
  [Tag in keyof NativeElementTagNameMap]: NativeAttributes<NativeElementTagNameMap[Tag]>;
};

declare global {
  /** True in the web build (`ember-nativescript/vite-web`), false in the NativeScript bundles. */
  const __WEB__: boolean;

  // `label`, `button`, `span`, `progress` and `frame` are also HTML tags: their element type stays HTML's, but their
  // attributes are looked up by name, here first.
  interface GlintCustomElementTagNameMap extends NativeTags {}
  interface GlintCustomElementAttributesMap extends NativeTagAttributes {}

  // NativeScript's events, for `{{on}}`. Names HTML already has (`scroll`, `submit`, `focus`, `blur`) keep HTML's
  // types; type the handler's argument yourself for those.
  interface HTMLElementEventMap {
    tap: NativeEvent<NS.TapGestureEventData>;
    doubleTap: NativeEvent<NS.TapGestureEventData>;
    longPress: NativeEvent<NS.GestureEventData>;
    swipe: NativeEvent<NS.SwipeGestureEventData>;
    pan: NativeEvent<NS.PanGestureEventData>;
    pinch: NativeEvent<NS.PinchGestureEventData>;
    rotation: NativeEvent<NS.RotationGestureEventData>;
    touch: NativeEvent<NS.TouchGestureEventData>;
    loaded: NativeEvent;
    unloaded: NativeEvent;
    layoutChanged: NativeEvent;
    propertyChange: NativeEvent<NS.PropertyChangeData>;
    textChange: NativeEvent<NS.PropertyChangeData & { value: string }>;
    checkedChange: NativeEvent<NS.PropertyChangeData & { value: boolean }>;
    valueChange: NativeEvent<NS.PropertyChangeData & { value: number }>;
    dateChange: NativeEvent<NS.PropertyChangeData & { value: Date }>;
    timeChange: NativeEvent<NS.PropertyChangeData & { value: Date }>;
    selectedIndexChange: NativeEvent<NS.PropertyChangeData & { value: number }>;
    selectedIndexChanged: NativeEvent<NS.SelectedIndexChangedEventData>;
    returnPress: NativeEvent;
    clear: NativeEvent;
    itemTap: NativeEvent<NS.ItemEventData>;
    itemLoading: NativeEvent<NS.ItemEventData>;
    loadMoreItems: NativeEvent;
    navigatingTo: NativeEvent<NS.NavigatedData>;
    navigatedTo: NativeEvent<NS.NavigatedData>;
    navigatingFrom: NativeEvent<NS.NavigatedData>;
    navigatedFrom: NativeEvent<NS.NavigatedData>;
    showingModally: NativeEvent<NS.ShownModallyData>;
    shownModally: NativeEvent<NS.ShownModallyData>;
    loadStarted: NativeEvent<NS.LoadEventData>;
    loadFinished: NativeEvent<NS.LoadEventData>;
  }
}
