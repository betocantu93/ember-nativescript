import { renderSettled } from '@ember/renderer';
import { describe, expect, it } from 'vitest';

import Counter from '../components/Counter.gts';
import type { FakeView } from '../src/fake-adapter.ts';
import { renderNative } from '../src/render.ts';
import { fire, setup } from './helpers.ts';

describe('Counter', () => {
  it('renders native views and updates them on tap', async () => {
    const { document } = setup();
    const root = renderNative<FakeView>(Counter, { document, root: 'stackLayout' });
    await renderSettled();

    expect(root.view.toXML()).toBe(
      [
        '<stackLayout>',
        '  <stackLayout id="counter" class="card">',
        '    <label id="count" class="h2" text="Count: 0" />',
        '    <button id="plus" class="btn" text="+1" />',
        '  </stackLayout>',
        '</stackLayout>',
      ].join('\n'),
    );

    await fire(root.view.byId('plus'));
    await fire(root.view.byId('plus'));
    expect(root.view.byId('count').text).toBe('Count: 2');
    expect(root.view.byId('reset').text).toBe('Reset');

    await fire(root.view.byId('reset'));
    expect(root.view.byId('count').text).toBe('Count: 0');
    expect(root.view.find((view) => view.props.get('id') === 'reset')).toBeUndefined();
    expect(document.droppedText).toEqual([]);

    root.destroy();
    await renderSettled();
    expect(root.view.children).toEqual([]);
    expect(root.view.listenerCount).toBe(0);
  });
});
