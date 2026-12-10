// "/" has no page of its own: it opens the first tab.
import Route from '@ember/routing/route';
import type RouterService from '@ember/routing/router-service';
import { service } from '@ember/service';

export default class MainIndexRoute extends Route {
  @service declare router: RouterService;

  beforeModel(): void {
    this.router.replaceWith('main.inbox');
  }
}
