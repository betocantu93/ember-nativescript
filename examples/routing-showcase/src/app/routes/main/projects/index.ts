import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type Store from '../../../services/store.ts';

export default class ProjectsRoute extends Route {
  @service declare store: Store;

  model() {
    return this.store.projects();
  }
}
