// The app in a browser: `npm run web`, and `npm run build:web` for a static site in dist-web/.
import { defineConfig } from 'vite';
import { emberWebConfig } from 'ember-nativescript/vite-web';

export default defineConfig(emberWebConfig({ build: { outDir: 'dist-web' } }));
