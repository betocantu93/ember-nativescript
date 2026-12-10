import Component from '@glimmer/component';
import { on } from '@ember/modifier';
import type RouterService from '@ember/routing/router-service';
import { service } from '@ember/service';

import Row from '../../../components/Row.gts';
import type { Page } from '../../../page.ts';
import type Auth from '../../../services/auth.ts';

export default class Settings extends Component<Page> {
  @service declare auth: Auth;
  @service declare router: RouterService;

  logIn = (): void => {
    this.router.transitionTo('login');
  };

  logOut = (): void => {
    this.auth.logout();
  };

  <template>
    <actionBar title='Settings' />
    <scrollView>
      <stackLayout>
        <label class='section' text='Account' />
        {{#if this.auth.loggedIn}}
          <gridLayout class='row' columns='*, auto'>
            <label class='row-title' text='Logged in as {{this.auth.user}}' />
            <button col='1' id='log-out' class='link' text='Log out' {{on 'tap' this.logOut}} />
          </gridLayout>
        {{else}}
          <gridLayout class='row' columns='*, auto'>
            <label class='row-title muted' text='Not logged in' />
            <button col='1' class='link' text='Log in' {{on 'tap' this.logIn}} />
          </gridLayout>
        {{/if}}
        <label class='section' text='Workspace' />
        <Row
          @title='Billing'
          @detail={{if this.auth.loggedIn 'Plan and invoices' 'Needs a login: the route sends you to /login'}}
          @route='main.settings.billing'
        />
      </stackLayout>
    </scrollView>
  </template>
}
