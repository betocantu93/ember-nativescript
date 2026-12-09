// The fetch counter, at the foot of a page: how many reads the store made, and the last one. A back shows the page
// that was there, with its model: the count stays.
import Component from '@glimmer/component';
import { service } from '@ember/service';

import type Store from '../services/store.ts';

export default class Fetches extends Component {
  @service declare store: Store;

  get last(): string {
    return this.store.log.at(-1) ?? 'none';
  }

  <template><label class='fetches' text='Fetches: {{this.store.fetches}} · last: {{this.last}}' /></template>
}
