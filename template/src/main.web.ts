// The app in a browser (`npm run web`): the same screens and service as on the phone, on HTML elements, with a URL
// for each to-do. app.ts is the phone's entry.
import './app.css';

import { createWebApp } from 'ember-nativescript/web';

import Home from './components/Home.gts';
import TodoScreen from './components/Todo.gts';
import Todos from './services/todos.ts';

createWebApp({
  main: Home,
  services: { todos: Todos },
  routes: {
    '/': { screen: Home, title: 'To-dos' },
    '/todos/:id': { screen: TodoScreen, args: ({ id }) => ({ id: Number(id) }), title: 'To-do' },
  },
});
