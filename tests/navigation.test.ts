import { renderSettled } from '@ember/renderer';
import { describe, expect, it } from 'vitest';

import Home from '../components/Home.gts';
import type { FakeView } from '../src/fake-adapter.ts';
import { Navigator } from '../src/navigator.ts';
import { createOwner } from '../src/owner.ts';
import { Where } from './fixtures.gts';
import { FakeFrame, fire, setup, type } from './helpers.ts';

function start() {
  const { adapter, document } = setup();
  const frame = new FakeFrame();
  const nav = new Navigator(document, frame);
  return { adapter, frame, nav };
}

describe('Navigator', () => {
  it('navigates to a screen in a new page and destroys it on back', async () => {
    const { adapter, frame, nav } = start();

    nav.navigate(Home, { name: 'home' });
    await renderSettled();
    expect(frame.top.tag).toBe('page');
    expect(frame.top.content!.tag).toBe('scrollView');
    expect(frame.top.byId('title').text).toBe('Ember Native');

    // State on the first screen survives a round trip to the second.
    await fire(frame.top.byId('plus'));
    await fire(frame.top.byId('open-details'));
    expect(frame.stack).toHaveLength(2);
    expect(frame.shown.map((shown) => shown.animated)).toEqual([false, true]);
    expect(nav.current).toBe('details');
    expect(nav.canGoBack).toBe(true);
    const details = frame.top;
    // The action bar went into page.actionBar, not among the page's children.
    const actionBar = details.slot('actionBar') as FakeView;
    expect(actionBar.props.get('title')).toBe('Details');
    expect(details.content!.tag).toBe('stackLayout');
    expect(details.byId('depth').text).toBe('Screen 2');
    const detailsViews = adapter.created.filter((view) => isInside(view, details));
    expect(detailsViews.length).toBeGreaterThan(3);

    // The navigation button in the action bar goes back.
    await fire(actionBar.slot('navigationButton') as FakeView);
    expect(frame.stack).toHaveLength(1);
    expect(nav.depth).toBe(1);
    expect(nav.current).toBe('home');
    expect(frame.top.byId('count').text).toBe('Count: 1');
    // The popped page let go of its views and listeners.
    expect(details.content).toBeUndefined();
    // Its own ActionBar is out; a page keeps a blank one, as NativeScript's does.
    expect(details.slot('actionBar')).not.toBe(actionBar);
    expect((details.slot('actionBar') as FakeView).slots.size).toBe(0);
    expect(details.listenerCount).toBe(0);
    expect(detailsViews.filter((view) => view !== details).some((view) => isInside(view, details))).toBe(false);
  });

  it("follows a back that didn't come from here: Android's button, iOS's swipe", async () => {
    const { frame, nav } = start();
    nav.navigate(Home, { name: 'home' });
    await fire(frame.top.byId('open-details'));
    const details = frame.top;

    frame.back();
    await renderSettled();
    expect(nav.depth).toBe(1);
    expect(nav.current).toBe('home');
    expect(details.listenerCount).toBe(0);

    // Nothing to go back to: the navigator doesn't ask the frame.
    nav.back();
    expect(frame.stack).toHaveLength(1);
  });

  it('drops the history with clearHistory, and a screen with backstackVisible: false', async () => {
    const { frame, nav } = start();
    nav.navigate(Home, { name: 'splash', backstackVisible: false });
    const splash = frame.top;
    nav.navigate(Home, { name: 'login' });
    await renderSettled();
    // The splash left the back stack and its render is gone.
    expect(frame.stack).toHaveLength(1);
    expect(nav.depth).toBe(1);
    expect(splash.listenerCount).toBe(0);
    expect(splash.content).toBeUndefined();

    nav.navigate(Home, { name: 'step' });
    const login = frame.stack[0]!;
    const step = frame.top;
    nav.navigate(Home, { name: 'inbox', clearHistory: true, animated: false });
    await renderSettled();
    expect(frame.stack).toHaveLength(1);
    expect(nav.depth).toBe(1);
    expect(nav.current).toBe('inbox');
    expect(nav.canGoBack).toBe(false);
    expect(frame.shown.at(-1)).toMatchObject({ clearHistory: true, animated: false });
    for (const page of [login, step]) expect(page.listenerCount).toBe(0);
  });

  it('opens a modal and resolves with what it closed with', async () => {
    const { frame, nav } = start();
    nav.navigate(Home, { name: 'home' });
    await renderSettled();
    const home = frame.top;

    await fire(home.byId('rename-button'));
    expect(nav.modals).toBe(1);
    expect(frame.modals).toHaveLength(1);
    const modal = frame.modals[0]!.view;
    expect(modal.tag).toBe('contentView');
    expect(modal.byId('name').text).toBe('Ember Native');

    await type(modal.byId('name'), 'Rodada');
    await fire(modal.byId('save'));
    await renderSettled();
    expect(frame.modals).toHaveLength(0);
    expect(nav.modals).toBe(0);
    expect(home.byId('title').text).toBe('Rodada');
    // The modal's render is gone.
    expect(modal.listenerCount).toBe(0);
    expect(modal.content).toBeUndefined();
  });

  it('resolves undefined on Cancel and when the user dismisses the modal', async () => {
    const { frame, nav } = start();
    nav.navigate(Home, { name: 'home' });
    await renderSettled();
    const home = frame.top;

    await fire(home.byId('rename-button'));
    await fire(frame.modals[0]!.view.byId('cancel'));
    await renderSettled();
    expect(frame.modals).toHaveLength(0);
    expect(home.byId('title').text).toBe('Ember Native');

    await fire(home.byId('rename-button'));
    await type(frame.modals[0]!.view.byId('name'), 'Never saved');
    frame.dismissModal();
    await renderSettled();
    expect(nav.modals).toBe(0);
    expect(home.byId('title').text).toBe('Ember Native');

    // A second close from the modal after it's gone does nothing.
    const result = nav.showModal(Home);
    nav.closeModal('first');
    nav.closeModal('second');
    expect(await result).toBe('first');
  });

  it('is the navigator service when the owner registers it', async () => {
    const { document } = setup();
    const frame = new FakeFrame();
    const owner = createOwner({});
    const nav = new Navigator(document, frame, owner);
    owner.register('service:navigator', nav, { instantiate: false });

    nav.navigate(Where, { name: 'where-1' });
    await renderSettled();
    expect(frame.top.byId('where').text).toBe('where-1 of 1');
    await fire(frame.top.byId('next'));
    expect(frame.top.byId('where').text).toBe('where-2 of 2');
    // The first screen's label follows the tracked depth too.
    expect(frame.stack[0]!.byId('where').text).toBe('where-2 of 2');
    owner.destroy();
  });
});

describe('NativeFrame', () => {
  it('keeps a stack of screens per tab, apart from the app frame', async () => {
    const { frame, nav } = start();
    nav.navigate(Home, { name: 'home' });
    await renderSettled();
    await fire(frame.top.byId('open-tabs'));
    expect(nav.current).toBe('tabs');

    const tabs = frame.top.byId('tabs');
    const [homeTab, feedTab] = tabs.slot('items') as FakeView[];
    const homeFrame = (homeTab!.slot('view') as FakeView).frame!;
    const feedFrame = (feedTab!.slot('view') as FakeView).frame!;
    expect(homeFrame.top.byId('title').text).toBe('Ember Native');
    expect(feedFrame.top.byId('feed')).toBeDefined();
    expect(homeFrame.shown[0]!.animated).toBe(false);

    // Details opens in the first tab's frame; the app frame and the other tab stay put.
    await fire(homeFrame.top.byId('open-details'));
    expect(homeFrame.stack).toHaveLength(2);
    expect(homeFrame.top.byId('depth').text).toBe('Screen 2');
    expect(frame.stack).toHaveLength(2);
    expect(feedFrame.stack).toHaveLength(1);

    // The tab's back button goes back in the tab.
    await fire(homeFrame.top.byId('back'));
    expect(homeFrame.stack).toHaveLength(1);
    expect(nav.current).toBe('tabs');

    // Leaving the tabs screen destroys the screens in its frames.
    const pages = [homeFrame.top, feedFrame.top];
    nav.back();
    await renderSettled();
    expect(nav.current).toBe('home');
    for (const page of pages) {
      expect(page.content).toBeUndefined();
      expect(page.listenerCount).toBe(0);
    }
  });
});

function isInside(view: FakeView, root: FakeView): boolean {
  for (let current: FakeView | null = view; current; current = current.parent) if (current === root) return true;
  return false;
}
