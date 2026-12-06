// The demo's screens in a browser: `pnpm web:demo` from the repository's root.
import './app.css';

import { createWebApp } from 'ember-nativescript/web';

import Contacts from '../../components/Contacts.gts';
import Details from '../../components/Details.gts';
import Feed from '../../components/Feed.gts';
import Home from '../../components/Home.gts';
import Tabs from '../../components/Tabs.gts';

createWebApp({
  main: Home,
  routes: {
    '/': Home,
    '/details': { screen: Details, args: () => ({ title: 'Details' }) },
    '/contacts': Contacts,
    '/feed': Feed,
    '/tabs': Tabs,
  },
});
