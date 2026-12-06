import ember from 'vite-plugin-ember-gts';
import { defineConfig } from 'vitest/config';

// vite-plugin-ember-gts compiles the .gts components and decorators.
export default defineConfig({
  plugins: [ember()],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
