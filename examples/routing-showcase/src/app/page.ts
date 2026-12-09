// What the routing tree passes a route's template: the entry's own model, query params and navigation.
import type { EntryNavigation } from 'ember-nativescript/routing';

export interface Page<Model = unknown> {
  Args: {
    model: Model;
    query: Record<string, string | undefined>;
    nav: EntryNavigation;
    controller?: unknown;
  };
}

export const eq = (a: unknown, b: unknown): boolean => a === b;
