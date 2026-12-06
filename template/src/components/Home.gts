// The first screen: a field to add a to-do, and the list. Tapping a row opens it.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import { service } from '@ember/service';
import { bind, NativeList, type Navigator } from 'ember-nativescript';

import type Todos from '../services/todos.ts';
import type { Todo } from '../services/todos.ts';
import TodoScreen from './Todo.gts';
import TodoRow from './TodoRow.gts';

export default class Home extends Component<{ Args: { nav: Navigator } }> {
  @service declare todos: Todos;
  @tracked draft = '';

  add = (): void => {
    this.todos.add(this.draft);
    this.draft = '';
  };

  open = (todo: Todo): void => {
    this.args.nav.navigate(TodoScreen, { args: { id: todo.id } });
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
