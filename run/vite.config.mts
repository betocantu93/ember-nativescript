// NativeScript's TypeScript config with .gts components, and Ember kept out of the HMR vendor bundle.
import { defineConfig } from 'vite';
import { emberConfig } from 'ember-nativescript/vite';

export default defineConfig(({ mode }) => emberConfig({ mode }));
