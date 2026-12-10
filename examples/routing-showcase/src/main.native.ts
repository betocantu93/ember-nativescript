// On a phone: the same app, its pages in native Frames and TabViews. The back button and swipe are the system's;
// there's no history to write.
import './app/app.css';

import { createNativeTreeApplication } from 'ember-nativescript/routing/native';

import { modules } from './app/modules.ts';

void createNativeTreeApplication({ modules, url: '/inbox' });
