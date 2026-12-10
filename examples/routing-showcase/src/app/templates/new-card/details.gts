import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import type RouterService from '@ember/routing/router-service';
import { service } from '@ember/service';

import Back from '../../components/Back.gts';
import type { Card } from '../../data.ts';
import type { Page } from '../../page.ts';
import type { Draft } from '../../routes/new-card.ts';
import type Store from '../../services/store.ts';

const COLUMNS: Card['column'][] = ['To do', 'Doing', 'Done'];

export default class StepTwo extends Component<Page<Draft>> {
  @service declare router: RouterService;
  @service declare store: Store;
  @tracked saving = false;

  get index(): number {
    return COLUMNS.indexOf(this.args.model.column);
  }

  pick = (event: { value: number }): void => {
    this.args.model.column = COLUMNS[event.value] ?? 'To do';
  };

  create = async (): Promise<void> => {
    this.saving = true;
    const draft = this.args.model;
    const card = await this.store.createCard(draft.project.id, draft.title, draft.column);
    // replaceWith: the new card takes the wizard's place.
    this.router.replaceWith('main.projects.project.board.card', draft.project.id, card.id);
  };

  <template>
    <actionBar title='New card · 2 of 2'>
      <Back @nav={{@nav}} />
    </actionBar>
    <stackLayout class='wizard'>
      <label class='h2' text={{@model.title}} />
      <label class='muted' text='Which column?' />
      <segmentedBar class='segments' selectedIndex={{this.index}} {{on 'selectedIndexChange' this.pick}}>
        {{#each COLUMNS as |column|}}
          <segmentedBarItem title={{column}} />
        {{/each}}
      </segmentedBar>
      <button
        id='create'
        class='primary'
        text={{if this.saving 'Creating…' 'Create card'}}
        isEnabled={{if this.saving false true}}
        {{on 'tap' this.create}}
      />
    </stackLayout>
  </template>
}
