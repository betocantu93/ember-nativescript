// The routing showcase (examples/routing-showcase: the routing tree's cases, with an inspector) in a browser, from this
// repository's source: `pnpm web:showcase`. `pnpm build:showcase` builds it into the docs (docs/public/showcase), where
// the routing guide's frames open it at each case's URL.
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

import { emberWebConfig } from './src/vite-web.ts';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(({ command }) =>
  emberWebConfig({
    root: here('examples/routing-showcase/'),
    // Relative: the build works from the docs' /ember-nativescript/showcase/ as from anywhere else.
    base: command === 'build' ? './' : '/',
    resolve: {
      alias: [
        { find: /^ember-nativescript\/routing\/web$/, replacement: here('src/routing/web.ts') },
        { find: /^ember-nativescript\/routing$/, replacement: here('src/routing/index.ts') },
        { find: /^ember-nativescript$/, replacement: here('src/index.ts') },
      ],
    },
    server: { fs: { allow: [here('.')] } },
    // The package's source is outside this root: without this, two copies of Ember's modules (see web.routed.config).
    optimizeDeps: { noDiscovery: true, include: [] },
    build: { outDir: here('docs/public/showcase'), emptyOutDir: true },
  }),
);
