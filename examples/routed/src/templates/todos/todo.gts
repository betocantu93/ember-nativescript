// One to-do, at `/todos/:id`. Back is the navigator's (the system's back does the same); the router follows it.
import Component from '@glimmer/component';
import { on } from '@ember/modifier';
import { service } from '@ember/service';
import type { Navigator } from 'ember-nativescript';

import type Todos from '../../services/todos.ts';

export default class TodoScreen extends Component<{ Args: { model: { id: number }; nav: Navigator } }> {
  @service declare todos: Todos;

  get todo() {
    return this.todos.find(this.args.model.id);
  }

  toggle = (): void => {
    this.todos.toggle(this.args.model.id);
  };

  remove = (): void => {
    this.todos.remove(this.args.model.id);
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
