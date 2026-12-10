// Where a layout route's child routes go, as a stack of pages: in place of {{outlet}}, in a route template.
//
//   {{! templates/projects/project.gts }}
//   <Stack />
//
// Each child route the router goes to is a page pushed in this stack, with its own action bar; the page holding the
// stack hides its own. Back pops this stack first; at its root, back leaves this page.
import type { TOC } from '@ember/component/template-only';
import type { Frame } from '@nativescript/core';

import type { NativeElement } from '../../src/dom.ts';
import { modifier } from '../../src/modifier.ts';
import { NavigationController } from '../../src/routing/controller.ts';
import type { NativeElementFor } from '../../types/glint.d.ts';

const attach = modifier<[]>((element) => {
  const native = element as unknown as NativeElement;
  return NavigationController.for(native.ownerDocument).attachStack(native);
});

const Stack: TOC<{ Element: NativeElementFor<'frame', Frame> }> = <template>
  <frame ...attributes {{attach}} />
</template>;

export default Stack;
