import { renderSettled } from '@ember/renderer';
import { describe, expect, it } from 'vitest';

import Home from '../components/Home.gts';
import type { FakeView } from '../src/fake-adapter.ts';
import { type FrameHost, Navigator } from '../src/navigator.ts';
import { fire, setup } from './helpers.ts';

class FakeFrame implements FrameHost<FakeView> {
  readonly stack: FakeView[] = [];
  readonly animated: boolean[] = [];
  show(page: FakeView, { animated }: { animated: boolean }) {
    this.stack.push(page);
    this.animated.push(animated);
  }
  back() {
    this.stack.pop();
  }
  get top(): FakeView {
    return this.stack.at(-1)!;
  }
}

describe('Navigator', () => {
  it('pushes a screen into a new page and destroys it on back', async () => {
    const { adapter, document } = setup();
    const frame = new FakeFrame();
    const nav = new Navigator(document, frame);

    nav.push(Home, {}, 'home');
    await renderSettled();
    expect(frame.top.tag).toBe('page');
    expect(frame.top.content!.tag).toBe('scrollView');
    expect(frame.top.byId('title').text).toBe('Ember Native');

    // State on the first screen survives a round trip to the second.
    await fire(frame.top.byId('plus'));
    await fire(frame.top.byId('open-details'));
    expect(frame.stack).toHaveLength(2);
    expect(frame.animated).toEqual([false, true]);
    expect(nav.current).toBe('details');
    const details = frame.top;
    expect(details.byId('details-title').text).toBe('Details');
    expect(details.byId('depth').text).toBe('Screen 2');
    const detailsViews = adapter.created.filter((view) => isInside(view, details));
    expect(detailsViews.length).toBeGreaterThan(3);

    await fire(details.byId('back'));
    await renderSettled();
    expect(frame.stack).toHaveLength(1);
    expect(frame.top.byId('count').text).toBe('Count: 1');
    // The popped page let go of its views and listeners.
    expect(details.children).toEqual([]);
    expect(details.listenerCount).toBe(0);
    expect(detailsViews.filter((view) => view !== details).some((view) => isInside(view, details))).toBe(false);
  });
});

function isInside(view: FakeView, root: FakeView): boolean {
  for (let current: FakeView | null = view; current; current = current.parent) if (current === root) return true;
  return false;
}
