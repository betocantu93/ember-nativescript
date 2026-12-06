// What tests in Node get for @nativescript/core (see vitest.ts): the names ember-nativescript and an app commonly
// import, so modules load; nothing here draws or talks to a platform. Views render to FakeViews, not to these.
// ApplicationSettings keeps values in memory, per test file. An app that imports something else from core mocks it
// with vi.mock.
/* eslint-disable @typescript-eslint/no-extraneous-class -- placeholders for classes the tests never construct */

class Stub {
  on(): void {}
  off(): void {}
  notify(): void {}
}

export class Observable extends Stub {}
export class ViewBase extends Stub {}
export class View extends ViewBase {}
export class LayoutBase extends View {}
export class ContentView extends View {}
export class AbsoluteLayout extends LayoutBase {}
export class DockLayout extends LayoutBase {}
export class FlexboxLayout extends LayoutBase {}
export class GridLayout extends LayoutBase {}
export class RootLayout extends LayoutBase {}
export class StackLayout extends LayoutBase {}
export class WrapLayout extends LayoutBase {}
export class ScrollView extends ContentView {}
export class Page extends ContentView {}
export class Frame extends View {}
export class ActionBar extends View {}
export class ActionItem extends ViewBase {}
export class NavigationButton extends ActionItem {}
export class ActivityIndicator extends View {}
export class Button extends View {}
export class DatePicker extends View {}
export class HtmlView extends View {}
export class Image extends View {}
export class Label extends View {}
export class ListPicker extends View {}
export class ListView extends View {
  static itemLoadingEvent = 'itemLoading';
}
export class Placeholder extends View {}
export class Progress extends View {}
export class SearchBar extends View {}
export class SegmentedBar extends View {}
export class SegmentedBarItem extends ViewBase {}
export class Slider extends View {}
export class Switch extends View {}
export class TabView extends View {}
export class TabViewItem extends ViewBase {}
export class TextField extends View {}
export class TextView extends View {}
export class TimePicker extends View {}
export class WebView extends View {}
export class FormattedString extends ViewBase {}
export class Span extends ViewBase {}
export class ObservableArray<T> extends Array<T> {}

export class Color {
  constructor(readonly hex: string) {}
}

export class Animation {
  play(): Promise<void> {
    return Promise.resolve();
  }
  cancel(): void {}
}

export const isIOS = false;
export const isAndroid = false;

export const Application = { run(): void {}, on(): void {}, off(): void {}, android: {}, ios: {} };

const settings = new Map<string, unknown>();
export const ApplicationSettings = {
  getString: (key: string, fallback?: string) => (settings.get(key) as string | undefined) ?? fallback,
  setString: (key: string, value: string) => void settings.set(key, value),
  getNumber: (key: string, fallback?: number) => (settings.get(key) as number | undefined) ?? fallback,
  setNumber: (key: string, value: number) => void settings.set(key, value),
  getBoolean: (key: string, fallback?: boolean) => (settings.get(key) as boolean | undefined) ?? fallback,
  setBoolean: (key: string, value: boolean) => void settings.set(key, value),
  hasKey: (key: string) => settings.has(key),
  remove: (key: string) => void settings.delete(key),
  clear: () => settings.clear(),
  getAllKeys: () => [...settings.keys()],
};

export const Screen = { mainScreen: { widthDIPs: 390, heightDIPs: 844, scale: 3 } };
export const Device = { os: 'test', osVersion: '0', model: 'test', language: 'en', region: 'US' };
export const Utils = { android: {}, ios: {}, isRealDevice: () => false };
export const CoreTypes = {};
export const Trace = { isEnabled: () => false, write(): void {}, categories: {}, messageType: {} };
