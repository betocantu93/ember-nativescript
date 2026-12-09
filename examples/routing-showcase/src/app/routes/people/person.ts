import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type Store from '../../services/store.ts';

export default class PersonRoute extends Route {
  @service declare store: Store;

  model({ person_id }: { person_id: string }) {
    return this.store.person(person_id);
  }
}
