// Vite config for an Ember app on NativeScript: NativeScript's TypeScript config, vite-plugin-ember-gts for .gts
// components and decorators, and Ember kept out of the HMR dev server's vendor bundle.
//
//   // vite.config.mts
//   import { defineConfig } from 'vite';
//   import { emberConfig } from 'ember-nativescript/vite';
//
//   export default defineConfig(({ mode }) => emberConfig({ mode }));
//
// Why the vendor bundle: under `ns run` (HMR), @nativescript/vite pre-bundles the app's dependencies with esbuild,
// without Vite's plugins. ember-source has no root entry, and Ember packages import `@ember/*` and `@glimmer/*`,
// which only vite-plugin-ember-gts resolves (to ember-source's modules). Kept out of the vendor bundle, they are
// served module by module through the dev server, where the plugin resolves them.
import { typescriptConfig } from '@nativescript/vite/typescript';
import { mergeConfig, type UserConfig } from 'vite';
import ember from 'vite-plugin-ember-gts';

import { emberVendorExcludes } from './vendor-excludes.ts';
import { webFlag } from './web-flag.ts';

export { emberVendorExcludes };

export interface EmberConfigOptions {
  mode: string;
  /** The app's folder, where its package.json is. Defaults to the working directory, as the NativeScript CLI runs. */
  projectRoot?: string;
}

export function emberConfig(
  { mode, projectRoot = process.cwd() }: EmberConfigOptions,
  overrides: UserConfig = {},
): UserConfig {
  const excludes = new Set([
    ...(process.env.NS_VENDOR_EXCLUDE ?? '').split(',').map((name) => name.trim()),
    ...emberVendorExcludes(projectRoot),
  ]);
  excludes.delete('');
  // @nativescript/vite reads this when it collects the vendor bundle, after the config has loaded.
  process.env.NS_VENDOR_EXCLUDE = [...excludes].join(',');

  // `__WEB__` is false on a phone, so `if (__WEB__)` blocks are dropped from the bundle (vite-web.ts sets it true).
  // `define` does it in a build; webFlag in the modules the dev server sends to the phone under `ns run`.
  return mergeConfig(
    mergeConfig(typescriptConfig({ mode }), { plugins: [ember(), webFlag(false)], define: { __WEB__: 'false' } }),
    overrides,
  );
}
