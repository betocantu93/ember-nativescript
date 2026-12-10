import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type Store from '../../../services/store.ts';

export default class InboxRoute extends Route {
  @service declare store: Store;

  model() {
    return this.store.messages();
  }
}
