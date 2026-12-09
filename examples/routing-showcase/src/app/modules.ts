/// <reference types="vite/client" />
// The app's modules, for Ember's resolver: its router, routes, controllers, services and route templates, by path.
export const modules = import.meta.glob(
  ['./router.ts', './routes/**/*.ts', './controllers/**/*.ts', './services/*.ts', './templates/**/*.gts'],
  { eager: true },
);
