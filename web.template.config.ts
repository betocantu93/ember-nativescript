// The template app in a browser, from this repository's source: `pnpm web:template`. An app made from the template
// uses its own vite.web.config.mts with emberWebConfig() from the package instead.
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

import { emberWebConfig } from './src/vite-web.ts';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(
  emberWebConfig({
    root: here('template/'),
    resolve: {
      alias: [
        { find: /^ember-nativescript\/web$/, replacement: here('src/web.ts') },
        { find: /^ember-nativescript$/, replacement: here('src/index.ts') },
      ],
    },
    server: { fs: { allow: [here('.')] } },
  }),
);
