import type { TOC } from '@ember/component/template-only';
import { array } from '@ember/helper';

import Fetches from '../../../components/Fetches.gts';
import Row from '../../../components/Row.gts';
import type { Message } from '../../../data.ts';
import type { Page } from '../../../page.ts';

const Inbox: TOC<Page<Message[]>> = <template>
  <actionBar title='Inbox' />
  <scrollView>
    <stackLayout>
      <label class='section' text='Messages' />
      {{#each @model as |message|}}
        <Row
          @title={{message.subject}}
          @detail={{message.body}}
          @badge={{if message.unread '●'}}
          @route='main.inbox.message'
          @models={{array message.id}}
        />
      {{/each}}
      <Fetches />
    </stackLayout>
  </scrollView>
</template>;

export default Inbox;
