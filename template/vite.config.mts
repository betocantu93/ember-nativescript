// NativeScript's TypeScript Vite config, plus vite-plugin-ember-gts so .gts components compile.
import { typescriptConfig } from '@nativescript/vite/typescript';
import ember from 'vite-plugin-ember-gts';
import { defineConfig, mergeConfig } from 'vite';

export default defineConfig(({ mode }) => mergeConfig(typescriptConfig({ mode }), { plugins: [ember()] }));
