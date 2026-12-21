// Where a layout route's child routes go, as tabs: one tab per child route, each with a stack of its own.
//
//   {{! templates/main.gts }}
//   <Tabs @tabs={{array (hash route='main.feed' title='Feed') (hash route='main.settings' title='Settings')}} />
//
// Tapping a tab takes the router to where that tab was, with its pages kept. A tab's route with no template of its own
// is a stack of its child routes; with one, that template is the tab's first page (or a layout, to nest further).
//
// A back at the root of a tab other than the first goes to the first tab (Android's back button, `@nav.back()`);
// `@backBehavior='none'` leaves the tabs' page instead. iOS's swipe is the Frame's own: it leaves the tabs' page.
import type { TOC } from '@ember/component/template-only';
import { capabilities, setModifierManager } from '@ember/modifier';
import type { ModifierLike } from '@glint/template';
import type { TabView } from '@nativescript/core';

import type { NativeElement } from '../../src/dom.ts';
import { NavigationController, type TabsHandle } from '../../src/routing/controller.ts';
import type { TabsBackBehavior } from '../../src/routing/tree.ts';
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
  handle: TabsHandle | undefined;
}

interface AttachArgs {
  positional: unknown[];
  named: { backBehavior?: TabsBackBehavior };
}

const routesOf = (tabs: readonly TabSpec[]): string[] => tabs.map((tab) => tab.route);
const sameRoutes = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((route, index) => route === b[index]);

const attach = setModifierManager(
  () => ({
    capabilities: capabilities('3.22'),
    createModifier: (): AttachState => ({ element: null, routes: [], handle: undefined }),
    installModifier(state: AttachState, element: Element, args: AttachArgs) {
      const [tabs] = args.positional as [readonly TabSpec[]];
      const routes = routesOf(tabs);
      state.element = element;
      state.routes = routes;
      const native = element as unknown as NativeElement;
      state.handle = NavigationController.for(native.ownerDocument).attachTabs(native, routes, {
        backBehavior: args.named.backBehavior,
      });
    },
    updateModifier(state: AttachState, args: AttachArgs) {
      const [tabs] = args.positional as [readonly TabSpec[]];
      const nextRoutes = routesOf(tabs);
      const options = { backBehavior: args.named.backBehavior };
      // Updating a tab's title or icon keeps the TabsNav and every tab's stack intact.
      if (sameRoutes(state.routes, nextRoutes)) {
        state.handle?.update(options);
        return;
      }
      state.handle?.detach();
      state.routes = nextRoutes;
      const native = state.element as unknown as NativeElement;
      state.handle = NavigationController.for(native.ownerDocument).attachTabs(native, nextRoutes, options);
    },
    destroyModifier(state: AttachState) {
      state.handle?.detach();
      state.handle = undefined;
    },
  }),
  {},
) as unknown as ModifierLike<{
  Element: Element;
  Args: { Positional: [tabs: readonly TabSpec[]]; Named: { backBehavior?: TabsBackBehavior } };
}>;

const Tabs: TOC<{
  Args: { tabs: readonly TabSpec[]; backBehavior?: TabsBackBehavior };
  Element: NativeElementFor<'tabView', TabView>;
}> = <template>
  <tabView ...attributes {{attach @tabs backBehavior=@backBehavior}}>
    {{#each @tabs key='route' as |tab|}}
      <tabViewItem title={{tab.title}} iconSource={{tab.iconSource}}>
        <frame />
      </tabViewItem>
    {{/each}}
  </tabView>
</template>;

export default Tabs;
