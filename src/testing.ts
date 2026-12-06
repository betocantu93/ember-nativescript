// Tests for an app, in Node and without a phone: the app's screens render into fake views that keep their properties,
// children and listeners, and a fake Frame that navigates as NativeScript's does.
//
//   const app = await startApp(Home, { services: { session: Session } });
//   await app.type('#name', 'Ada');
//   await app.tap('.save');
//   expect(app.find('.greeting').text).toBe('Hello, Ada');
//
// Run them with Vitest and `emberTestConfig()` from 'ember-nativescript/vitest', which stands a stub in for
// @nativescript/core. Native code (animations, the GPS, a plugin's view) doesn't run here: stub it with vi.mock.
import { renderSettled } from '@ember/renderer';

import { FakeAdapter, FakeFrame, type FakeView } from './fake-adapter.ts';
import { Navigator } from './navigator.ts';
import { createOwner, type Modules, type NativeOwner, type ServiceEntry } from './owner.ts';
import { createDocument } from './render.ts';

export { FAKE_TAGS, FAKE_UNLOADED_TAGS, FakeFrame, FakeView } from './fake-adapter.ts';

export interface StartAppOptions {
  args?: Record<string, unknown>;
  services?: Record<string, ServiceEntry>;
  modules?: Modules;
  platform?: 'ios' | 'android';
}

/** A view, or a selector for one on the current screen: `#id`, `.class` or a tag. */
export type Target = FakeView | string;

export interface TestApp {
  owner: NativeOwner;
  nav: Navigator;
  frame: FakeFrame;
  /** The page on screen. */
  readonly page: FakeView;
  /** The first view on the current screen that matches; throws, printing the screen, when none does. */
  find(selector: string): FakeView;
  findAll(selector: string): FakeView[];
  /** Fires `tap` and waits for Ember to re-render. */
  tap(target: Target): Promise<void>;
  /** Taps the row at `index` of a NativeList, as a finger on that cell does. */
  tapRow(target: Target, index: number): Promise<void>;
  /** Types into a TextField or TextView: sets `text`, fires `textChange`, and waits. */
  type(target: Target, text: string): Promise<void>;
  /** Fires any event with its data, as NativeScript would, and waits. */
  fire(target: Target, event: string, data?: Record<string, unknown>): Promise<void>;
  /** The back button on Android, a swipe on iOS. */
  back(): Promise<void>;
  service<T>(name: string): T;
  /** Waits for Ember to re-render, then lays out the screen's lists, as the phone's next frame would. */
  settled(): Promise<void>;
}

const matches = (selector: string) => (view: FakeView) => {
  if (selector.startsWith('#')) return view.props.get('id') === selector.slice(1);
  if (selector.startsWith('.')) return (view.props.get('class') ?? '').split(/\s+/).includes(selector.slice(1));
  return view.tag === selector;
};

/** Starts the app on its first screen, as createNativeApp does on a phone, and waits for it to render. */
export async function startApp(main: object, options: StartAppOptions = {}): Promise<TestApp> {
  const document = createDocument(new FakeAdapter(options.platform ?? 'ios'));
  const owner = createOwner({ services: options.services, modules: options.modules });
  const frame = new FakeFrame();
  const nav = new Navigator(document, frame, owner);
  owner.register('service:navigator', nav, { instantiate: false });
  nav.navigate(main, { args: options.args, name: 'main', animated: false });
  const app = testApp(owner, nav, frame);
  await app.settled();
  return app;
}

/** The helpers of a TestApp, for an app already started on a fake Frame. */
export function testApp(owner: NativeOwner, nav: Navigator, frame: FakeFrame): TestApp {
  const view = (target: Target): FakeView => (typeof target === 'string' ? app.find(target) : target);
  // The lists show the rows that fit (ten), as ListView does once laid out: their cells are then on the screen.
  const settled = async (): Promise<void> => {
    await renderSettled();
    for (const list of frame.top.findAll((each) => each.list !== undefined)) list.list!.layout();
    await renderSettled();
  };

  const app: TestApp = {
    owner,
    nav,
    frame,
    get page() {
      return frame.top;
    },
    find(selector) {
      const found = frame.top.find(matches(selector));
      if (!found) throw new Error(`Nothing matches ${selector} on\n${frame.top.toXML()}`);
      return found;
    },
    findAll: (selector) => frame.top.findAll(matches(selector)),
    async fire(target, event, data = {}) {
      view(target).notify(event, data);
      await settled();
    },
    tap: (target) => app.fire(target, 'tap'),
    async tapRow(target, index) {
      const list = view(target).list;
      if (!list) throw new Error(`${String(target)} is not a NativeList`);
      list.tap(index);
      await settled();
    },
    async type(target, text) {
      view(target).type(text);
      await settled();
    },
    async back() {
      frame.back();
      await settled();
    },
    service: <T>(name: string) => owner.lookup(`service:${name}`) as T,
    settled,
  };
  return app;
}
