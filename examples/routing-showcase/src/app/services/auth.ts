// Who's logged in. Settings › Billing needs someone: its route sends the others to /login, and keeps the transition
// it stopped, to retry it once they log in. Kept in sessionStorage, so a reload stays logged in.
import { tracked } from '@glimmer/tracking';
import Service from '@ember/service';
import type Transition from '@ember/routing/transition';

const KEY = 'routing-showcase:user';

export default class Auth extends Service {
  @tracked user: string | null = globalThis.sessionStorage?.getItem(KEY) ?? null;
  /** The transition a guard stopped, to retry after the login. */
  attempted: Transition | null = null;

  get loggedIn(): boolean {
    return this.user !== null;
  }

  login(name: string): Transition | undefined {
    this.user = name;
    globalThis.sessionStorage?.setItem(KEY, name);
    const attempted = this.attempted;
    this.attempted = null;
    // The login page leaves the stack and its history entry: the page it led to takes the entry's place.
    return attempted?.retry().method('replace');
  }

  logout(): void {
    this.user = null;
    globalThis.sessionStorage?.removeItem(KEY);
  }
}
