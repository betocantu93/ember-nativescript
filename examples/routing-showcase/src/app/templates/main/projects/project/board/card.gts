import Component from '@glimmer/component';
import { array } from '@ember/helper';
import { service } from '@ember/service';

import Back from '../../../../../components/Back.gts';
import Fetches from '../../../../../components/Fetches.gts';
import Row from '../../../../../components/Row.gts';
import type { Card } from '../../../../../data.ts';
import type { Page } from '../../../../../page.ts';
import type Store from '../../../../../services/store.ts';

export default class CardPage extends Component<Page<Card>> {
  @service declare store: Store;

  get assignee() {
    return this.store.personNow(this.args.model.assignee);
  }

  <template>
    <actionBar title={{@model.title}}>
      <Back @nav={{@nav}} @text='Board' />
    </actionBar>
    <scrollView>
      <stackLayout>
        <label class='h1' text={{@model.title}} />
        <label class='pill' text={{@model.column}} />
        <label class='body' text={{@model.notes}} />
        <label class='section' text='Assignee' />
        <Row
          @title={{this.assignee.name}}
          @detail='Opens over the tabs'
          @route='people.person'
          @models={{array @model.assignee}}
        />
        <Fetches />
      </stackLayout>
    </scrollView>
  </template>
}
