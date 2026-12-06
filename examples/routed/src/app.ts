// On a phone: the full Ember Application, with each route a native screen.
import { createNativeApplication } from 'ember-nativescript/application';

import { modules } from './modules.ts';

void createNativeApplication({ modules });
