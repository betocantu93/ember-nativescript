// In a browser: the same app, each route at its own URL.
import '../../../template/src/app.css';
import { createWebApplication } from 'ember-nativescript/application';

import { modules } from './modules.ts';

void createWebApplication({
  modules,
  title: (router) => (router.currentRouteName === 'todos.todo' ? 'To-do' : 'To-dos'),
});
