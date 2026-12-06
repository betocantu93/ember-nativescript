// Lists that recycle their cells (NativeScript's ListView), rendered with Ember.
//
// A ListView keeps only the cells on screen, and hands a cell that scrolled away back to show another row. Glimmer's
// {{#each}} can't drive that: it owns every row it renders. So each cell is a render root of its own: the row
// component is rendered once into a cell's container, with `@item` and `@index` read from tracked state, and when the
// list recycles that container only that state changes. Glimmer then updates the cell in place, inside a run loop so
// it's done before the list measures the cell.

import { renderComponent } from '@ember/renderer';
import { run } from '@ember/runloop';
import { tracked } from '@glimmer/tracking';

import type { NativeElement } from './dom.ts';

class Row {
  @tracked item: unknown;
  @tracked index = 0;
}

type RenderResult = ReturnType<typeof renderComponent>;

interface Cell {
  row: Row;
  result: RenderResult;
}

export interface ListRows {
  /** The items to show. The list re-asks for the cells it shows. */
  update(items: readonly unknown[]): void;
  /** Destroys every cell's render and stops listening to the list. */
  destroy(): void;
  /** How many cells were rendered, which stays at about a screenful however long the list is. */
  readonly cellCount: number;
}

export function bindListRows(element: NativeElement, row: object, owner: object): ListRows {
  const document = element.ownerDocument;
  const cells = new Map<unknown, Cell>();
  let items: readonly unknown[] = [];

  const showRow = (container: unknown, index: number): void => {
    run(() => {
      const cell = cells.get(container);

      if (cell) {
        cell.row.item = items[index];
        cell.row.index = index;
        return;
      }

      const state = new Row();
      state.item = items[index];
      state.index = index;
      const result = renderComponent(row, {
        into: document.adopt(container) as unknown as Element,
        owner,
        // Getters, so the row reads the state each time and updates when it changes.
        args: {
          get item() {
            return state.item;
          },
          get index() {
            return state.index;
          },
        },
        env: { document: document as unknown as Document, isInteractive: true, hasDOM: true } as never,
      });
      cells.set(container, { row: state, result });
    });
  };

  const binding = element.view ? document.adapter.bindList?.(element.view, showRow) : null;

  if (!binding) {
    throw new Error(`[ember-native] <${element.localName}> isn't a list view, so it can't show rows.`);
  }

  return {
    update(next) {
      items = next;
      binding.setCount(next.length);
    },
    destroy() {
      binding.release();
      for (const cell of cells.values()) cell.result.destroy();
      cells.clear();
    },
    get cellCount() {
      return cells.size;
    },
  };
}
