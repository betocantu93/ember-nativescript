// The to-do list every screen shares, kept on the phone with ApplicationSettings (a key-value store that survives
// restarts). Each change replaces the array, so screens that read `all` re-render.
import { tracked } from '@glimmer/tracking';
import { ApplicationSettings } from '@nativescript/core';

export interface Todo {
  id: number;
  title: string;
  done: boolean;
}

const KEY = 'todos.v1';

const FIRST: Todo[] = [
  { id: 1, title: 'Open src/components/Home.gts', done: false },
  { id: 2, title: 'Tap a to-do to open it', done: false },
  { id: 3, title: 'Run the tests: pnpm test', done: false },
];

export default class Todos {
  @tracked all: Todo[] = load();

  get left(): number {
    return this.all.filter((todo) => !todo.done).length;
  }

  find(id: number): Todo | undefined {
    return this.all.find((todo) => todo.id === id);
  }

  add(title: string): void {
    const trimmed = title.trim();
    if (!trimmed) return;
    const id = Math.max(0, ...this.all.map((todo) => todo.id)) + 1;
    this.#save([{ id, title: trimmed, done: false }, ...this.all]);
  }

  toggle(id: number): void {
    this.#save(this.all.map((todo) => (todo.id === id ? { ...todo, done: !todo.done } : todo)));
  }

  remove(id: number): void {
    this.#save(this.all.filter((todo) => todo.id !== id));
  }

  #save(all: Todo[]): void {
    this.all = all;
    ApplicationSettings.setString(KEY, JSON.stringify(all));
  }
}

function load(): Todo[] {
  const saved = ApplicationSettings.getString(KEY);
  return saved ? (JSON.parse(saved) as Todo[]) : FIRST;
}
