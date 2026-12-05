import Component from '@glimmer/component';
import { on } from '@ember/modifier';

import type { Navigator } from '../src/navigator.ts';
import Counter from './Counter.gts';
import Details from './Details.gts';
import TodoList from './TodoList.gts';

interface Signature {
  Args: { nav: Navigator };
}

export default class Home extends Component<Signature> {
  openDetails = (): void => {
    this.args.nav.push(Details, { title: 'Details' }, 'details');
  };

  <template>
    <scrollView>
      <stackLayout id='home'>
        <label id='title' class='h1'>Ember Native</label>
        <Counter />
        <TodoList />
        <button id='open-details' {{on 'tap' this.openDetails}}>Open details</button>
      </stackLayout>
    </scrollView>
  </template>
}
