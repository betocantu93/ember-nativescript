// A long list: a thousand contacts on a ListView, which keeps a screenful of rows and recycles them.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';

import type { Navigator } from '../src/navigator.ts';
import NativeList from './NativeList.gts';

export class Contact {
  @tracked starred = false;

  constructor(
    readonly id: number,
    readonly name: string,
  ) {}

  toggle = (): void => {
    this.starred = !this.starred;
  };
}

export function makeContacts(count: number): Contact[] {
  return Array.from({ length: count }, (_, index) => new Contact(index + 1, `Contact ${index + 1}`));
}

interface RowSignature {
  Args: { item: Contact; index: number };
}

// One row. Everything it shows comes from @item and @index, so a recycled cell shows its new contact as is.
export const ContactRow = <template>
  <gridLayout columns='auto, *, auto' class='contact'>
    <label col='0' class='index'>{{@index}}</label>
    <label col='1' class='name'>{{@item.name}}</label>
    <button col='2' class='star' {{on 'tap' @item.toggle}}>{{if @item.starred '★' '☆'}}</button>
  </gridLayout>
</template> satisfies import('@ember/component/template-only').TOC<RowSignature>;

interface Signature {
  Args: { nav: Navigator };
}

export default class Contacts extends Component<Signature> {
  @tracked contacts = makeContacts(1000);

  reverse = (): void => {
    this.contacts = [...this.contacts].reverse();
  };

  <template>
    <gridLayout id='contacts' rows='auto, auto, *'>
      <label row='0' class='h1'>Contacts</label>
      <flexboxLayout row='1'>
        <button id='reverse' {{on 'tap' this.reverse}}>Reverse</button>
        <button id='back' {{on 'tap' @nav.back}}>Back</button>
      </flexboxLayout>
      <NativeList id='contact-list' row='2' @items={{this.contacts}} @row={{ContactRow}} />
    </gridLayout>
  </template>
}
