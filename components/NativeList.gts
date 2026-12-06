// A long list on NativeScript's ListView, which keeps only the rows on screen and recycles them as you scroll.
// `@row` is the component for one row; it gets `@item` and `@index`.
//
//   <NativeList @items={{this.todos}} @row={{TodoRow}} @onItemTap={{this.open}} @onLoadMore={{this.more}} />
//
// Rows of several kinds (a header, then its contacts) take one component per kind and a function that picks it:
//
//   <NativeList @items={{this.entries}} @rows={{hash header=Header contact=ContactRow}} @rowKind={{this.kindOf}} />
//
// The list keeps cells by kind and reuses a cell only for a row of the same kind, as ListView's itemTemplates do.
// A row is rendered once per cell and updated in place when the cell is recycled, so it shouldn't keep state of its
// own about its item: anything per item belongs on the item. For a short list, {{#each}} inside a scrollView is simpler.
import Component from '@glimmer/component';
import { registerDestructor } from '@ember/destroyable';
import { on } from '@ember/modifier';
import { getOwner } from '@ember/owner';
import type { ItemEventData, ListView } from '@nativescript/core';

import type { NativeElement } from '../src/dom.ts';
import { bindListRows, type ListRows } from '../src/list.ts';
import { modifier } from '../src/modifier.ts';
import type { NativeElementFor } from '../types/glint.d.ts';

interface Signature<Item> {
  Args: {
    items: readonly Item[];
    row?: object;
    rows?: Record<string, object>;
    rowKind?: (item: Item, index: number) => string;
    /** A tap on a row, outside any button in it. */
    onItemTap?: (item: Item, index: number) => void;
    /** The last row was shown: time to fetch more. */
    onLoadMore?: () => void;
  };
  Element: NativeElementFor<'listView', ListView>;
}

export default class NativeList<Item = unknown> extends Component<Signature<Item>> {
  rows?: ListRows;

  constructor(owner: object, args: Signature<Item>['Args']) {
    super(owner as never, args);
    registerDestructor(this, () => this.rows?.destroy());
  }

  // Runs when the list view is inserted and again when @items changes: copying the items reads all of them, so
  // replacing one of a tracked array's items counts as a change too.
  showItems = modifier<[readonly Item[]]>((element, [items]) => {
    const all = Array.from(items);
    this.rows ??= bindListRows(element as unknown as NativeElement, {
      owner: getOwner(this) ?? {},
      row: this.args.row,
      rows: this.args.rows,
      kindOf: this.args.rowKind as ((item: unknown, index: number) => string) | undefined,
    });
    this.rows.update(all);
  });

  itemTap = (event: ItemEventData): void => {
    this.args.onItemTap?.(this.rows?.itemAt(event.index) as Item, event.index);
  };

  loadMore = (): void => {
    this.args.onLoadMore?.();
  };

  <template>
    <listView
      ...attributes
      {{this.showItems @items}}
      {{on 'itemTap' this.itemTap}}
      {{on 'loadMoreItems' this.loadMore}}
    />
  </template>
}
