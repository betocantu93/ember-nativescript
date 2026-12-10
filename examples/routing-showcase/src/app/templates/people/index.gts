import type { TOC } from '@ember/component/template-only';
import { array } from '@ember/helper';

import Back from '../../components/Back.gts';
import Row from '../../components/Row.gts';
import type { Person } from '../../data.ts';
import type { Page } from '../../page.ts';

const People: TOC<Page<Person[]>> = <template>
  <actionBar title='People'>
    <Back @nav={{@nav}} />
  </actionBar>
  <scrollView>
    <stackLayout>
      {{#each @model as |person|}}
        <Row @title={{person.name}} @detail={{person.role}} @route='people.person' @models={{array person.id}} />
      {{/each}}
    </stackLayout>
  </scrollView>
</template>;

export default People;
