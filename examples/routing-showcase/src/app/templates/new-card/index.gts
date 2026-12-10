import Component from '@glimmer/component';
import { on } from '@ember/modifier';
import type RouterService from '@ember/routing/router-service';
import { service } from '@ember/service';
import { bind } from 'ember-nativescript';

import Back from '../../components/Back.gts';
import type { Page } from '../../page.ts';
import type { Draft } from '../../routes/new-card.ts';

export default class StepOne extends Component<Page<Draft>> {
  @service declare router: RouterService;

  next = (): void => {
    if (!this.args.model.title.trim()) this.args.model.title = 'Untitled card';
    this.router.transitionTo('new-card.details');
  };

  <template>
    <actionBar title='New card · 1 of 2'>
      <Back @nav={{@nav}} @text='Cancel' />
    </actionBar>
    <stackLayout class='wizard'>
      <label class='muted' text='In {{@model.project.emoji}} {{@model.project.name}}' />
      <label class='h2' text='What needs doing?' />
      <textField id='card-title' class='field' hint='Title' {{bind @model 'title'}} />
      <button id='next' class='primary' text='Next' {{on 'tap' this.next}} />
    </stackLayout>
  </template>
}
