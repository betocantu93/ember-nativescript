// A frame of its own inside a screen: each tab of a TabView keeps its own stack of screens, as with NativeScript-Vue's
// <Frame> in a tab.
//
//   <tabView>
//     <tabViewItem title='Feed'><NativeFrame @main={{Feed}} /></tabViewItem>
//     <tabViewItem title='Contacts'><NativeFrame @main={{Contacts}} /></tabViewItem>
//   </tabView>
//
// Screens in it get this frame's navigator as @nav; `@service navigator` stays the app's. Destroying the frame
// destroys its screens.
import Component from '@glimmer/component';
import { registerDestructor } from '@ember/destroyable';
import { getOwner } from '@ember/owner';
import type { Frame } from '@nativescript/core';

import type { NativeElement } from '../src/dom.ts';
import { modifier } from '../src/modifier.ts';
import { Navigator } from '../src/navigator.ts';
import type { NativeElementFor } from '../types/glint.d.ts';

interface Signature {
  Args: {
    main: object;
    args?: Record<string, unknown>;
    /** The first screen's name, for `navigator.current`. */
    name?: string;
    /** Gets this frame's navigator, to move between its screens from outside them. */
    onNavigator?: (navigator: Navigator) => void;
  };
  Element: NativeElementFor<'frame', Frame>;
}

export default class NativeFrame extends Component<Signature> {
  navigator?: Navigator;

  constructor(owner: object, args: Signature['Args']) {
    super(owner as never, args);
    registerDestructor(this, () => this.navigator?.destroy());
  }

  start = modifier<[]>((element) => {
    if (this.navigator) return;
    const native = element as unknown as NativeElement;
    const host = native.view === undefined ? null : native.ownerDocument.adapter.frameHost?.(native.view);
    if (!host) throw new Error(`[ember-nativescript] <${native.localName}> isn't a frame, so it can't show screens.`);

    const navigator = (this.navigator = new Navigator(native.ownerDocument, host, getOwner(this) ?? {}));
    navigator.navigate(this.args.main, { args: this.args.args, name: this.args.name ?? 'main', animated: false });
    this.args.onNavigator?.(navigator);
  });

  <template><frame ...attributes {{this.start}} /></template>
}
