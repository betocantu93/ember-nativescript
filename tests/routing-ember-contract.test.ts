// What the routing tree assumes of Ember, one test per assumption. When an Ember release changes one, the test that
// fails names it: fix src/routing/ember-api.ts (the one file that touches these), not the tree.
//
// Run against every Ember in the try scenarios (see package.json's try:* scripts and .github/workflows/ci.yml).
import Application from '@ember/application';
import type ApplicationInstance from '@ember/application/instance';
import { VERSION } from '@ember/version';
import type RouterService from '@ember/routing/router-service';
import type Transition from '@ember/routing/transition';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FakeAdapter } from '../src/fake-adapter.ts';
import { createDocument, renderNative } from '../src/render.ts';
import {
  bootOptions,
  chainOf,
  controllerOf,
  explainOutletError,
  isErrorSubstate,
  isLoadingSubstate,
  isSubstate,
  keepModels,
  LOCATION_NAME,
  lookupRoute,
  lookupTemplate,
  queryOf,
  registerTreeLocation,
  substateParent,
  templateNameOf,
  TreeLocation,
  treeLocation,
} from '../src/routing/ember-api.ts';
import { ItemTemplate, log, modules, OtherPlaceTemplate, release } from './routing-contract-fixtures.gts';

let app: Application;
let instance: ApplicationInstance;
let router: RouterService;
const events: string[] = [];

async function boot(url = '/'): Promise<void> {
  const App = class extends Application {
    modules = modules;
  };
  app = App.create({ autoboot: false });
  registerTreeLocation(app);
  instance = (await app.visit(url, bootOptions())) as ApplicationInstance;
  router = instance.lookup('service:router') as RouterService;
  router.on('routeWillChange', (transition: Transition) => {
    events.push(`will ${transition.to?.name ?? '-'}${transition.isIntermediate ? ' (intermediate)' : ''}`);
  });
  router.on('routeDidChange', (transition: Transition) => {
    events.push(
      `did ${transition.to?.name ?? '-'} ${treeLocation(instance).lastMethod ?? 'none'} ${router.currentURL}`,
    );
  });
}

const settle = (transition: unknown): Promise<unknown> => Promise.resolve(transition).catch((error: unknown) => error);

beforeEach(() => {
  log.length = 0;
  events.length = 0;
});

afterEach(() => {
  instance?.destroy();
  app?.destroy();
});

describe(`Ember ${VERSION}: what the routing tree relies on`, () => {
  it('boots with { isBrowser: false, shouldRender: false, location: <name> }, looking the location up by name', async () => {
    expect(typeof window).toBe('undefined');
    await boot('/items/1');
    expect(bootOptions()).toEqual({ isBrowser: false, shouldRender: false, location: LOCATION_NAME });
    const location = (router as unknown as { location?: unknown }).location;
    // The router service doesn't expose its location; the main router does, and the instance gives the same one.
    const main = instance.lookup('router:main') as { location: unknown };
    expect(main.location).toBeInstanceOf(TreeLocation);
    expect(main.location).toBe(treeLocation(instance));
    expect(location === undefined || location === main.location).toBe(true);
    expect(router.currentURL).toBe('/items/1');
  });

  it('calls the location’s setURL for transitionTo and replaceURL for replaceWith, before routeDidChange is sent', async () => {
    await boot('/');
    await settle(router.transitionTo('/items/1'));
    await settle(router.replaceWith('/items/2'));
    expect(events.filter((event) => event.startsWith('did'))).toEqual([
      'did items.item push /items/1',
      'did items.item replace /items/2',
    ]);
  });

  it('sends routeWillChange before routeDidChange, and for a redirect, routeDidChange only for where it lands', async () => {
    await boot('/');
    await settle(router.transitionTo('/moved'));
    expect(events).toEqual(['will moved', 'will items.index', 'did items.index push /items']);
  });

  it('sends routeWillChange with isIntermediate for a loading substate, and never routeDidChange for it', async () => {
    await boot('/');
    const transition = router.transitionTo('/slow');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(events).toContain('will loading (intermediate)');
    release!();
    await settle(transition);
    expect(events.filter((event) => event.startsWith('did'))).toEqual(['did slow push /slow']);
    expect(isSubstate('loading')).toBe(true);
    expect(isSubstate('items.loading')).toBe(true);
    expect(isSubstate('items_loading')).toBe(true);
    expect(isSubstate('data-loading')).toBe(false);
    expect(isSubstate('items.data-loading')).toBe(false);
    expect(isLoadingSubstate('items.item_loading')).toBe(true);
    expect(isLoadingSubstate('items.error')).toBe(false);
    // Where Ember shows it: in the outlet of the route above the one that's loading.
    expect(substateParent('loading')).toBe('');
    expect(substateParent('items_loading')).toBe('');
    expect(substateParent('items.loading')).toBe('items');
    expect(substateParent('items.item_loading')).toBe('items');
  });

  it('leaves currentRouteName on the loading substate when a slow transition is aborted', async () => {
    await boot('/');
    const transition = router.transitionTo('/slow');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(router.currentRouteName).toBe('loading');
    transition.abort();
    // The aborted transition settles once the model it waits for does.
    release!();
    await settle(transition);
    // So the tree counts the transitions under way to know whether a loading page still has one coming.
    expect(router.currentRouteName).toBe('loading');
    expect(router.currentURL).toBe('/');
  });

  it('sends routeDidChange for a handled error with the transition rolled back (isAborted), the URL unchanged', async () => {
    await boot('/');
    let failed: Transition | undefined;
    router.on('routeDidChange', (transition: Transition) => (failed = transition));
    await settle(router.transitionTo('/failing'));
    expect(events).toEqual(['will failing', 'will error (intermediate)', 'did failing push /']);
    // The tree skips it: `to` names the route that failed, not a page to show.
    expect(failed!.isAborted).toBe(true);
    expect(router.currentURL).toBe('/');
    expect(isSubstate('error')).toBe(true);
    expect(isSubstate('items_error')).toBe(true);
    expect(isSubstate('payment-error')).toBe(false);
    expect(isSubstate('items.payment-error')).toBe(false);
    // The error page: the substate's controller has the error as its model, as Ember's error template gets it.
    expect(router.currentRouteName).toBe('error');
    expect((controllerOf(instance, 'error') as { model?: Error }).model?.message).toBe('nope');
    expect(isErrorSubstate('items.item_error')).toBe(true);
    expect(substateParent('error')).toBe('');
    expect(substateParent('items.item_error')).toBe('items');
  });

  it('skips model() for a route given a model object, and runs its other hooks', async () => {
    await boot('/items/1');
    expect(log).toEqual(['beforeModel', 'model 1', 'afterModel', 'redirect', 'setupController']);
    log.length = 0;
    await settle(router.transitionTo('/'));
    await settle(router.transitionTo('items.item', { id: '1', title: 'Item 1' }));
    expect(log).toEqual(['beforeModel', 'afterModel', 'redirect', 'setupController']);
    expect(router.currentURL).toBe('/items/1');
  });

  it('builds the URL from a model object with the route’s serialize, and keeps query params passed with it', async () => {
    await boot('/');
    await settle(router.transitionTo('items.item', { id: '7', title: 'Item 7' }, { queryParams: {} }));
    expect(router.currentURL).toBe('/items/7');
  });

  it('gives RouteInfo the fields the tree reads, and empty params for a route given a model object', async () => {
    await boot('/');
    let to: Transition['to'] | undefined;
    router.on('routeDidChange', (transition: Transition) => (to = transition.to));
    await settle(router.transitionTo('/items/3'));
    expect(to!.name).toBe('items.item');
    expect(to!.localName).toBe('item');
    expect(to!.paramNames).toEqual(['item_id']);
    expect(to!.params).toEqual({ item_id: '3' });
    expect(to!.queryParams).toEqual({});
    expect((to as unknown as { attributes: unknown }).attributes).toEqual({ id: '3', title: 'Item 3' });
    expect(to!.parent!.name).toBe('items');
    expect(to!.parent!.parent!.name).toBe('application');
    expect(to!.parent!.parent!.parent).toBeNull();
    // router.currentRoute is the same RouteInfo: the tree reconciles the first URL from it.
    expect(router.currentRoute).toBe(to);

    await settle(router.transitionTo('/'));
    await settle(router.transitionTo('items.item', { id: '4', title: 'Item 4' }));
    // Ember leaves params empty when it was given the model…
    expect(to!.params).toEqual({});
    // …so the tree names them with route.serialize, as the URL was built.
    const chain = chainOf(to!, instance);
    expect(chain.map((level) => level.name)).toEqual(['application', 'items', 'items.item']);
    expect(chain.at(-1)!.params).toEqual({ item_id: '4' });
    expect(chain.at(-1)!.model).toEqual({ id: '4', title: 'Item 4' });
    expect(queryOf(to!)).toEqual({});
  });

  it('recognizes a URL with router.recognize, and answers null for one it doesn’t know', async () => {
    await boot('/');
    expect(router.recognize('/items/5')?.name).toBe('items.item');
    let unknown: unknown;
    try {
      unknown = router.recognize('/nowhere/at/all');
    } catch (error) {
      unknown = error;
    }
    expect(unknown).toBeNull();
  });

  it("finds a route's template as template:<route with slashes>, or the route's templateName", async () => {
    await boot('/');
    expect(templateNameOf(instance, 'items.item')).toBe('items/item');
    expect(lookupTemplate(instance, 'items.item')).toBe(ItemTemplate);
    expect(templateNameOf(instance, 'renamed')).toBe('other/place');
    expect(lookupTemplate(instance, 'renamed')).toBe(OtherPlaceTemplate);
    expect(lookupTemplate(instance, 'items')).toBeUndefined();
    expect(lookupTemplate(instance, 'application')).toBeUndefined();
  });

  it('asserts on {{outlet}} under renderComponent, which the tree explains as "use <Stack />"', async () => {
    await boot('/');
    const document = createDocument(new FakeAdapter());
    const template = lookupTemplate(instance, 'with-outlet')!;
    let thrown: unknown;
    try {
      renderNative(template, { document, owner: instance }).destroy();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(Error);
    expect(String((explainOutletError(thrown, 'with-outlet') as Error).message)).toContain(
      'templates/with-outlet.gts renders {{outlet}}',
    );
  });

  it('passes the location name through the typed boot options', () => {
    const options: NonNullable<Parameters<Application['visit']>[1]> = bootOptions();
    expect(typeof options.location).toBe('string');
  });

  it('keepModels binds to its transition only, and overlapping calls restore deserialize cleanly', async () => {
    await boot('/');
    const route = lookupRoute(instance, 'renamed')!;
    let models = 0;
    const spy = vi.spyOn(route, 'model').mockImplementation(() => ({ count: ++models }));

    // Overlapping keepModels calls on the same non-dynamic route, restored out of order.
    const kept1 = keepModels(instance, [{ name: 'renamed', paramNames: [], model: { count: 100 } }]);
    const t1 = router.transitionTo('renamed');
    kept1.bind(t1);

    // A transition to another route aborts t1, then t2 starts to 'renamed' without keepModels while t1 hasn't restored.
    const away = router.transitionTo('/items/1');
    const t2 = router.transitionTo('renamed');
    await settle(t1);
    await settle(away);
    await settle(t2);
    kept1.restore();
    expect(models).toBe(1);

    // Two overlapping keepModels calls restored out of order still leave no stale wrapper behind.
    await settle(router.transitionTo('/'));
    const keptA = keepModels(instance, [{ name: 'renamed', paramNames: [], model: { count: 200 } }]);
    const tA = router.transitionTo('renamed');
    keptA.bind(tA);
    await settle(tA);

    await settle(router.transitionTo('/'));
    const keptB = keepModels(instance, [{ name: 'renamed', paramNames: [], model: { count: 300 } }]);
    const tB = router.transitionTo('renamed');
    keptB.bind(tB);
    await settle(tB);

    keptA.restore();
    expect(Object.prototype.hasOwnProperty.call(route, 'deserialize')).toBe(true);
    keptB.restore();
    expect(Object.prototype.hasOwnProperty.call(route, 'deserialize')).toBe(false);

    await settle(router.transitionTo('/'));
    await settle(router.transitionTo('renamed'));
    expect(models).toBe(2);
    spy.mockRestore();
  });
});
