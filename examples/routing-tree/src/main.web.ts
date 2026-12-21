// The routing tree spike in a browser: the app of tests/routing-fixtures.gts (stacks in stacks, tabs, a modal
// route), with the tree's snapshot in each history entry. `pnpm web:routing`; scripts/routing-browser-check.mjs drives
// it with Playwright (reload in a nested stack, back and forward, a link from outside).
import '../../../template/src/app.css';
import { createWebTreeApplication } from 'ember-nativescript/routing/web';

import { ErrorTemplate, modules, PostLinksTemplate } from '../../../tests/routing-fixtures.gts';

// A post's page has links, and a failed transition shows the error page: scripts/routing-browser-check.mjs checks them
// as the browser sees them.
const ready = createWebTreeApplication({
  modules: {
    ...modules,
    './templates/app/feed/post.gts': { default: PostLinksTemplate },
    './templates/error.gts': { default: ErrorTemplate },
  },
});
// For the browser check: the router and the tree, from outside.
(globalThis as { routingTree?: unknown }).routingTree = ready;
