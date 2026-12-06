// The app in Node, without a phone: its screens render into fake views (see ember-nativescript/testing), and
// ApplicationSettings is kept in memory. `app.page.toXML()` prints what a screen shows.
import { beforeEach, describe, expect, it } from 'vitest';
import { ApplicationSettings } from '@nativescript/core';
import { startApp } from 'ember-nativescript/testing';

import Home from '../src/components/Home.gts';
import Todos from '../src/services/todos.ts';

const start = () => startApp(Home, { services: { todos: Todos } });

describe('To-dos', () => {
  beforeEach(() => ApplicationSettings.clear());

  it('lists the first to-dos', async () => {
    const app = await start();
    expect(app.findAll('.todo-title').map((row) => row.text)).toEqual([
      'Open src/components/Home.gts',
      'Tap a to-do to open it',
      'Run the tests: pnpm test',
    ]);
    expect(app.find('#left').text).toBe('3 left');
  });

  it('adds a to-do on top, and keeps it', async () => {
    const app = await start();
    await app.type('#draft', 'Buy milk');
    await app.tap('#add');

    expect(app.findAll('.todo-title')[0]!.text).toBe('Buy milk');
    expect(app.find('#draft').text).toBe('');
    expect(app.find('#left').text).toBe('4 left');

    const again = await start();
    expect(again.findAll('.todo-title')[0]!.text).toBe('Buy milk');
  });

  it('opens a to-do, marks it done, and deletes it', async () => {
    const app = await start();
    await app.tapRow('#list', 1);
    expect(app.find('#title').text).toBe('Tap a to-do to open it');

    await app.tap('#toggle');
    expect(app.find('#status').text).toBe('Done');

    await app.back();
    expect(app.find('#left').text).toBe('2 left');
    expect(app.findAll('.done')).toHaveLength(1);

    await app.tapRow('#list', 1);
    await app.tap('#remove');
    expect(app.findAll('.todo-title')).toHaveLength(2);
  });
});
