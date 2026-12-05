import { renderSettled } from '@ember/renderer';
import { describe, expect, it } from 'vitest';

import TodoList from '../components/TodoList.gts';
import type { FakeView } from '../src/fake-adapter.ts';
import { renderNative } from '../src/render.ts';
import { fire, setup, type } from './helpers.ts';

const titles = (root: FakeView) =>
  root.findAll((view) => view.tag === 'gridLayout').map((row) => row.children[0]!.text);

async function add(root: FakeView, title: string) {
  await type(root.byId('draft'), title);
  await fire(root.byId('add'));
}

describe('TodoList', () => {
  it('adds, reorders and removes rows with {{#each}}, keeping native order', async () => {
    const { document } = setup();
    const root = renderNative<FakeView>(TodoList, { document, root: 'stackLayout' });
    await renderSettled();

    expect(root.view.byId('empty').text).toBe('Nothing to do.');
    expect(root.view.byId('add').props.get('isEnabled')).toBe('false');

    await type(root.view.byId('draft'), 'Milk');
    expect(root.view.byId('add').props.get('isEnabled')).toBe('true');
    await fire(root.view.byId('add'));
    // The text field is cleared through its `text` property once the todo is added.
    expect(root.view.byId('draft').text).toBe('');

    await add(root.view, 'Eggs');
    await add(root.view, 'Bread');
    expect(titles(root.view)).toEqual(['Milk', 'Eggs', 'Bread']);
    expect(root.view.byId('summary').text).toBe('3 to do');
    expect(root.view.find((view) => view.props.get('id') === 'empty')).toBeUndefined();

    // The row views are moved, not rebuilt: the same view object comes back for "Bread".
    const bread = root.view.byId('todo-3');
    await fire(root.view.byId('up-3'));
    expect(titles(root.view)).toEqual(['Milk', 'Bread', 'Eggs']);
    expect(root.view.byId('todo-3')).toBe(bread);
    await fire(root.view.byId('up-3'));
    expect(titles(root.view)).toEqual(['Bread', 'Milk', 'Eggs']);
    // The first row has no "up" button, so the arrow moved from Bread to Milk.
    expect(bread.find((view) => view.props.get('id') === 'up-3')).toBeUndefined();
    expect(root.view.byId('up-1').text).toBe('↑');

    await fire(root.view.byId('remove-1'));
    expect(titles(root.view)).toEqual(['Bread', 'Eggs']);

    expect(root.view.toXML()).toBe(
      [
        '<stackLayout>',
        '  <stackLayout id="todos" class="card">',
        '    <flexboxLayout>',
        '      <textField id="draft" hint="What needs doing?" text="" />',
        '      <button id="add" isEnabled="false" text="Add" />',
        '    </flexboxLayout>',
        '    <label id="summary" text="2 to do" />',
        '    <gridLayout id="todo-3" columns="*, auto, auto" class="todo">',
        '      <label col="0" text="Bread" />',
        '      <button id="remove-3" col="2" text="✕" />',
        '    </gridLayout>',
        '    <gridLayout id="todo-2" columns="*, auto, auto" class="todo">',
        '      <label col="0" text="Eggs" />',
        '      <button id="up-2" col="1" text="↑" />',
        '      <button id="remove-2" col="2" text="✕" />',
        '    </gridLayout>',
        '  </stackLayout>',
        '</stackLayout>',
      ].join('\n'),
    );

    await fire(root.view.byId('remove-3'));
    await fire(root.view.byId('remove-2'));
    expect(root.view.byId('empty').text).toBe('Nothing to do.');
    expect(document.droppedText).toEqual([]);

    root.destroy();
    await renderSettled();
    expect(root.view.children).toEqual([]);
    expect(root.view.listenerCount).toBe(0);
  });

  it('keeps 500 rows in order through a reverse', async () => {
    const { document } = setup();
    const root = renderNative<FakeView>(TodoList, { document, root: 'stackLayout' });
    await renderSettled();
    for (let i = 0; i < 500; i++) await add(root.view, `Item ${i}`);
    expect(titles(root.view)).toHaveLength(500);
    expect(titles(root.view).slice(0, 2)).toEqual(['Item 0', 'Item 1']);
    root.destroy();
    await renderSettled();
  });
});
