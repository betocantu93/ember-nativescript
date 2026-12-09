// A project opens on its board: the project's <Tabs> need one of their tabs.
import Route from '@ember/routing/route';
import type RouterService from '@ember/routing/router-service';
import { service } from '@ember/service';

export default class ProjectIndexRoute extends Route {
  @service declare router: RouterService;

  beforeModel(): void {
    this.router.replaceWith('main.projects.project.board');
  }
}
