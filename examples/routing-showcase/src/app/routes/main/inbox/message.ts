import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type Store from '../../../services/store.ts';

export default class MessageRoute extends Route {
  @service declare store: Store;

  model({ message_id }: { message_id: string }) {
    return this.store.message(message_id);
  }
}
