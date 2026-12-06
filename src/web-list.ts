// A ListView in a browser that keeps only the rows on screen, as UITableView and RecyclerView do. The list holds an
// element as tall as all its rows; each row on screen (plus a margin above and below) is a cell placed at its row's
// offset. A cell that scrolls out goes to a pool for its kind of row, and the next row of that kind to scroll in
// takes it: `cell(container, index)` re-renders it with the new row, which Glimmer does in place.
//
// Rows can be of any height. A row not yet shown counts as the average height of the rows of its kind shown so far,
// and as it's shown it's measured, and remeasured whenever its size changes (an image loading, text wrapping). When a
// row above the screen turns out taller or shorter than estimated, the list scrolls by the difference, so what's on
// screen stays put.
//
// Like NativeScript's, the list scrolls itself: it needs a height from its parent (a `*` row in a GridLayout, the
// rest of a page), not one that grows with its rows.

import type { ListBinding, ListOptions } from './adapter.ts';

type View = HTMLElement;

interface Cell {
  container: View;
  kind: string;
  index: number;
}

/** How far past the screen, above and below, rows are kept ready, in pixels. */
const MARGIN = 600;
/** The height of a row until one of its kind is measured. */
const FIRST_ESTIMATE = 44;
/** How close to the end a scroll asks for more rows, in pixels. */
const LOAD_MORE_WITHIN = 400;

export interface WebListHooks {
  /** A new, empty container for a cell. */
  createCell(): View;
  /** Raises a NativeScript event on the list (itemTap, loadMoreItems). */
  emit(name: string, data?: Record<string, unknown>): void;
}

export class WebList implements ListBinding {
  readonly #view: View;
  readonly #content: View;
  readonly #show: (container: View, index: number) => void;
  readonly #kindOf: (index: number) => string;
  readonly #hooks: WebListHooks;

  #count = 0;
  /** Each row's measured height; a hole for a row not measured yet. */
  #measured: number[] = [];
  /** Each row's top, and the end of the last row at `#offsets[count]`. Rebuilt when `#dirty`. */
  #offsets: number[] = [0];
  #dirty = true;
  /** Running mean of measured heights per kind, for rows not shown yet. */
  readonly #means = new Map<string, { total: number; rows: number }>();

  readonly #active = new Map<number, Cell>();
  readonly #free = new Map<string, Cell[]>();
  readonly #cells = new WeakMap<Element, Cell>();

  /** Pixels to scroll by on the next layout, from rows above the screen that changed height. */
  #anchor = 0;
  #frame = 0;
  #askedAt = -1;
  #released = false;
  readonly #resizes: ResizeObserver | undefined;

  constructor(view: View, show: (container: View, index: number) => void, options: ListOptions, hooks: WebListHooks) {
    this.#view = view;
    this.#show = show;
    this.#hooks = hooks;
    const kindOf = options.kindOf;
    this.#kindOf = kindOf ? (index) => kindOf(index) : () => 'row';

    this.#content = document.createElement('div');
    this.#content.className = 'ns-listView-content';
    view.append(this.#content);

    view.addEventListener('scroll', this.#schedule, { passive: true });
    // A cell's height changes (an image loads) and the list's size changes (a rotation, a resize): lay out again.
    this.#resizes =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver((entries) => {
            for (const entry of entries) {
              if (entry.target === view) {
                this.#schedule();
                continue;
              }
              const cell = this.#cells.get(entry.target);
              if (!cell || !this.#active.has(cell.index) || this.#active.get(cell.index) !== cell) continue;
              const height = entry.borderBoxSize?.[0]?.blockSize ?? (entry.target as View).offsetHeight;
              if (this.#record(cell, height)) this.#schedule();
            }
          });
    this.#resizes?.observe(view);
  }

  setCount(count: number): void {
    this.#count = count;
    this.#measured.length = Math.min(this.#measured.length, count);
    if (this.#askedAt >= count) this.#askedAt = -1;
    // The cells on screen show their (maybe new) rows; those past the end, or now of another kind, go.
    for (const [index, cell] of [...this.#active]) {
      if (index >= count || this.#kindOf(index) !== cell.kind) this.#release(cell);
      else this.#show(cell.container, index);
    }
    this.#dirty = true;
    this.#layout();
    // Asking for more waits for a frame: the list is in the document by then, and `{{on 'loadMoreItems'}}` set up.
    this.#schedule();
  }

  release(): void {
    this.#released = true;
    cancelAnimationFrame(this.#frame);
    this.#view.removeEventListener('scroll', this.#schedule);
    this.#resizes?.disconnect();
  }

  /** How many cells exist, on screen or waiting in a pool. */
  get cellCount(): number {
    let pooled = 0;
    for (const cells of this.#free.values()) pooled += cells.length;
    return this.#active.size + pooled;
  }

  #schedule = (): void => {
    if (this.#frame || this.#released) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      this.#layout();
      // Only from a frame: during setCount, Ember is rendering, and loading more there would change what it just read.
      this.#maybeLoadMore();
    });
  };

  #layout(): void {
    if (this.#released) return;
    // Measuring can show that rows are shorter than estimated, which leaves room for more: a few passes fill it.
    for (let pass = 0; pass < 4; pass++) if (!this.#place()) break;
  }

  /** Shows the rows in view and places them. True if what was measured calls for another pass. */
  #place(): boolean {
    const view = this.#view;
    this.#rebuild();
    if (this.#anchor !== 0) {
      // The new height first, so the browser doesn't cap the scroll at the old end.
      this.#content.style.height = `${this.#offsets[this.#count]}px`;
      view.scrollTop += this.#anchor;
      this.#anchor = 0;
    }

    const top = view.scrollTop;
    const height = this.#screen();
    const count = this.#count;
    const first = count === 0 ? 0 : this.#rowAt(Math.max(0, top - MARGIN));
    const last = count === 0 ? -1 : this.#rowAt(top + height + MARGIN);

    for (const [index, cell] of [...this.#active]) if (index < first || index > last) this.#release(cell);

    // Writes first (render the new rows), then reads (measure them), so the browser lays out once.
    const shown: Cell[] = [];
    for (let index = first; index <= last; index++) {
      if (this.#active.has(index)) continue;
      const cell = this.#take(this.#kindOf(index), index);
      this.#active.set(index, cell);
      this.#show(cell.container, index);
      shown.push(cell);
    }
    let changed = false;
    for (const cell of shown) changed = this.#record(cell, cell.container.getBoundingClientRect().height) || changed;
    this.#rebuild();

    this.#content.style.height = `${this.#offsets[count]}px`;
    for (const [index, cell] of this.#active) {
      cell.container.style.transform = `translateY(${this.#offsets[index]}px)`;
      cell.container.setAttribute('aria-posinset', String(index + 1));
      cell.container.setAttribute('aria-setsize', String(count));
    }

    // Another pass if the rows shown don't reach the bottom of the margin any more, or one above changed height.
    const end = this.#offsets[Math.min(last + 1, count)]!;
    return this.#anchor !== 0 || (changed && last < count - 1 && end < top + height + MARGIN);
  }

  #maybeLoadMore(): void {
    const view = this.#view;
    const count = this.#count;
    if (count === 0 || this.#askedAt === count || !view.isConnected || view.clientHeight === 0) return;
    if (!this.#active.has(count - 1)) return;
    const bottom = view.scrollTop + this.#screen();
    if (bottom < this.#offsets[count]! - LOAD_MORE_WITHIN) return;
    this.#askedAt = count;
    this.#hooks.emit('loadMoreItems');
  }

  // The height of the list on screen. Before it's in the document it has none, and in a parent that lets it grow with
  // its rows (a StackLayout) it's as tall as all of them: either way, at most the window's.
  #screen(): number {
    return Math.min(this.#view.clientHeight || innerHeight, innerHeight);
  }

  // A cell for a row: one of its kind from the pool, or a new one.
  #take(kind: string, index: number): Cell {
    const pooled = this.#free.get(kind)?.pop();
    if (pooled) {
      pooled.index = index;
      pooled.container.hidden = false;
      return pooled;
    }
    const container = this.#hooks.createCell();
    container.classList.add('ns-listView-cell');
    container.setAttribute('role', 'listitem');
    const cell: Cell = { container, kind, index };
    this.#cells.set(container, cell);
    container.addEventListener('click', (click) => {
      // A tap on a button or a field inside the row is theirs.
      if ((click.target as HTMLElement).closest('button, input, select, textarea, a') !== null) return;
      this.#hooks.emit('itemTap', { index: cell.index });
    });
    this.#content.append(container);
    this.#resizes?.observe(container);
    return cell;
  }

  #release(cell: Cell): void {
    this.#active.delete(cell.index);
    cell.container.hidden = true;
    cell.container.removeAttribute('aria-posinset');
    cell.container.removeAttribute('aria-setsize');
    const pool = this.#free.get(cell.kind) ?? [];
    pool.push(cell);
    this.#free.set(cell.kind, pool);
  }

  // A row's height as measured. True if it differs from what the layout used.
  #record(cell: Cell, height: number): boolean {
    if (height <= 0 || cell.index >= this.#count) return false;
    const before = this.#heightOf(cell.index);
    const known = this.#measured[cell.index] !== undefined;
    this.#measured[cell.index] = height;
    if (!known) {
      const mean = this.#means.get(cell.kind) ?? { total: 0, rows: 0 };
      mean.total += height;
      mean.rows += 1;
      this.#means.set(cell.kind, mean);
    }
    if (Math.abs(height - before) < 0.01) return false;
    // A row above the top of the screen changed: keep what's on screen where it is.
    // The offsets are the ones on screen, from the last layout, until the next one rebuilds them.
    const top = this.#offsets[cell.index];
    if (top !== undefined && top + before <= this.#view.scrollTop) this.#anchor += height - before;
    this.#dirty = true;
    return true;
  }

  #heightOf(index: number): number {
    const measured = this.#measured[index];
    if (measured !== undefined) return measured;
    const mean = this.#means.get(this.#kindOf(index));
    if (mean) return mean.total / mean.rows;
    // No row of this kind measured yet: the mean of all of them.
    let total = 0;
    let rows = 0;
    for (const each of this.#means.values()) {
      total += each.total;
      rows += each.rows;
    }
    return rows > 0 ? total / rows : FIRST_ESTIMATE;
  }

  #rebuild(): void {
    if (!this.#dirty) return;
    const offsets = new Array<number>(this.#count + 1);
    offsets[0] = 0;
    for (let index = 0; index < this.#count; index++) offsets[index + 1] = offsets[index]! + this.#heightOf(index);
    this.#offsets = offsets;
    this.#dirty = false;
  }

  // The row at a height from the top: the last whose top is at or above it.
  #rowAt(y: number): number {
    const offsets = this.#offsets;
    let low = 0;
    let high = this.#count - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (offsets[middle]! <= y) low = middle;
      else high = middle - 1;
    }
    return low;
  }
}
