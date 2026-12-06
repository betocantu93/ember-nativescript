// A modal: edits a name and closes with it, or with nothing on Cancel.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';

interface Signature {
  Args: { name: string; closeModal: (result?: string) => void };
}

interface TextChange {
  value: string;
}

export default class Rename extends Component<Signature> {
  @tracked draft = this.args.name;

  setDraft = (event: TextChange): void => {
    this.draft = event.value;
  };

  <template>
    <stackLayout id='rename' class='card'>
      <label class='h2'>Rename</label>
      <textField id='name' text={{this.draft}} {{on 'textChange' this.setDraft}} />
      <flexboxLayout>
        <button id='save' {{on 'tap' (fn @closeModal this.draft)}}>Save</button>
        <button id='cancel' {{on 'tap' (fn @closeModal undefined)}}>Cancel</button>
      </flexboxLayout>
    </stackLayout>
  </template>
}
