import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';

interface Todo {
  id: number;
  title: string;
}

// NativeScript's textChange event carries the new text as `value`.
interface TextChange {
  value: string;
}

export default class TodoList extends Component {
  @tracked draft = '';
  @tracked todos: Todo[] = [];
  #nextId = 1;

  setDraft = (event: TextChange): void => {
    this.draft = event.value;
  };

  add = (): void => {
    const title = this.draft.trim();
    if (!title) return;
    this.todos = [...this.todos, { id: this.#nextId++, title }];
    this.draft = '';
  };

  remove = (id: number): void => {
    this.todos = this.todos.filter((todo) => todo.id !== id);
  };

  moveUp = (index: number): void => {
    const todos = [...this.todos];
    [todos[index - 1], todos[index]] = [todos[index]!, todos[index - 1]!];
    this.todos = todos;
  };

  <template>
    <stackLayout id='todos' class='card'>
      <flexboxLayout>
        <textField id='draft' hint='What needs doing?' text={{this.draft}} {{on 'textChange' this.setDraft}} />
        <button id='add' isEnabled={{if this.draft 'true' 'false'}} {{on 'tap' this.add}}>Add</button>
      </flexboxLayout>
      <label id='summary'>{{this.todos.length}} to do</label>
      {{#each this.todos key='id' as |todo index|}}
        <gridLayout id='todo-{{todo.id}}' columns='*, auto, auto' class='todo'>
          <label col='0'>{{todo.title}}</label>
          {{#if index}}
            <button id='up-{{todo.id}}' col='1' {{on 'tap' (fn this.moveUp index)}}>↑</button>
          {{/if}}
          <button id='remove-{{todo.id}}' col='2' {{on 'tap' (fn this.remove todo.id)}}>✕</button>
        </gridLayout>
      {{else}}
        <label id='empty'>Nothing to do.</label>
      {{/each}}
    </stackLayout>
  </template>
}
