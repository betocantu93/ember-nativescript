import { fileURLToPath } from 'node:url';

import ember from 'vite-plugin-ember-gts';
import { defineConfig } from 'vitest/config';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// vite-plugin-ember-gts compiles the .gts components and decorators. The examples import the package by its name
// (tests/routing-showcase.test.ts runs examples/routing-showcase): from the source here. The package's main entry
// loads @nativescript/core: a test that needs it mocks it.
export default defineConfig({
  plugins: [ember()],
  resolve: {
    alias: [{ find: /^ember-nativescript\/routing$/, replacement: here('src/routing/index.ts') }],
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
