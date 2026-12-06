/// <reference types="vite/client" />
// What Ember's resolver looks in: the router, the routes, the services and the templates.
export const modules = import.meta.glob('./{router.ts,routes/**/*.ts,services/**/*.ts,templates/**/*.gts}', {
  eager: true,
});
