// A guard: without a login, the transition stops here and the login page opens; the login retries it.
import Route from '@ember/routing/route';
import type RouterService from '@ember/routing/router-service';
import type Transition from '@ember/routing/transition';
import { service } from '@ember/service';

import type Auth from '../../../services/auth.ts';

export default class BillingRoute extends Route {
  @service declare auth: Auth;
  @service declare router: RouterService;

  beforeModel(transition: Transition): void {
    if (this.auth.loggedIn) return;
    this.auth.attempted = transition;
    this.router.transitionTo('login');
  }

  model() {
    return { plan: 'Team', seats: 8, invoices: ['Nov 2026 · $96', 'Oct 2026 · $96', 'Sep 2026 · $84'] };
  }
}
