import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';

import type { Navigator } from '../src/navigator.ts';
import Contacts from './Contacts.gts';
import Counter from './Counter.gts';
import Details from './Details.gts';
import Feed from './Feed.gts';
import Rename from './Rename.gts';
import Tabs from './Tabs.gts';
import TodoList from './TodoList.gts';

interface Signature {
  Args: { nav: Navigator };
}

export default class Home extends Component<Signature> {
  @tracked name = 'Ember Native';

  openDetails = (): void => {
    this.args.nav.navigate(Details, { args: { title: 'Details' }, name: 'details' });
  };

  openContacts = (): void => {
    this.args.nav.navigate(Contacts, { name: 'contacts' });
  };

  openFeed = (): void => {
    this.args.nav.navigate(Feed, { name: 'feed' });
  };

  openTabs = (): void => {
    this.args.nav.navigate(Tabs, { name: 'tabs' });
  };

  rename = async (): Promise<void> => {
    const name = await this.args.nav.showModal<string>(Rename, { args: { name: this.name } });
    if (name) this.name = name;
  };

  <template>
    <scrollView>
      <stackLayout id='home'>
        <label id='title' class='h1'>{{this.name}}</label>
        <Counter />
        <TodoList />
        <button id='open-details' {{on 'tap' this.openDetails}}>Open details</button>
        <button id='open-contacts' {{on 'tap' this.openContacts}}>A thousand contacts</button>
        <button id='open-feed' {{on 'tap' this.openFeed}}>Endless feed</button>
        <button id='open-tabs' {{on 'tap' this.openTabs}}>Tabs with a frame each</button>
        <button id='rename-button' {{on 'tap' this.rename}}>Rename</button>
      </stackLayout>
    </scrollView>
  </template>
}
