// ember-nativescript in a browser: the same screens and services as on the phone, on HTML elements, with URLs.
//
//   import { createWebApp } from 'ember-nativescript/web';
//   createWebApp({ main: Home, services: { todos: Todos }, routes: { '/': Home, '/todos/:id': TodoScreen } });
export { createWebApp, type WebApp, type WebAppOptions } from './web-app.ts';
export { emit, emitLoaded, WebAdapter } from './web-adapter.ts';
export { WebFrameHost } from './web-host.ts';
export { type RouteDefinition, type RouteParams, type Routes, WebRouter } from './web-router.ts';
export { installStyles, WEB_STYLES } from './web-styles.ts';
export { convertNativeScriptCss } from './web-css.ts';
