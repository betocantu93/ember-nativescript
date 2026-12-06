// Boots Ember on a device: NativeScript views, a Frame for screens, and Home as the first one.
import { createNativeApp } from 'ember-nativescript';

import Home from '../../components/Home.gts';

createNativeApp({ main: Home });
