// A small Ember app whose routes log their hooks, for tests/routing-ember-contract.test.ts.
import type { TOC } from '@ember/component/template-only';
import Route from '@ember/routing/route';
import EmberRouter from '@ember/routing/router';
import type RouterService from '@ember/routing/router-service';
import type Transition from '@ember/routing/transition';
import { service } from '@ember/service';

export const log: string[] = [];

export class Router extends EmberRouter {
  location = 'none';
  rootURL = '/';
}

Router.map(function () {
  this.route('items', function () {
    this.route('item', { path: ':item_id' });
  });
  this.route('slow');
  this.route('failing');
  this.route('moved');
  this.route('renamed');
  this.route('with-outlet', function () {
    this.route('child');
  });
});

export class ItemRoute extends Route {
  beforeModel(): void {
    log.push('beforeModel');
  }
  model({ item_id }: { item_id: string }): { id: string; title: string } {
    log.push(`model ${item_id}`);
    return { id: item_id, title: `Item ${item_id}` };
  }
  afterModel(): void {
    log.push('afterModel');
  }
  redirect(): void {
    log.push('redirect');
  }
  setupController(controller: unknown, model: unknown, transition: Transition): void {
    log.push('setupController');
    super.setupController(controller as never, model as never, transition);
  }
}

// A model that takes a while: Ember enters the loading substate meanwhile.
export let release: (() => void) | undefined;
export class SlowRoute extends Route {
  model(): Promise<string> {
    return new Promise((resolve) => {
      release = () => resolve('slow');
    });
  }
}

export class FailingRoute extends Route {
  model(): never {
    throw new Error('nope');
  }
}

export class MovedRoute extends Route {
  @service declare router: RouterService;

  beforeModel(): void {
    this.router.transitionTo('items');
  }
}

export class RenamedRoute extends Route {
  templateName = 'other/place';
}

export const ItemTemplate: TOC<{ Args: { model: { title: string } } }> = <template>
  <label text={{@model.title}} />
</template>;
export const LoadingTemplate = <template><label text='Loading' /></template>;
export const ErrorTemplate = <template><label text='Error' /></template>;
export const OtherPlaceTemplate = <template><label text='Renamed' /></template>;
export const OutletTemplate = <template>{{outlet}}</template>;

export const modules = {
  './router.ts': { default: Router },
  './routes/items/item.ts': { default: ItemRoute },
  './routes/slow.ts': { default: SlowRoute },
  './routes/failing.ts': { default: FailingRoute },
  './routes/moved.ts': { default: MovedRoute },
  './routes/renamed.ts': { default: RenamedRoute },
  './templates/items/item.gts': { default: ItemTemplate },
  './templates/loading.gts': { default: LoadingTemplate },
  './templates/error.gts': { default: ErrorTemplate },
  './templates/other/place.gts': { default: OtherPlaceTemplate },
  './templates/with-outlet.gts': { default: OutletTemplate },
};
