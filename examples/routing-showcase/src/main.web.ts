// The routing showcase in a browser, next to an inspector: the URL, the router's route, the tree of stacks and tabs,
// the history and the fetch counter. `pnpm web:showcase`. The app's URLs are in the hash (index.html#/projects/3), so a
// static host serves a reload or a link; scripts/routing-showcase-check.mjs drives it with Playwright.
import './app/app.css';
import './inspector.css';

import { createWebTreeApplication, hashHistory } from 'ember-nativescript/routing/web';

import { modules } from './app/modules.ts';
import { mountInspector } from './inspector.ts';

// In the docs' frames (?embed): a smaller phone.
if (new URLSearchParams(location.search).has('embed')) document.body.classList.add('embed');

const ready = createWebTreeApplication({ modules, into: '#phone', history: hashHistory() });
// For the browser check and the inspector: the router and the tree, from outside.
(globalThis as { routingShowcase?: unknown }).routingShowcase = ready;
void ready.then((tree) => mountInspector(tree, document.querySelector('#inspector')!));
