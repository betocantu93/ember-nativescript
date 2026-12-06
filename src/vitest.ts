// Vitest config for an Ember app on NativeScript: .gts components and decorators through vite-plugin-ember-gts, Node
// as the environment, and a stub for @nativescript/core (testing-core.ts), so the app's modules and ember-nativescript
// load without a phone. Pair it with startApp from 'ember-nativescript/testing'.
//
//   // vitest.config.mts
//   import { defineConfig } from 'vitest/config';
//   import { emberTestConfig } from 'ember-nativescript/vitest';
//
//   export default defineConfig(emberTestConfig());
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { mergeConfig, type UserConfig } from 'vite';
import ember from 'vite-plugin-ember-gts';

// testing-core.ts here, testing-core.js once built into dist/.
const stub = ['./testing-core.js', './testing-core.ts']
  .map((name) => fileURLToPath(new URL(name, import.meta.url)))
  .find((path) => existsSync(path))!;

export function emberTestConfig(overrides: UserConfig & { test?: Record<string, unknown> } = {}): UserConfig {
  return mergeConfig(
    {
      plugins: [ember()],
      resolve: { alias: [{ find: /^@nativescript\/core$/, replacement: stub }] },
      // The tests run the app as on a phone.
      define: { __WEB__: 'false' },
      test: {
        environment: 'node',
        include: ['tests/**/*.test.ts'],
        // Run ember-nativescript through Vite, so its own imports of @nativescript/core get the stub too.
        server: { deps: { inline: ['ember-nativescript'] } },
      },
    } as UserConfig,
    overrides,
  );
}
