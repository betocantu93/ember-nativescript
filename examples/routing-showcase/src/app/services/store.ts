// The app's data service: each read waits a little, as a server would, and counts itself. The fetch counter is how
// the showcase shows that a back doesn't load a page again: the tree keeps the page, and its model.
import { tracked } from '@glimmer/tracking';
import Service from '@ember/service';

import { type Card, CARDS, FILES, MESSAGES, PEOPLE, PROJECTS } from '../data.ts';

export default class Store extends Service {
  /** How many reads, in all. */
  @tracked fetches = 0;
  /** The last reads, newest last. */
  @tracked log: string[] = [];
  /** The read in flight, if any. */
  @tracked loading: string | null = null;
  /** How long a read takes, in milliseconds. */
  // In a browser, ?latency=… sets it; in Node's tests, none.
  latency = globalThis.location ? Number(new URLSearchParams(location.search).get('latency') ?? 350) : 0;

  cards: Card[] = [...CARDS];

  async #read<T>(what: string, value: () => T | undefined): Promise<T> {
    this.fetches++;
    this.log = [...this.log.slice(-5), what];
    this.loading = what;
    await new Promise((resolve) => setTimeout(resolve, this.latency));
    if (this.loading === what) this.loading = null;
    const found = value();
    if (found === undefined) throw new Error(`No ${what}`);
    return found;
  }

  projects = () => this.#read('projects', () => PROJECTS);
  project = (id: string) => this.#read(`project ${id}`, () => PROJECTS.find((each) => each.id === id));
  board = (projectId: string) =>
    this.#read(`board ${projectId}`, () => this.cards.filter((card) => card.projectId === projectId));
  card = (id: string) => this.#read(`card ${id}`, () => this.cards.find((each) => each.id === id));
  files = (projectId: string) => this.#read(`files ${projectId}`, () => FILES.filter((f) => f.projectId === projectId));
  file = (id: string) => this.#read(`file ${id}`, () => FILES.find((each) => each.id === id));
  messages = () => this.#read('inbox', () => MESSAGES);
  message = (id: string) => this.#read(`message ${id}`, () => MESSAGES.find((each) => each.id === id));
  person = (id: string) => this.#read(`person ${id}`, () => PEOPLE.find((each) => each.id === id));

  /** Without a fetch: for names in lists. */
  personNow(id: string) {
    return PEOPLE.find((each) => each.id === id)!;
  }

  projectNow(id: string) {
    return PROJECTS.find((each) => each.id === id)!;
  }

  async createCard(projectId: string, title: string, column: Card['column']): Promise<Card> {
    await new Promise((resolve) => setTimeout(resolve, this.latency));
    const card: Card = {
      id: String(Math.max(...this.cards.map((each) => Number(each.id))) + 1),
      projectId,
      title,
      column,
      assignee: '1',
      notes: 'Made with the new-card wizard.',
    };
    this.cards = [...this.cards, card];
    return card;
  }
}
