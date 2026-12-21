// Every piece of Ember the routing tree relies on, in one file. Each is public API or an Ember convention that the
// rest of the code would otherwise read in several places; tests/routing-ember-contract.test.ts asserts each one, so an
// Ember release that changes it fails there, by name, rather than somewhere in the tree.
//
// What is used, and how sure it is:
//
// - Booting without a renderer: `app.visit(url, { isBrowser: false, shouldRender: false, location })` (public, as
//   FastBoot does). `location` is a name, looked up as `location:<name>`.
// - A custom location: a subclass of NoneLocation (public class, `@ember/routing/none-location`). The router calls its
//   `setURL` for a push and its `replaceURL`, when it has one, for a replace (`transitionTo` / `replaceWith`), queued in
//   the run loop before `routeDidChange` is sent. That order is what lets the tree read which one it was.
// - `routeWillChange` / `routeDidChange` on the router service (public). Loading substates send `routeWillChange` with
//   `isIntermediate` and never `routeDidChange`.
// - RouteInfo fields (public): `name`, `params`, `paramNames`, `queryParams`, `parent`, and `attributes` on the
//   RouteInfoWithAttributes of `routeDidChange`'s `transition.to`. A route given a model object (transitionTo with a
//   model) has empty `params`: they come from `route.serialize(model, paramNames)` (public), as Ember builds the URL.
// - `transitionTo(name, ...models)` with model objects skips those routes' `model()` and runs their other hooks
//   (public, documented).
// - Templates: `template:<templateName or the route name with slashes>` from the owner, as Ember's own outlet does.
//   This is the convention-level part: it is how a route's template is found, not a documented lookup.
// - `route.controller` (public field once the route is set up).
// - A route's `presentation = 'modal'` field is this library's own convention, read here.

import type Application from '@ember/application';
import type ApplicationInstance from '@ember/application/instance';
import NoneLocation from '@ember/routing/none-location';
import type Route from '@ember/routing/route';
import type RouteInfo from '@ember/routing/route-info';
import type { RouteInfoWithAttributes } from '@ember/routing/route-info';

/** How the router changed the URL for the transition that just finished. */
export type UrlMethod = 'push' | 'replace';

/**
 * The location the tree boots the router with: NoneLocation (there is no URL bar on a phone, and on the web the tree
 * keeps `history` itself), which also says whether the router pushed or replaced the URL.
 */
export class TreeLocation extends NoneLocation {
  /** `push` for transitionTo, `replace` for replaceWith; reset when a transition starts. */
  lastMethod: UrlMethod | undefined;

  setURL(path: string): void {
    this.lastMethod = 'push';
    super.setURL(path);
  }

  replaceURL(path: string): void {
    this.lastMethod = 'replace';
    (this as unknown as { path: string }).path = path;
  }
}

export const LOCATION_NAME = 'ember-nativescript-tree';

/** Registers the tree's location on the Application, before it boots. */
export function registerTreeLocation(app: Application): void {
  if (!app.hasRegistration(`location:${LOCATION_NAME}`)) app.register(`location:${LOCATION_NAME}`, TreeLocation);
}

type BootOptions = NonNullable<Parameters<Application['visit']>[1]>;

/** What `app.visit` gets: the router runs, Ember's renderer doesn't, and the URL is the tree's to keep. */
export function bootOptions(): BootOptions {
  return { isBrowser: false, shouldRender: false, location: LOCATION_NAME } as BootOptions;
}

export function treeLocation(instance: ApplicationInstance): TreeLocation {
  const location = instance.lookup(`location:${LOCATION_NAME}`);
  assert(
    location instanceof TreeLocation,
    `location:${LOCATION_NAME} isn't the tree's location: boot with bootOptions() after registerTreeLocation().`,
  );
  return location;
}

/** One route of a chain, as the tree keeps it. */
export interface Level {
  name: string;
  paramNames: string[];
  params: Record<string, string | undefined>;
  /** The route's resolved model (`attributes`), passed back to transitionTo to skip `model()`. */
  model?: unknown;
}

/** The routes of a transition's destination, from `application` to the leaf. */
export function chainOf(to: RouteInfo | RouteInfoWithAttributes, owner?: ApplicationInstance): Level[] {
  const chain: Level[] = [];
  for (let info: RouteInfo | null = to; info; info = info.parent) {
    assert(typeof info.name === 'string', 'RouteInfo.name is no longer a string.');
    assert(Array.isArray(info.paramNames), `RouteInfo.paramNames of '${info.name}' is no longer an array.`);
    assert(info.params !== null && typeof info.params === 'object', `RouteInfo.params of '${info.name}' is missing.`);
    const level: Level = {
      name: info.name,
      paramNames: [...info.paramNames],
      params: { ...(info.params as Level['params']) },
    };
    if ('attributes' in info) level.model = (info as RouteInfoWithAttributes).attributes;
    if (owner && level.paramNames.some((name) => level.params[name] === undefined)) {
      level.params = paramsFromModel(owner, level);
    }
    chain.unshift(level);
  }
  assert(chain.length > 0, 'A transition reached no route.');
  return chain;
}

// The params of a route the router was given a model for, serialized as its URL was.
function paramsFromModel(owner: ApplicationInstance, level: Level): Level['params'] {
  const route = lookupRoute(owner, level.name) as
    { serialize?: (model: unknown, params: string[]) => Record<string, unknown> | undefined } | undefined;
  assert(typeof route?.serialize === 'function', `route:${level.name} has no serialize() to name its params with.`);
  const serialized = route.serialize(level.model, level.paramNames) ?? {};
  const params: Level['params'] = {};
  for (const name of level.paramNames) {
    const value = serialized[name];
    params[name] = value === undefined || value === null ? undefined : String(value);
  }
  return params;
}

/** The leaf's query params. */
export function queryOf(to: RouteInfo): Record<string, unknown> {
  const query = to.queryParams as Record<string, unknown> | undefined;
  assert(query !== null && typeof query === 'object', `RouteInfo.queryParams of '${to.name}' is missing.`);
  return { ...query };
}

/** Whether a route name is a loading or error substate, which the tree doesn't show as a page of its own. */
export const isSubstate = (name: string): boolean => /(^|[._])(loading|error)$/.test(name);

/** Whether a route name is an error substate: `error`, `todos.error`, `todos.todo_error`. */
export const isErrorSubstate = (name: string): boolean => /(^|[._])error$/.test(name);

/** Whether a route name is a loading substate: `loading`, `todos.loading`, `todos.todo_loading`. */
export const isLoadingSubstate = (name: string): boolean => /(^|[._])loading$/.test(name);

/**
 * The route in whose outlet Ember shows a loading or error substate: `todos` for `todos.error` and `todos.todo_error`,
 * the application (`''`) for `error` and `todos_error`.
 */
export function substateParent(name: string): string {
  const dotted = /\.(loading|error)$/.exec(name);
  if (dotted) return name.slice(0, dotted.index);
  const sibling = /_(loading|error)$/.exec(name);
  if (!sibling) return '';
  const base = name.slice(0, sibling.index);
  return base.includes('.') ? base.slice(0, base.lastIndexOf('.')) : '';
}

export function lookupRoute(owner: ApplicationInstance, name: string): Route | undefined {
  return owner.lookup(`route:${name}`) as Route | undefined;
}

interface DeserializeEntry {
  transition: unknown;
  binding: boolean;
  model: unknown;
}

interface DeserializeRecord {
  original: (params: unknown, transition: unknown) => unknown;
  hasOwn: boolean;
  entries: DeserializeEntry[];
}

const deserializeRecords = new WeakMap<object, DeserializeRecord>();

export interface KeptModels {
  bind(transition: unknown): void;
  restore(): void;
}

/**
 * Has the routes without dynamic segments among `levels` (an index, a tab's list) hand back the model their page kept,
 * for the transition returned right after this call and bound with `bind(transition)`, instead of running `model()`
 * again. Concurrent or redirected transitions still run the route's original `deserialize`, and overlapping calls
 * restore in any order without leaving a stale wrapper behind.
 */
export function keepModels(
  owner: ApplicationInstance,
  levels: ReadonlyArray<{ name: string; paramNames?: string[]; model?: unknown }>,
): KeptModels {
  const created: Array<{ route: Record<string, unknown>; record: DeserializeRecord; entry: DeserializeEntry }> = [];
  for (const level of levels) {
    if (level.paramNames?.length || level.model === undefined) continue;
    const route = lookupRoute(owner, level.name) as
      (Record<string, unknown> & { deserialize?: (params: unknown, transition: unknown) => unknown }) | undefined;
    if (!route) continue;
    assert(typeof route.deserialize === 'function', `route:${level.name} has no deserialize() to give its model.`);
    let record = deserializeRecords.get(route);
    if (!record) {
      record = {
        original: route.deserialize,
        hasOwn: Object.prototype.hasOwnProperty.call(route, 'deserialize'),
        entries: [],
      };
      deserializeRecords.set(route, record);
      const active = record;
      route.deserialize = function (this: unknown, params: unknown, transition: unknown): unknown {
        const hit = active.entries.find(
          (entry) => (transition !== undefined && entry.transition === transition) || entry.binding,
        );
        if (hit) return hit.model;
        return active.original.call(this, params, transition);
      };
    }
    const entry: DeserializeEntry = { transition: undefined, binding: true, model: level.model };
    record.entries.push(entry);
    created.push({ route, record, entry });
  }
  let restored = false;
  return {
    bind(transition: unknown): void {
      for (const item of created) {
        item.entry.transition = transition;
        item.entry.binding = false;
      }
    },
    restore(): void {
      if (restored) return;
      restored = true;
      for (const { route, record, entry } of created) {
        entry.binding = false;
        const index = record.entries.indexOf(entry);
        if (index !== -1) record.entries.splice(index, 1);
        if (record.entries.length === 0) {
          deserializeRecords.delete(route);
          if (record.hasOwn) route.deserialize = record.original;
          else delete route.deserialize;
        }
      }
    },
  };
}

/** The name a route's template is registered under: `templateName`, or the route's name with slashes. */
export function templateNameOf(owner: ApplicationInstance, name: string): string {
  const route = lookupRoute(owner, name);
  const templateName = (route as { templateName?: string | null } | undefined)?.templateName;
  return templateName ?? name.replace(/\./g, '/');
}

/** The route's template (a component, from a .gts file), or undefined when it has none. */
export function lookupTemplate(owner: ApplicationInstance, name: string): object | undefined {
  const template = owner.lookup(`template:${templateNameOf(owner, name)}`);
  if (template === undefined || template === null) return undefined;
  assert(
    typeof template === 'object' || typeof template === 'function',
    `template:${templateNameOf(owner, name)} isn't a component.`,
  );
  return template as object;
}

export function controllerOf(owner: ApplicationInstance, name: string): unknown {
  return (lookupRoute(owner, name) as { controller?: unknown } | undefined)?.controller;
}

/** How the route's page is shown: `modal` when the route class says `presentation = 'modal'`. */
export function presentationOf(owner: ApplicationInstance, name: string): 'card' | 'modal' {
  const presentation = (lookupRoute(owner, name) as { presentation?: unknown } | undefined)?.presentation;
  return presentation === 'modal' ? 'modal' : 'card';
}

/**
 * Ember asserts when `{{outlet}}` renders outside its own renderer. The tree renders route templates with
 * `renderComponent`, so an outlet there means the template wants a navigator instead.
 */
export function explainOutletError(error: unknown, template: string): unknown {
  const message = error instanceof Error ? error.message : String(error);
  if (/outlet/i.test(message)) {
    return new Error(
      `[ember-nativescript] templates/${template}.gts renders {{outlet}}: in the routing tree a parent route's ` +
        `template renders <Stack /> or <Tabs /> where its children go. (${message})`,
    );
  }
  return error;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`[ember-nativescript] ${message}`);
}
