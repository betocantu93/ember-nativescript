import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type Store from '../../../../../services/store.ts';

export default class CardRoute extends Route {
  @service declare store: Store;

  model({ card_id }: { card_id: string }) {
    return this.store.card(card_id);
  }
}
