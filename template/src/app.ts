// The app's entry: the first screen and the services. Screens get `@nav` to move between them, and services through
// `@service`, as in any Ember app.
import { createNativeApp } from 'ember-nativescript';

import Home from './components/Home.gts';
import Todos from './services/todos.ts';

createNativeApp({ main: Home, services: { todos: Todos } });
