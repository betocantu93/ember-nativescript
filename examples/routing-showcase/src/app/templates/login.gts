import Component from '@glimmer/component';
import { on } from '@ember/modifier';
import { service } from '@ember/service';

import Back from '../components/Back.gts';
import type { Page } from '../page.ts';
import type Auth from '../services/auth.ts';

export default class Login extends Component<Page> {
  @service declare auth: Auth;

  logIn = (): void => {
    // With a transition a guard stopped, the login retries it, in this page's place; without one, back.
    if (!this.auth.login('Beto')) this.args.nav.back();
  };

  <template>
    <actionBar title='Log in'>
      <Back @nav={{@nav}} @text='Cancel' />
    </actionBar>
    <stackLayout class='login'>
      <label class='h1' text='Welcome back' />
      <label class='muted pad' text='Billing needs a login. Then you go on to the page you asked for.' />
      <textField class='field' hint='Email' text='beto@example.com' />
      <textField class='field' hint='Password' secure={{true}} text='hunter2' />
      <button id='log-in' class='primary' text='Log in' {{on 'tap' this.logIn}} />
    </stackLayout>
  </template>
}
