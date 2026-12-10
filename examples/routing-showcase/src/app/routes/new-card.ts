// The new-card wizard: a modal over the tabs, with a stack of its own for its steps (templates/new-card.gts).
import { tracked } from '@glimmer/tracking';
import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type { Card, Project } from '../data.ts';
import type Store from '../services/store.ts';

export class Draft {
  @tracked title = '';
  @tracked column: Card['column'] = 'To do';
  constructor(readonly project: Project) {}
}

export default class NewCardRoute extends Route {
  presentation = 'modal';
  @service declare store: Store;

  async model({ project_id }: { project_id: string }) {
    return new Draft(await this.store.project(project_id));
  }
}
