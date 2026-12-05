// NativeScript's TypeScript Vite config, plus inertia-ember's plugin so .gts components compile.
import { typescriptConfig } from '@nativescript/vite/typescript';
import ember from 'inertia-ember/vite';
import { defineConfig, mergeConfig } from 'vite';

export default defineConfig(({ mode }) => mergeConfig(typescriptConfig({ mode }), { plugins: [ember()] }));
