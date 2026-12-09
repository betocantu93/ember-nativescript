// Where a layout route's child routes go, as tabs: one tab per child route, each with a stack of its own.
//
//   {{! templates/main.gts }}
//   <Tabs @tabs={{array (hash route='main.feed' title='Feed') (hash route='main.settings' title='Settings')}} />
//
// Tapping a tab takes the router to where that tab was, with its pages kept. A tab's route with no template of its own
// is a stack of its child routes; with one, that template is the tab's first page (or a layout, to nest further).
import type { TOC } from '@ember/component/template-only';
import type { TabView } from '@nativescript/core';

import type { NativeElement } from '../../src/dom.ts';
import { modifier } from '../../src/modifier.ts';
import { NavigationController } from '../../src/routing/controller.ts';
import type { NativeElementFor } from '../../types/glint.d.ts';

export interface TabSpec {
  /** The tab's route, a child of the layout's route: `main.feed`. */
  route: string;
  title: string;
  iconSource?: string;
}

const attach = modifier<[tabs: readonly TabSpec[]]>((element, [tabs]) => {
  const native = element as unknown as NativeElement;
  return NavigationController.for(native.ownerDocument).attachTabs(
    native,
    tabs.map((tab) => tab.route),
  );
});

const Tabs: TOC<{ Args: { tabs: readonly TabSpec[] }; Element: NativeElementFor<'tabView', TabView> }> = <template>
  <tabView ...attributes {{attach @tabs}}>
    {{#each @tabs as |tab|}}
      <tabViewItem title={{tab.title}} iconSource={{tab.iconSource}}>
        <frame />
      </tabViewItem>
    {{/each}}
  </tabView>
</template>;

export default Tabs;
