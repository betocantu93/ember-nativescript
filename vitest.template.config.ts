// The template's own tests, run against this repository's source instead of the published package, so CI catches a
// change that breaks a new app. The template imports ember-nativescript as an app does.
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

import { emberTestConfig } from './src/vitest.ts';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(
  emberTestConfig({
    root: here('./template'),
    resolve: {
      alias: [
        { find: /^ember-nativescript\/testing$/, replacement: here('./src/testing.ts') },
        { find: /^ember-nativescript$/, replacement: here('./src/index.ts') },
      ],
    },
  }),
);
