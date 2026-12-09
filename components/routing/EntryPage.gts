// The page of one entry of the routing tree: its route's template with the entry's own @model, @query and @nav (and
// the route's @controller, which Ember keeps one of per route). While the entry is a placeholder (restored from
// history, its model not loaded yet), the app's loading template, if it has one.
import type { TOC } from '@ember/component/template-only';
import type { ComponentLike } from '@glint/template';

import type { TreeEntry } from '../../src/routing/tree.ts';

type RoutePage = ComponentLike<{
  Args: { model?: unknown; controller?: unknown; query?: unknown; nav?: unknown; message?: string };
}>;

interface Signature {
  Args: {
    entry: TreeEntry;
    page: object;
    controller?: unknown;
    nav: unknown;
    message?: string;
    loading?: object;
  };
}

const EntryPage: TOC<Signature> = <template>
  {{#if @entry.ready}}
    {{#let (as @page) as |Page|}}
      <Page
        @model={{@entry.model}}
        @controller={{@controller}}
        @query={{@entry.query}}
        @nav={{@nav}}
        @message={{@message}}
      />
    {{/let}}
  {{else if @loading}}
    {{#let (as @loading) as |Loading|}}
      <Loading />
    {{/let}}
  {{/if}}
</template>;

// Glint can't know what a route template takes; at runtime, the args a template doesn't use are ignored.
function as(component: object): RoutePage {
  return component as RoutePage;
}

export default EntryPage;
