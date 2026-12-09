import type { TOC } from '@ember/component/template-only';

import Back from '../../../components/Back.gts';
import type { Page } from '../../../page.ts';

const Billing: TOC<Page<{ plan: string; seats: number; invoices: string[] }>> = <template>
  <actionBar title='Billing'>
    <Back @nav={{@nav}} @text='Settings' />
  </actionBar>
  <scrollView>
    <stackLayout>
      <label class='h1' text='{{@model.plan}} plan' />
      <label class='muted pad' text='{{@model.seats}} seats' />
      <label class='section' text='Invoices' />
      {{#each @model.invoices as |invoice|}}
        <label class='row row-title' text={{invoice}} />
      {{/each}}
    </stackLayout>
  </scrollView>
</template>;

export default Billing;
