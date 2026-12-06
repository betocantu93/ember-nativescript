// One to-do, opened from the list with its id. It reads the to-do from the service, so marking it done shows here and
// on the list behind it.
import Component from '@glimmer/component';
import { on } from '@ember/modifier';
import { service } from '@ember/service';
import type { Navigator } from 'ember-nativescript';

import type Todos from '../services/todos.ts';

export default class TodoScreen extends Component<{ Args: { id: number; nav: Navigator } }> {
  @service declare todos: Todos;

  get todo() {
    return this.todos.find(this.args.id);
  }

  toggle = (): void => {
    this.todos.toggle(this.args.id);
  };

  remove = (): void => {
    this.todos.remove(this.args.id);
    this.args.nav.back();
  };

  <template>
    <actionBar title='To-do'>
      <navigationButton text='Back' {{on 'tap' @nav.back}} />
    </actionBar>
    {{#if this.todo}}
      <stackLayout class='detail'>
        <label id='title' class='title' textWrap='true' text={{this.todo.title}} />
        <label id='status' class='status'>{{if this.todo.done 'Done' 'To do'}}</label>
        <button id='toggle' class='primary' {{on 'tap' this.toggle}}>{{if
            this.todo.done
            'Mark as not done'
            'Mark as done'
          }}</button>
        <button id='remove' class='danger' {{on 'tap' this.remove}}>Delete</button>
      </stackLayout>
    {{/if}}
  </template>
}
