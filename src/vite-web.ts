// Vite config for an app's web build: .gts and decorators through vite-plugin-ember-gts, @nativescript/core replaced
// by web-core.ts, `__WEB__` true and the native platforms false, and the app's NativeScript CSS converted to the web's
// (units on sizes, NativeScript's view names as the adapter's classes).
//
//   // vite.web.config.mts
//   import { defineConfig } from 'vite';
//   import { emberWebConfig } from 'ember-nativescript/vite-web';
//
//   export default defineConfig(emberWebConfig());
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { mergeConfig, type Plugin, type UserConfig } from 'vite';
import ember from 'vite-plugin-ember-gts';

import { convertNativeScriptCss } from './web-css.ts';

// web-core.ts here, web-core.js once built into dist/.
const webCore = ['./web-core.js', './web-core.ts']
  .map((name) => fileURLToPath(new URL(name, import.meta.url)))
  .find((path) => existsSync(path))!;

/** Converts the app's own .css files (not those of packages) from NativeScript's CSS to the browser's. */
export function nativeScriptCss(): Plugin {
  return {
    name: 'ember-nativescript:css',
    enforce: 'pre',
    transform(code, id) {
      const path = id.split('?')[0]!;
      if (!path.endsWith('.css') || path.includes('/node_modules/')) return null;
      return { code: convertNativeScriptCss(code), map: null };
    },
  };
}

export function emberWebConfig(overrides: UserConfig = {}): UserConfig {
  return mergeConfig(
    {
      plugins: [ember(), nativeScriptCss()],
      resolve: { alias: [{ find: /^@nativescript\/core$/, replacement: webCore }] },
      define: { __WEB__: 'true', __IOS__: 'false', __ANDROID__: 'false', __APPLE__: 'false', __VISIONOS__: 'false' },
    } as UserConfig,
    overrides,
  );
}
