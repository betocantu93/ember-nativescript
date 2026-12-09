import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type { Project } from '../../../../../data.ts';
import type Store from '../../../../../services/store.ts';

export default class BoardRoute extends Route {
  @service declare store: Store;

  async model() {
    const project = this.modelFor('main.projects.project') as Project;
    return { project, cards: await this.store.board(project.id) };
  }
}
