// ember-nativescript/application: the opt-in full Ember Application, with Ember's router choosing the screens. Apps
// that don't import it don't bundle @ember/application or the router.
export { type RoutedApp, type StartApplicationOptions, startRoutedApp } from './application.ts';
export { createNativeApplication } from './nativescript-application.ts';
export { createWebApplication, type WebApplicationOptions } from './web-application.ts';
