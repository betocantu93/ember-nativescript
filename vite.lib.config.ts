// Builds the package: src and the library's components to JavaScript in dist/, one module per source file, with
// Ember, Glimmer and NativeScript left to the app. vite-plugin-ember-gts compiles the templates and decorators.
import ember from 'vite-plugin-ember-gts';
import { defineConfig } from 'vite';

const external = [
  /^@ember\//,
  /^@glimmer\//,
  /^@nativescript\//,
  /^ember-source/,
  /^@glint\//,
  /^node:/,
  /^vite$/,
  /^vite-plugin-ember-gts/,
];

export default defineConfig({
  plugins: [ember()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    sourcemap: true,
    target: 'es2022',
    lib: {
      formats: ['es'],
      entry: {
        'src/index': 'src/index.ts',
        'src/fake-adapter': 'src/fake-adapter.ts',
        'src/testing': 'src/testing.ts',
        'src/testing-core': 'src/testing-core.ts',
        'src/vite': 'src/vite.ts',
        'src/vitest': 'src/vitest.ts',
        'src/application-entry': 'src/application-entry.ts',
        'src/application-testing': 'src/application-testing.ts',
        'src/web': 'src/web.ts',
        'src/web-core': 'src/web-core.ts',
        'src/vite-web': 'src/vite-web.ts',
        'src/routing/index': 'src/routing/index.ts',
        'src/routing/native': 'src/routing/native.ts',
        'src/routing/web': 'src/routing/web.ts',
        'src/routing/testing': 'src/routing/testing.ts',
      },
    },
    rolldownOptions: {
      external,
      output: {
        preserveModules: true,
        preserveModulesRoot: '.',
        // components/NativeList.gts → components/NativeList.js; the decorator runtime → vendor/.
        entryFileNames: ({ name }) =>
          name.includes('node_modules/') ? `vendor/${name.split('/').pop()}.js` : `${name.replace(/\.gts$/, '')}.js`,
      },
    },
  },
});
