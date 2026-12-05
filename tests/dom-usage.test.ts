// Records which members of the shim Ember and Glimmer use while rendering, updating and destroying the
// spike's screens, so the README can list the DOM API a native backend has to provide. Plain fields
// (parentNode, nextSibling, firstChild, nodeType…) aren't on the prototypes, so this only sees methods
// and accessors; the README adds the fields from Glimmer's source.
import { renderSettled } from '@ember/renderer';
import { afterAll, describe, expect, it } from 'vitest';

import Home from '../components/Home.gts';
import { NativeComment, NativeDocument, NativeElement, NativeText } from '../src/dom.ts';
import type { FakeView } from '../src/fake-adapter.ts';
import { type FrameHost, Navigator } from '../src/navigator.ts';
import { fire, setup, type } from './helpers.ts';

const used = new Set<string>();
const restore: Array<() => void> = [];

for (const klass of [NativeDocument, NativeElement, NativeText, NativeComment]) {
  for (let proto = klass.prototype; proto && proto !== Object.prototype; proto = Object.getPrototypeOf(proto)) {
    for (const [name, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(proto))) {
      if (name === 'constructor' || !descriptor.configurable) continue;
      const label = `${klass.name}.${name}`;
      const patched: PropertyDescriptor = { ...descriptor };
      if (typeof descriptor.value === 'function') {
        const original = descriptor.value;
        patched.value = function (this: unknown, ...args: unknown[]) {
          if (this instanceof klass) used.add(label);
          return original.apply(this, args);
        };
      }
      if (descriptor.get) {
        const get = descriptor.get;
        patched.get = function (this: unknown) {
          if (this instanceof klass) used.add(`${label} (get)`);
          return get.call(this);
        };
      }
      if (descriptor.set) {
        const set = descriptor.set;
        patched.set = function (this: unknown, value: unknown) {
          if (this instanceof klass) used.add(`${label} (set)`);
          set.call(this, value);
        };
      }
      Object.defineProperty(proto, name, patched);
      restore.push(() => Object.defineProperty(proto, name, descriptor));
    }
  }
}

afterAll(() => restore.forEach((undo) => undo()));

describe('DOM usage', () => {
  it('lists what Glimmer called', async () => {
    const { document } = setup();
    const stack: FakeView[] = [];
    const host: FrameHost<FakeView> = { show: (page) => stack.push(page), back: () => stack.pop() };
    const nav = new Navigator(document, host);
    nav.push(Home, {}, 'home');
    await renderSettled();
    const home = stack[0]!;
    await fire(home.byId('plus'));
    await type(home.byId('draft'), 'A');
    await fire(home.byId('add'));
    await type(home.byId('draft'), 'B');
    await fire(home.byId('add'));
    await fire(home.byId('up-2'));
    await fire(home.byId('remove-1'));
    await fire(home.byId('open-details'));
    await fire(stack[1]!.byId('back'));
    await renderSettled();

    const list = [...used].sort();
    console.log(`DOM members used:\n${list.join('\n')}`);
    expect(list).toContain('NativeDocument.createElement');
  });
});
