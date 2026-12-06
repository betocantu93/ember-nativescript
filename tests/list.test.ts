import { renderSettled } from '@ember/renderer';
import { describe, expect, it } from 'vitest';

import Contacts from '../components/Contacts.gts';
import type { FakeView } from '../src/fake-adapter.ts';
import { bindListRows } from '../src/list.ts';
import { renderNative } from '../src/render.ts';
import { fire, setup } from './helpers.ts';

const nav = { back() {} };

/** What each row on screen shows: index | name | star. */
function rows(listView: FakeView): string[] {
  return listView.children.map((cell) => {
    const text = (name: string) => cell.find((view) => view.props.get('class') === name)!.text;
    return `${text('index')}|${text('name')}|${text('star')}`;
  });
}

function renderContacts() {
  const { adapter, document } = setup();
  const root = renderNative<FakeView>(Contacts, { document, root: 'page', args: { nav } });
  return { adapter, document, root };
}

describe('NativeList', () => {
  it('renders a screenful of a thousand rows and recycles the cells as the list scrolls', async () => {
    const { adapter, root } = renderContacts();
    await renderSettled();

    const listView = root.view.byId('contact-list');
    const list = listView.list!;
    expect(list.count).toBe(1000);
    expect(listView.props.get('row')).toBe('2');
    // Like a ListView, nothing is shown until the platform lays the list out.
    expect(listView.children).toEqual([]);

    list.layout();
    expect(rows(listView).slice(0, 3)).toEqual(['0|Contact 1|☆', '1|Contact 2|☆', '2|Contact 3|☆']);
    expect(listView.children).toHaveLength(10);

    const rendered = () => adapter.created.filter((view) => view.props.get('class') === 'contact').length;
    expect(rendered()).toBe(10);

    // Scrolling far reuses the same ten cells, and each shows its new row as soon as the list asks for it: the list
    // measures the cell right after, so no await here.
    list.scrollTo(500);
    expect(rows(listView)[0]).toBe('500|Contact 501|☆');
    expect(rows(listView)[9]).toBe('509|Contact 510|☆');

    for (let first = 0; first <= 990; first += 7) list.scrollTo(first);
    list.scrollTo(990);
    expect(rows(listView).at(-1)).toBe('999|Contact 1000|☆');
    expect(list.containers).toHaveLength(10);
    expect(rendered()).toBe(10);

    root.destroy();
  });

  it('keeps per-item state on the item, not on the recycled cell', async () => {
    const { root } = renderContacts();
    await renderSettled();
    const listView = root.view.byId('contact-list');
    const list = listView.list!;

    list.scrollTo(500);
    const cell = listView.children[0]!;
    await fire(cell.find((view) => view.props.get('class') === 'star')!);
    expect(rows(listView)[0]).toBe('500|Contact 501|★');

    // The cell that showed Contact 501 now shows another contact, unstarred.
    list.scrollTo(0);
    expect(rows(listView).every((row) => row.endsWith('☆'))).toBe(true);
    expect(rows(listView)).not.toContain('500|Contact 501|★');

    // Contact 501 still has its star wherever it shows up next.
    list.scrollTo(495);
    expect(rows(listView)[5]).toBe('500|Contact 501|★');

    // A tap in a recycled cell reaches the contact the cell shows now.
    await fire(listView.children[6]!.find((view) => view.props.get('class') === 'star')!);
    expect(rows(listView)[6]).toBe('501|Contact 502|★');

    root.destroy();
  });

  it('shows new items when @items changes', async () => {
    const { root } = renderContacts();
    await renderSettled();
    const listView = root.view.byId('contact-list');
    const list = listView.list!;
    list.scrollTo(495);
    const loads = list.loads;

    await fire(root.view.byId('reverse'));
    // The list asks for the rows on screen again on its next layout, as ListView.refresh() does.
    list.layout();
    expect(list.loads - loads).toBe(10);
    expect(rows(listView)[0]).toBe('495|Contact 505|☆');
    expect(list.containers).toHaveLength(10);

    root.destroy();
  });

  it('destroys every cell with the screen', async () => {
    const { root } = renderContacts();
    await renderSettled();
    const listView = root.view.byId('contact-list');
    const list = listView.list!;
    list.scrollTo(0);
    list.scrollTo(300);
    const containers = list.containers;
    expect(containers).toHaveLength(10);
    expect(containers.every((container) => container.children.length === 1)).toBe(true);

    root.destroy();
    await renderSettled();

    expect(list.released).toBe(true);
    expect(containers.every((container) => container.children.length === 0)).toBe(true);
    expect(containers.reduce((sum, container) => sum + container.listenerCount, 0)).toBe(0);
    expect(root.view.listenerCount).toBe(0);
  });

  it("throws for an element that isn't a list view", () => {
    const { document } = setup();
    expect(() => bindListRows(document.createElement('stackLayout'), {}, {})).toThrow(
      "<stackLayout> isn't a list view",
    );
  });
});
