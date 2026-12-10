import type { Theme } from 'vitepress';
import DefaultTheme from 'vitepress/theme';

import ShowcaseFrame from './ShowcaseFrame.vue';
import './custom.css';

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    // <ShowcaseFrame url="/projects/3/board" /> in a page: the routing showcase, live, at that URL.
    app.component('ShowcaseFrame', ShowcaseFrame);
  },
} satisfies Theme;
