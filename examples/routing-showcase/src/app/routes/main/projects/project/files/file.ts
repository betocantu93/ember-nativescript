import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type Store from '../../../../../services/store.ts';

export default class FileRoute extends Route {
  @service declare store: Store;

  model({ file_id }: { file_id: string }) {
    return this.store.file(file_id);
  }
}
