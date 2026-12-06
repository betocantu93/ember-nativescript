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
  kind: string;
  row: Row;
  result: RenderResult;
}

export interface ListRows {
  /** The items to show. The list re-asks for the cells it shows. */
  update(items: readonly unknown[]): void;
  /** The item at an index, for events that report one (itemTap). */
  itemAt(index: number): unknown;
  /** Destroys every cell's render and stops listening to the list. */
  destroy(): void;
  /** How many cells were rendered, which stays at about a screenful however long the list is. */
  readonly cellCount: number;
}

export interface ListRowOptions {
  owner: object;
  /** The component for every row. */
  row?: object;
  /** Components by kind of row, with `kindOf` to pick one per item: a header and its contacts. */
  rows?: Record<string, object>;
  kindOf?: (item: unknown, index: number) => string;
}

const ONE_KIND = 'row';

export function bindListRows(element: NativeElement, options: ListRowOptions): ListRows {
  const document = element.ownerDocument;
  const cells = new Map<unknown, Cell>();
  const { owner, kindOf } = options;
  const components: Record<string, object> = options.rows ?? (options.row ? { [ONE_KIND]: options.row } : {});
  const kinds = Object.keys(components);
  let items: readonly unknown[] = [];

  if (kinds.length === 0) throw new Error('[ember-nativescript] A list needs @row, or @rows and @rowKind.');
  if (options.rows && !kindOf)
    throw new Error('[ember-nativescript] A list with @rows needs @rowKind to pick one per item.');

  const kindAt = (index: number): string => (kindOf ? kindOf(items[index], index) : ONE_KIND);

  const render = (container: unknown, index: number, kind: string): void => {
    const component = components[kind];
    if (!component) throw new Error(`[ember-nativescript] @rowKind returned '${kind}', which isn't one of @rows.`);
    const state = new Row();
    state.item = items[index];
    state.index = index;
    const result = renderComponent(component, {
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
    cells.set(container, { kind, row: state, result });
  };

  const showRow = (container: unknown, index: number): void => {
    run(() => {
      const kind = kindAt(index);
      const cell = cells.get(container);

      if (cell?.kind === kind) {
        cell.row.item = items[index];
        cell.row.index = index;
        return;
      }

      // The list keeps cells by kind, so this only happens if a platform hands over a cell of another kind.
      if (cell) cell.result.destroy();
      render(container, index, kind);
    });
  };

  const binding = element.view
    ? document.adapter.bindList?.(element.view, showRow, kindOf ? { kinds, kindOf: kindAt } : {})
    : null;

  if (!binding) {
    throw new Error(`[ember-nativescript] <${element.localName}> isn't a list view, so it can't show rows.`);
  }

  return {
    update(next) {
      items = next;
      binding.setCount(next.length);
    },
    itemAt(index) {
      return items[index];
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
