// Two tabs, each with its own frame: going to Details in the first tab leaves the second where it was.
import type { TOC } from '@ember/component/template-only';

import type { Navigator } from '../src/navigator.ts';
import Feed from './Feed.gts';
import Home from './Home.gts';
import NativeFrame from './NativeFrame.gts';

<template>
  <tabView id='tabs'>
    <tabViewItem title='Home'><NativeFrame id='home-frame' @main={{Home}} @name='home' /></tabViewItem>
    <tabViewItem title='Feed'><NativeFrame id='feed-frame' @main={{Feed}} @name='feed' /></tabViewItem>
  </tabView>
</template> satisfies TOC<{ Args: { nav: Navigator } }>;
