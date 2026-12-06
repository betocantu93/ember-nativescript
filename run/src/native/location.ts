// The phone's GPS, from the platform's own API: CLLocationManager with a delegate class written here on iOS,
// LocationManager on Android. Calls `onFix` with each accurate enough position and returns a function that stops.
import { Application, isIOS, Utils } from '@nativescript/core';

import type { Point } from '../lib/geo.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- the platforms' classes, untyped here */
declare const CLLocationManager: any;
declare const CLLocationManagerDelegate: any;
declare const CLActivityType: any;
declare const kCLLocationAccuracyBest: any;
declare const NSObject: any;
declare const android: any;
declare const androidx: any;

/** Readings less precise than this many meters are left out: they make a still runner wander. */
const MAX_ERROR = 30;

export interface LocationFix {
  point: Point;
  /** Meters. */
  accuracy: number;
}

export function watchLocation(onFix: (fix: LocationFix) => void, onError: (message: string) => void): () => void {
  return isIOS ? watchIOS(onFix, onError) : watchAndroid(onFix, onError);
}

let delegateClass: any;

function watchIOS(onFix: (fix: LocationFix) => void, onError: (message: string) => void): () => void {
  delegateClass ??= NSObject.extend(
    {
      locationManagerDidUpdateLocations(this: any, _manager: any, locations: any): void {
        for (let index = 0; index < locations.count; index++) {
          const location = locations.objectAtIndex(index);
          if (location.horizontalAccuracy < 0 || location.horizontalAccuracy > MAX_ERROR) continue;
          const { latitude, longitude } = location.coordinate;
          this.onFix?.({ point: [latitude, longitude], accuracy: location.horizontalAccuracy });
        }
      },
      locationManagerDidFailWithError(this: any, _manager: any, error: any): void {
        this.onError?.(String(error.localizedDescription));
      },
    },
    { protocols: [CLLocationManagerDelegate] },
  );

  const manager = CLLocationManager.new();
  const delegate = delegateClass.new();
  delegate.onFix = onFix;
  delegate.onError = onError;
  manager.delegate = delegate;
  manager.desiredAccuracy = kCLLocationAccuracyBest;
  manager.activityType = CLActivityType.Fitness;
  manager.distanceFilter = 3;
  manager.requestWhenInUseAuthorization();
  manager.startUpdatingLocation();

  return () => {
    manager.stopUpdatingLocation();
    manager.delegate = null;
    delegate.onFix = undefined;
  };
}

function watchAndroid(onFix: (fix: LocationFix) => void, onError: (message: string) => void): () => void {
  const context = Utils.android.getApplicationContext();
  const permission = android.Manifest.permission.ACCESS_FINE_LOCATION;
  const granted = android.content.pm.PackageManager.PERMISSION_GRANTED;
  const manager = context.getSystemService(android.content.Context.LOCATION_SERVICE);
  let listener: any;
  let stopped = false;

  const start = (): void => {
    if (stopped) return;
    listener = new android.location.LocationListener({
      onLocationChanged(location: any): void {
        if (!location.hasAccuracy() || location.getAccuracy() > MAX_ERROR) return;
        onFix({ point: [location.getLatitude(), location.getLongitude()], accuracy: location.getAccuracy() });
      },
      onProviderEnabled(): void {},
      onProviderDisabled(): void {
        onError('El GPS está apagado.');
      },
      onStatusChanged(): void {},
    });
    manager.requestLocationUpdates(android.location.LocationManager.GPS_PROVIDER, 1000, 3, listener);
  };

  if (androidx.core.content.ContextCompat.checkSelfPermission(context, permission) === granted) start();
  else {
    // Asks, then starts once the answer comes back.
    const onResult = (data: any): void => {
      Application.android.off('activityRequestPermissions', onResult);
      if (data.grantResults?.[0] === granted) start();
      else onError('Sin permiso de ubicación.');
    };
    Application.android.on('activityRequestPermissions', onResult);
    androidx.core.app.ActivityCompat.requestPermissions(Application.android.foregroundActivity, [permission], 7);
  }

  return () => {
    stopped = true;
    if (listener) manager.removeUpdates(listener);
  };
}
