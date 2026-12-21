// Where a layout route's child routes go, as tabs: one tab per child route, each with a stack of its own.
//
//   {{! templates/main.gts }}
//   <Tabs @tabs={{array (hash route='main.feed' title='Feed') (hash route='main.settings' title='Settings')}} />
//
// Tapping a tab takes the router to where that tab was, with its pages kept. A tab's route with no template of its own
// is a stack of its child routes; with one, that template is the tab's first page (or a layout, to nest further).
import type { TOC } from '@ember/component/template-only';
import { capabilities, setModifierManager } from '@ember/modifier';
import type { ModifierLike } from '@glint/template';
import type { TabView } from '@nativescript/core';

import type { NativeElement } from '../../src/dom.ts';
import { NavigationController } from '../../src/routing/controller.ts';
import type { NativeElementFor } from '../../types/glint.d.ts';

export interface TabSpec {
  /** The tab's route, a child of the layout's route: `main.feed`. */
  route: string;
  title: string;
  iconSource?: string;
}

interface AttachState {
  element: Element | null;
  routes: string[];
  detach: (() => void) | undefined;
}

const routesOf = (tabs: readonly TabSpec[]): string[] => tabs.map((tab) => tab.route);
const sameRoutes = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((route, index) => route === b[index]);

const attach = setModifierManager(
  () => ({
    capabilities: capabilities('3.22'),
    createModifier: (): AttachState => ({ element: null, routes: [], detach: undefined }),
    installModifier(state: AttachState, element: Element, args: { positional: unknown[] }) {
      const [tabs] = args.positional as [readonly TabSpec[]];
      const routes = routesOf(tabs);
      state.element = element;
      state.routes = routes;
      const native = element as unknown as NativeElement;
      state.detach = NavigationController.for(native.ownerDocument).attachTabs(native, routes);
    },
    updateModifier(state: AttachState, args: { positional: unknown[] }) {
      const [tabs] = args.positional as [readonly TabSpec[]];
      const nextRoutes = routesOf(tabs);
      // Updating a tab's title or icon keeps the TabsNav and every tab's stack intact.
      if (sameRoutes(state.routes, nextRoutes)) return;
      state.detach?.();
      state.routes = nextRoutes;
      const native = state.element as unknown as NativeElement;
      state.detach = NavigationController.for(native.ownerDocument).attachTabs(native, nextRoutes);
    },
    destroyModifier(state: AttachState) {
      state.detach?.();
      state.detach = undefined;
    },
  }),
  {},
) as unknown as ModifierLike<{
  Element: Element;
  Args: { Positional: [tabs: readonly TabSpec[]]; Named: Record<string, never> };
}>;

const Tabs: TOC<{ Args: { tabs: readonly TabSpec[] }; Element: NativeElementFor<'tabView', TabView> }> = <template>
  <tabView ...attributes {{attach @tabs}}>
    {{#each @tabs key='route' as |tab|}}
      <tabViewItem title={{tab.title}} iconSource={{tab.iconSource}}>
        <frame />
      </tabViewItem>
    {{/each}}
  </tabView>
</template>;

export default Tabs;
