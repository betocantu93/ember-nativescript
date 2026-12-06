# Pace

A running app on ember-nativescript, made to see what NativeScript can do: the platform's own APIs from JavaScript,
no plugins.

- **The map is MapKit** (`src/native/map-view.ts`): an `MKMapView` in a NativeScript view of our own, dark, with the
  route as a gradient polyline. Its delegate is an Objective-C class written in JavaScript (`NSObject.extend`).
- **The GPS is CLLocationManager** (`src/native/location.ts`) on iOS and `LocationManager` on Android.
- **Haptics and keeping the screen on** (`src/native/device.ts`): `UIImpactFeedbackGenerator`, `idleTimerDisabled`.
- **The route in lists traces itself in** with a `CAShapeLayer` animation.
- Everything else is Ember: `.gts` screens, `@tracked` state, services for the runs and the live run, `{{on}}`, and
  NativeScript's animations through `{{nativeView}}`.

The first time, a few weeks of runs round Parque Fundidora are made up so there's a history to look at. **Simulado ×10**
runs that loop ten times faster than real time; **GPS** uses the phone's.

## Run it

From the repository's root:

```bash
pnpm install && pnpm build
```

```bash
cd run && ns run ios --simulator
```

In the simulator, Features → Location → City Run moves the GPS too.

## Not done

- On Android there's no map under the route: a real one needs Google Maps, an API key and Play Services. The route is
  drawn on a canvas instead.
- No background tracking: the run stops counting when the app goes to the background.
