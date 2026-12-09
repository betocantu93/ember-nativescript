// A row in a list: a tap goes to a route, as a link would.
import Component from '@glimmer/component';
import { on } from '@ember/modifier';
import type RouterService from '@ember/routing/router-service';
import { service } from '@ember/service';

interface Signature {
  Args: {
    title: string;
    detail?: string;
    badge?: string;
    route: string;
    models?: unknown[];
    query?: Record<string, unknown>;
  };
  Element: Element;
}

export default class Row extends Component<Signature> {
  @service declare router: RouterService;

  open = (): void => {
    const args: unknown[] = [...(this.args.models ?? [])];
    if (this.args.query) args.push({ queryParams: this.args.query });
    (this.router.transitionTo as (...args: unknown[]) => unknown)(this.args.route, ...args);
  };

  <template>
    <gridLayout class='row' columns='*, auto, auto' ...attributes {{on 'tap' this.open}}>
      <stackLayout>
        <label class='row-title' text={{@title}} />
        {{#if @detail}}
          <label class='row-detail' text={{@detail}} />
        {{/if}}
      </stackLayout>
      {{#if @badge}}
        <label col='1' class='badge' text={{@badge}} />
      {{/if}}
      <label col='2' class='chevron' text='›' />
    </gridLayout>
  </template>
}
