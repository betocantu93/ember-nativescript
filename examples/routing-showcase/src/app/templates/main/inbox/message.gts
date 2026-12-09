import Component from '@glimmer/component';
import { array } from '@ember/helper';
import { service } from '@ember/service';

import Back from '../../../components/Back.gts';
import Fetches from '../../../components/Fetches.gts';
import Row from '../../../components/Row.gts';
import type { Message } from '../../../data.ts';
import type { Page } from '../../../page.ts';
import type Store from '../../../services/store.ts';

export default class MessagePage extends Component<Page<Message>> {
  @service declare store: Store;

  get from() {
    return this.store.personNow(this.args.model.from);
  }

  <template>
    <actionBar title={{@model.subject}}>
      <Back @nav={{@nav}} @text='Inbox' />
    </actionBar>
    <scrollView>
      <stackLayout>
        <label class='h1' text={{@model.subject}} />
        <label class='body' text={{@model.body}} />
        <label class='section' text='From' />
        <Row
          @title={{this.from.name}}
          @detail='Opens over the tabs'
          @route='people.person'
          @models={{array @model.from}}
        />
        {{#if @model.cardId}}
          <label class='section' text='About' />
          <Row
            @title='Open the card'
            @detail='Switches to Projects and opens it in its project'
            @route='main.projects.project.board.card'
            @models={{array @model.projectId @model.cardId}}
          />
        {{/if}}
        <Fetches />
      </stackLayout>
    </scrollView>
  </template>
}
