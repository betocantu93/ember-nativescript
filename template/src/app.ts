import { createNativeApp } from 'ember-nativescript';

import Home from './components/Home.gts';
import Counter from './services/counter.ts';

createNativeApp({ main: Home, services: { counter: Counter } });
