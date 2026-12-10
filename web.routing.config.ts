// The routing tree spike (examples/routing-tree) in a browser, from this repository's source: `pnpm web:routing`.
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

import { emberWebConfig } from './src/vite-web.ts';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(
  emberWebConfig({
    root: here('examples/routing-tree/'),
    resolve: {
      alias: [
        { find: /^ember-nativescript\/routing\/web$/, replacement: here('src/routing/web.ts') },
        { find: /^ember-nativescript$/, replacement: here('src/index.ts') },
      ],
    },
    server: { fs: { allow: [here('.')] } },
    // As web.routed.config.ts: one copy of Ember's modules for the example and the package's source.
    optimizeDeps: { noDiscovery: true, include: [] },
  }),
);
