// A person: the same route opens again for a colleague, over this one, with its own model and its own ?tab.
import Component from '@glimmer/component';
import { array } from '@ember/helper';
import { on } from '@ember/modifier';
import type RouterService from '@ember/routing/router-service';
import { service } from '@ember/service';

import Back from '../../components/Back.gts';
import Fetches from '../../components/Fetches.gts';
import Row from '../../components/Row.gts';
import type { Person } from '../../data.ts';
import { eq, type Page } from '../../page.ts';
import type Store from '../../services/store.ts';

export default class PersonPage extends Component<Page<Person>> {
  @service declare router: RouterService;
  @service declare store: Store;

  get tab(): number {
    return this.args.query.tab === 'activity' ? 1 : 0;
  }

  get colleagues(): Person[] {
    return this.args.model.colleagues.map((id) => this.store.personNow(id));
  }

  pick = (event: { value: number }): void => {
    const tab = event.value === 1 ? 'activity' : null;
    if (tab === (this.args.query.tab ?? null)) return;
    // replaceWith: the tab changes this entry; a back leaves the person.
    this.router.replaceWith({ queryParams: { tab } });
  };

  <template>
    <actionBar title={{@model.name}}>
      <Back @nav={{@nav}} />
    </actionBar>
    <scrollView>
      <stackLayout>
        <gridLayout class='profile' columns='auto, *'>
          <label class='avatar' text={{@model.initials}} />
          <stackLayout col='1'>
            <label class='h2' text={{@model.name}} />
            <label class='muted' text={{@model.role}} />
          </stackLayout>
        </gridLayout>
        <segmentedBar class='segments' selectedIndex={{this.tab}} {{on 'selectedIndexChange' this.pick}}>
          <segmentedBarItem title='Profile' />
          <segmentedBarItem title='Activity' />
        </segmentedBar>
        {{#if (eq this.tab 1)}}
          {{#each @model.activity as |line|}}
            <label class='row row-title' text={{line}} />
          {{/each}}
        {{else}}
          <label class='section' text='Works with' />
          {{#each this.colleagues as |colleague|}}
            <Row
              @title={{colleague.name}}
              @detail='The same route again, over this one'
              @route='people.person'
              @models={{array colleague.id}}
            />
          {{/each}}
        {{/if}}
        <Fetches />
      </stackLayout>
    </scrollView>
  </template>
}
