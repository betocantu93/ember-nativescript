// A long list on NativeScript's ListView, which keeps only the rows on screen and recycles them as you scroll.
// `@row` is the component for one row; it gets `@item` and `@index`.
//
//   <NativeList @items={{this.todos}} @row={{TodoRow}} />
//
// The row is rendered once per cell and updated in place when the cell is recycled, so it shouldn't keep state of its
// own about its item: anything per item belongs on the item. For a short list, {{#each}} inside a scrollView is simpler.
import Component from '@glimmer/component';
import { registerDestructor } from '@ember/destroyable';
import { getOwner } from '@ember/owner';

import type { ListView } from '@nativescript/core';

import type { NativeElement } from '../src/dom.ts';
import type { NativeElementFor } from '../types/glint.d.ts';
import { bindListRows, type ListRows } from '../src/list.ts';
import { modifier } from '../src/modifier.ts';

interface Signature {
  Args: { items: readonly unknown[]; row: object };
  Element: NativeElementFor<'listView', ListView>;
}

export default class NativeList extends Component<Signature> {
  rows?: ListRows;

  constructor(owner: object, args: Signature['Args']) {
    super(owner as never, args);
    registerDestructor(this, () => this.rows?.destroy());
  }

  // Runs when the list view is inserted and again when @items changes: copying the items reads all of them, so
  // replacing one of a tracked array's items counts as a change too.
  showItems = modifier<[readonly unknown[], object]>((element, [items, row]) => {
    const all = Array.from(items);
    this.rows ??= bindListRows(element as unknown as NativeElement, row, getOwner(this) ?? {});
    this.rows.update(all);
  });

  <template><listView ...attributes {{this.showItems @items @row}} /></template>
}
