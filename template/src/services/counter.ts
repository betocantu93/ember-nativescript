import { tracked } from '@glimmer/tracking';

/** A count every screen shares. */
export default class Counter {
  @tracked count = 0;

  increment = (): void => {
    this.count++;
  };
}
