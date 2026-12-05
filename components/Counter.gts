import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';

export default class Counter extends Component {
  @tracked count = 0;

  increment = (): void => {
    this.count++;
  };

  reset = (): void => {
    this.count = 0;
  };

  <template>
    <stackLayout id='counter' class='card'>
      <label id='count' class='h2'>Count: {{this.count}}</label>
      <button id='plus' class='btn' {{on 'tap' this.increment}}>+1</button>
      {{#if this.count}}
        <button id='reset' class='btn-secondary' {{on 'tap' this.reset}}>Reset</button>
      {{/if}}
    </stackLayout>
  </template>
}
