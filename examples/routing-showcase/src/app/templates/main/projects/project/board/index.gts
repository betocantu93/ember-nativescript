import Component from '@glimmer/component';
import { array, fn } from '@ember/helper';
import { on } from '@ember/modifier';
import type RouterService from '@ember/routing/router-service';
import { service } from '@ember/service';

import Back from '../../../../../components/Back.gts';
import Fetches from '../../../../../components/Fetches.gts';
import Row from '../../../../../components/Row.gts';
import type { Card, Project } from '../../../../../data.ts';
import { eq, type Page } from '../../../../../page.ts';
import type Store from '../../../../../services/store.ts';

const COLUMNS = ['All', 'To do', 'Doing', 'Done'];

export default class Board extends Component<Page<{ project: Project; cards: Card[] }>> {
  @service declare router: RouterService;
  @service declare store: Store;

  // The filter is this entry's query param: project 4's board, over project 3's, has its own.
  get column(): string {
    return this.args.query.column ?? 'All';
  }

  get cards(): Card[] {
    const cards = this.store.cards.filter((card) => card.projectId === this.args.model.project.id);
    return this.column === 'All' ? cards : cards.filter((card) => card.column === this.column);
  }

  get related(): Project[] {
    return this.args.model.project.related.map((id) => this.store.projectNow(id));
  }

  filter = (column: string): void => {
    // replaceWith: a filter changes this entry, it isn't a page to go back to.
    this.router.replaceWith({ queryParams: { column: column === 'All' ? null : column } });
  };

  newCard = (): void => {
    this.router.transitionTo('new-card', this.args.model.project.id);
  };

  <template>
    <actionBar title='{{@model.project.emoji}} {{@model.project.name}}'>
      <Back @nav={{@nav}} @text='Projects' />
      <actionItem id='new-card' text='+ Card' {{on 'tap' this.newCard}} />
    </actionBar>
    <scrollView>
      <stackLayout>
        <wrapLayout class='filters'>
          {{#each COLUMNS as |column|}}
            <button
              class='chip {{if (eq column this.column) "chip-on"}}'
              text={{column}}
              {{on 'tap' (fn this.filter column)}}
            />
          {{/each}}
        </wrapLayout>
        {{#each this.cards as |card|}}
          <Row
            @title={{card.title}}
            @detail={{card.column}}
            @route='main.projects.project.board.card'
            @models={{array @model.project.id card.id}}
          />
        {{else}}
          <label class='muted pad' text='No cards in {{this.column}}.' />
        {{/each}}
        <label class='section' text='Related projects' />
        {{#each this.related as |project|}}
          <Row
            @title='{{project.emoji}}  {{project.name}}'
            @detail='Opens over this one, with its own tabs'
            @route='main.projects.project'
            @models={{array project.id}}
          />
        {{/each}}
        <Fetches />
      </stackLayout>
    </scrollView>
  </template>
}
