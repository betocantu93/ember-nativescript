// The list, at `/`. A tap on a row goes to the to-do's route; the router pushes its screen.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import type RouterService from '@ember/routing/router-service';
import { service } from '@ember/service';
import { bind, NativeList } from 'ember-nativescript';

import TodoRow from '../../../../template/src/components/TodoRow.gts';
import type Todos from '../services/todos.ts';
import type { Todo } from '../services/todos.ts';

export default class Index extends Component {
  @service declare todos: Todos;
  @service declare router: RouterService;
  @tracked draft = '';

  add = (): void => {
    this.todos.add(this.draft);
    this.draft = '';
  };

  open = (todo: Todo): void => {
    this.router.transitionTo('todos.todo', todo.id);
  };

  <template>
    <actionBar title='To-dos' />
    <gridLayout rows='auto, auto, *'>
      <gridLayout columns='*, auto' class='new'>
        <textField
          id='draft'
          hint='Something to do'
          returnKeyType='done'
          {{bind this 'draft'}}
          {{on 'returnPress' this.add}}
        />
        <button col='1' id='add' class='primary' {{on 'tap' this.add}}>Add</button>
      </gridLayout>
      <label row='1' id='left' class='left'>{{this.todos.left}} left</label>
      <NativeList row='2' id='list' @items={{this.todos.all}} @row={{TodoRow}} @onItemTap={{this.open}} />
    </gridLayout>
  </template>
}
