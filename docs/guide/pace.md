# Pace, the showcase

Pace is a running app built on ember-nativescript, in the repository's
[`run/`](https://github.com/betocantu93/ember-nativescript/tree/main/run) folder. It's there to see what NativeScript
can do with the platform's own APIs, from JavaScript, without plugins.

- **The map is MapKit** (`src/native/map-view.ts`): an `MKMapView` in a NativeScript view of its own, dark, with the
  route as a gradient polyline. Its delegate is an Objective-C class written in JavaScript (`NSObject.extend`).
- **The GPS is CLLocationManager** (`src/native/location.ts`) on iOS, and `LocationManager` on Android.
- **Haptics and keeping the screen on** (`src/native/device.ts`): `UIImpactFeedbackGenerator`, `idleTimerDisabled`.
- **Routes in lists trace themselves in** with a `CAShapeLayer` animation.
- Everything else is Ember: .gts screens, `@tracked` state, services for the runs and the live run, `{{on}}`, and
  NativeScript's animations through `{{nativeView}}`.

The first time it opens, it makes up a few weeks of runs round Parque Fundidora, so there's a history to look at.
**Simulado ×10** runs a loop ten times faster than real time; **GPS** uses the phone's.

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
