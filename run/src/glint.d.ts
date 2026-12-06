// Template types: NativeScript's views, and our map and route sketch.
import 'ember-nativescript/glint';

import type { MapView, RouteSketch } from './native/map-view.ts';

declare module 'ember-nativescript/glint' {
  interface NativeElementTagNameMap {
    mapView: MapView;
    routeSketch: RouteSketch;
  }
}
