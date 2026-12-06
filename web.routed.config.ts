// The routed example (examples/routed: the full Ember Application, opt-in) in a browser, from this repository's
// source: `pnpm web:routed`.
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

import { emberWebConfig } from './src/vite-web.ts';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(
  emberWebConfig({
    root: here('examples/routed/'),
    resolve: {
      alias: [
        { find: /^ember-nativescript\/application$/, replacement: here('src/application-entry.ts') },
        { find: /^ember-nativescript\/web$/, replacement: here('src/web.ts') },
        { find: /^ember-nativescript$/, replacement: here('src/index.ts') },
      ],
    },
    server: { fs: { allow: [here('.')] } },
    // The package's source is outside this root, so without this Vite serves Ember's modules to it under another URL
    // (a `?v=` hash) than to the example's own files: two copies of the router, and Ember's `instanceof` checks fail.
    optimizeDeps: { noDiscovery: true, include: [] },
  }),
);
