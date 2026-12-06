// Pace: a running app on Ember and NativeScript. Our own map and route views are registered as tags, the screens get the runs
// and the live run as services, and Today is the first screen.
import { createNativeApp, registerElement } from 'ember-nativescript';

import { MapView, RouteSketch } from './native/map-view.ts';
import Today from './screens/Today.gts';
import RunsService from './services/runs.ts';
import TrackerService from './services/tracker.ts';

registerElement('mapView', () => new MapView());
registerElement('routeSketch', () => new RouteSketch());

createNativeApp({ main: Today, services: { runs: RunsService, tracker: TrackerService } });
