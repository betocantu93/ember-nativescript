import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type Store from '../../../services/store.ts';

export default class ProjectRoute extends Route {
  @service declare store: Store;

  model({ project_id }: { project_id: string }) {
    return this.store.project(project_id);
  }
}
