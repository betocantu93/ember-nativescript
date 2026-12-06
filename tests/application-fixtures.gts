// A small app on the full Ember Application, for tests/application.test.ts: a router, routes with model hooks, a
// guard, a controller with a query param, a service, and a template per route.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import Controller from '@ember/controller';
import { on } from '@ember/modifier';
import Route from '@ember/routing/route';
import EmberRouter from '@ember/routing/router';
import type RouterService from '@ember/routing/router-service';
import Service, { service } from '@ember/service';

export class Router extends EmberRouter {
  location = 'none';
  rootURL = '/';
}

Router.map(function () {
  this.route('rides', function () {
    this.route('ride', { path: ':id' });
  });
  this.route('secret');
  this.route('login');
});

export interface Ride {
  id: string;
  name: string;
}

export class Rides extends Service {
  all: Ride[] = [
    { id: '1', name: 'Desierto de los Leones' },
    { id: '2', name: 'Ajusco' },
    { id: '3', name: 'Xochimilco' },
  ];
  modelCalls = 0;

  find(id: string): Ride {
    this.modelCalls++;
    return this.all.find((ride) => ride.id === id) ?? { id, name: `Ride ${id}` };
  }
}

export class RidesIndexRoute extends Route {
  @service declare rides: Rides;
  queryParams = { sort: { refreshModel: false } };

  model(): Ride[] {
    return this.rides.all;
  }
}

export class RidesIndexController extends Controller {
  queryParams = ['sort'];
  @tracked sort = 'date';
}

export class RideRoute extends Route {
  @service declare rides: Rides;

  model({ id }: { id: string }): Ride {
    return this.rides.find(id);
  }
}

// A guard: not signed in, so it goes to login instead.
export class SecretRoute extends Route {
  @service declare router: RouterService;

  beforeModel(): void {
    this.router.transitionTo('login');
  }
}

export class IndexTemplate extends Component {
  @service declare router: RouterService;
  @tracked count = 0;

  plus = (): void => {
    this.count++;
  };
  rides = (): void => {
    this.router.transitionTo('rides');
  };
  secret = (): void => {
    this.router.transitionTo('secret');
  };

  <template>
    <actionBar title='Home' />
    <stackLayout>
      <label id='count' text='Count: {{this.count}}' />
      <button id='plus' {{on 'tap' this.plus}}>+1</button>
      <button id='open-rides' {{on 'tap' this.rides}}>Rides</button>
      <button id='open-secret' {{on 'tap' this.secret}}>Secret</button>
    </stackLayout>
  </template>
}

export class RidesTemplate extends Component<{ Args: { model: Ride[]; controller: RidesIndexController } }> {
  @service declare router: RouterService;

  open = (ride: Ride): void => {
    this.router.transitionTo('rides.ride', ride.id);
  };

  <template>
    <actionBar title='Rides' />
    <stackLayout>
      <label id='sort' text='Sorted by {{@controller.sort}}' />
      {{#each @model as |ride|}}
        <button class='ride' {{on 'tap' (fn this.open ride)}}>{{ride.name}}</button>
      {{/each}}
    </stackLayout>
  </template>
}

export class RideTemplate extends Component<{ Args: { model: Ride } }> {
  @service declare router: RouterService;

  next = (): void => {
    this.router.transitionTo('rides.ride', String(Number(this.args.model.id) + 1));
  };

  <template>
    <actionBar title={{@model.name}} />
    <stackLayout>
      <label id='name' text={{@model.name}} />
      <button id='next' {{on 'tap' this.next}}>Next ride</button>
    </stackLayout>
  </template>
}

export const LoginTemplate = <template>
  <actionBar title='Sign in' />
  <label id='login' text='Sign in first' />
</template>;

// Not a route: a modal the navigator shows over any screen.
export const NoteModal = <template><label id='note' text='A note' /></template>;

import { fn } from '@ember/helper';

export const modules = {
  './router.ts': { default: Router },
  './services/rides.ts': { default: Rides },
  './routes/rides/index.ts': { default: RidesIndexRoute },
  './controllers/rides/index.ts': { default: RidesIndexController },
  './routes/rides/ride.ts': { default: RideRoute },
  './routes/secret.ts': { default: SecretRoute },
  './templates/index.gts': { default: IndexTemplate },
  './templates/rides/index.gts': { default: RidesTemplate },
  './templates/rides/ride.gts': { default: RideTemplate },
  './templates/login.gts': { default: LoginTemplate },
};
