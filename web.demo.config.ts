// The demo's screens (components/) in a browser, from this repository's source: `pnpm web:demo`.
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

import { emberWebConfig } from './src/vite-web.ts';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(
  emberWebConfig({
    root: here('demo/'),
    resolve: { alias: [{ find: /^ember-nativescript\/web$/, replacement: here('src/web.ts') }] },
    server: { fs: { allow: [here('.')] } },
  }),
);
