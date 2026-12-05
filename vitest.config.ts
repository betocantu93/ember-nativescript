import ember from 'inertia-ember/vite';
import { defineConfig } from 'vitest/config';

// inertia-ember's Vite plugin compiles the .gts components and decorators.
export default defineConfig({
  plugins: [ember()],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
