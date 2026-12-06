import { renderSettled } from '@ember/renderer';

import { createDocument } from '../src/render.ts';
import { FakeAdapter, type FakeView } from '../src/fake-adapter.ts';

export { FakeFrame } from '../src/fake-adapter.ts';

export function setup() {
  const adapter = new FakeAdapter();
  const document = createDocument(adapter);
  return { adapter, document };
}

/** Fires a native event on a view and waits for Ember to re-render. */
export async function fire(view: FakeView, event = 'tap', extra: Record<string, unknown> = {}): Promise<void> {
  view.notify(event, extra);
  await renderSettled();
}

export async function type(view: FakeView, value: string): Promise<void> {
  view.type(value);
  await renderSettled();
}
