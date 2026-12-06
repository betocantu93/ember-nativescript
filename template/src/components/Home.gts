import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import { service } from '@ember/service';
import { bind, type Navigator } from 'ember-nativescript';

import type Counter from '../services/counter.ts';
import About from './About.gts';

export default class Home extends Component<{ Args: { nav: Navigator } }> {
  @service declare counter: Counter;
  @tracked name = 'Ember';

  about = (): void => {
    this.args.nav.navigate(About, { args: { name: this.name } });
  };

  <template>
    <actionBar title='Ember + NativeScript' />
    <stackLayout class='home'>
      <label class='title' text='Hello, {{this.name}}' />
      <textField hint='Your name' {{bind this 'name'}} />
      <button {{on 'tap' this.counter.increment}}>Tapped {{this.counter.count}} times</button>
      <button {{on 'tap' this.about}}>About</button>
    </stackLayout>
  </template>
}
