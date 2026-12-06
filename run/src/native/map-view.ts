// A map with the run drawn on it, as a NativeScript view of our own: no plugin, the platform's APIs straight from
// JavaScript. On iOS it's MapKit's MKMapView, dark, with the route as a gradient polyline and the runner as a dot. On
// Android it's the route drawn on a canvas (a real map there needs Google Maps, an API key and Play Services).
//
//   <mapView route={{this.points}} follow={{true}} />
//
// `route` is the points so far; `follow` keeps the camera on the last one, otherwise the whole route is framed.
import { isIOS, Property, Utils, View } from '@nativescript/core';

import type { Point } from '../lib/geo.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- the platforms' classes, untyped here */
declare const MKMapView: any;
declare const MKMapViewDelegate: any;
declare const MKPolyline: any;
declare const MKCircle: any;
declare const MKGradientPolylineRenderer: any;
declare const MKCircleRenderer: any;
declare const MKMapType: any;
declare const MKPointOfInterestFilter: any;
declare const MKCoordinateRegionMakeWithDistance: any;
declare const CLLocationCoordinate2D: any;
declare const CLLocationCoordinate2DMake: any;
declare const UIColor: any;
declare const UIUserInterfaceStyle: any;
declare const UIEdgeInsets: any;
declare const NSObject: any;
declare const CGRectZero: any;
declare const interop: any;
declare const kCGLineCapRound: any;
declare const kCGLineJoinRound: any;
declare const android: any;
declare const UIView: any;
declare const UIBezierPath: any;
declare const CAShapeLayer: any;
declare const CABasicAnimation: any;
declare const CAMediaTimingFunction: any;
declare const kCAMediaTimingFunctionEaseOut: any;
declare const kCALineCapRound: any;
declare const kCALineJoinRound: any;
declare const CGPointMake: any;

const VOLT = [0.843, 1, 0.227];
const TEAL = [0.18, 0.85, 0.78];
const ORANGE = [1, 0.48, 0.18];

export class MapView extends View {
  declare route: Point[];
  declare follow: boolean;
  // MapKit holds its delegate weakly: this keeps it alive as long as the view.
  #delegate: any;
  #framed = false;

  override createNativeView(): object {
    if (isIOS) {
      const map = MKMapView.alloc().initWithFrame(CGRectZero);
      map.overrideUserInterfaceStyle = UIUserInterfaceStyle.Dark;
      map.mapType = MKMapType.MutedStandard;
      map.pointOfInterestFilter = MKPointOfInterestFilter.filterExcludingAllCategories;
      map.showsCompass = false;
      this.#delegate = mapDelegate().new();
      map.delegate = this.#delegate;
      return map;
    }
    return new android.widget.ImageView(this._context);
  }

  override disposeNativeView(): void {
    if (isIOS) (this.nativeViewProtected as any).delegate = null;
    this.#delegate = undefined;
    super.disposeNativeView();
  }

  override onLoaded(): void {
    super.onLoaded();
    this.redraw();
  }

  override onLayout(left: number, top: number, right: number, bottom: number): void {
    super.onLayout(left, top, right, bottom);
    if (!isIOS) this.#drawAndroid(right - left, bottom - top);
  }

  redraw(): void {
    if (!this.nativeViewProtected) return;
    if (isIOS) this.#drawIOS();
    else this.#drawAndroid(this.getMeasuredWidth(), this.getMeasuredHeight());
  }

  #drawIOS(): void {
    const map = this.nativeViewProtected;
    const route = this.route ?? [];
    // The new line goes on before the old one comes off, so a growing route doesn't flicker.
    const previous = map.overlays;
    if (route.length === 0) {
      map.removeOverlays(previous);
      return;
    }

    const last = route.at(-1)!;
    if (route.length > 1) {
      // A C array of coordinates: written through a Reference over the buffer, but handed to MapKit as the pointer
      // itself. Passing the Reference makes the runtime allocate room for one struct and fail writing into it.
      const buffer = interop.alloc(interop.sizeof(CLLocationCoordinate2D) * route.length);
      const coordinates = new interop.Reference(CLLocationCoordinate2D, buffer);
      route.forEach(([latitude, longitude], index) => {
        coordinates[index] = CLLocationCoordinate2DMake(latitude, longitude);
      });
      map.addOverlay(MKPolyline.polylineWithCoordinatesCount(buffer, route.length));
    }
    map.addOverlay(MKCircle.circleWithCenterCoordinateRadius(CLLocationCoordinate2DMake(last[0], last[1]), 9));
    map.removeOverlays(previous);

    const center = CLLocationCoordinate2DMake(last[0], last[1]);
    if (this.follow) {
      if (this.#framed) map.setCenterCoordinateAnimated(center, true);
      else map.setRegionAnimated(MKCoordinateRegionMakeWithDistance(center, 700, 700), false);
      this.#framed = true;
    } else if (route.length > 1) {
      const line = map.overlays.firstObject;
      map.setVisibleMapRectEdgePaddingAnimated(
        line.boundingMapRect,
        new UIEdgeInsets({ top: 48, left: 40, bottom: 48, right: 40 }),
        false,
      );
    }
  }

  #drawAndroid(width: number, height: number): void {
    drawOnCanvas(this.nativeViewProtected, this.route ?? [], width, height, { grid: true, line: 5, dot: 7 });
  }
}

/**
 * Just the route's shape, drawn small, for lists: no map to load, and on iOS it traces itself in. A CAShapeLayer on
 * iOS, a canvas on Android.
 *
 *   <routeSketch route={{run.route}} />
 */
export class RouteSketch extends View {
  declare route: Point[];
  #shape: any;

  override createNativeView(): object {
    if (!isIOS) return new android.widget.ImageView(this._context);
    const view = UIView.new();
    const shape = CAShapeLayer.layer();
    shape.strokeColor = color(VOLT).CGColor;
    shape.fillColor = null;
    shape.lineWidth = 2.5;
    shape.lineCap = kCALineCapRound;
    shape.lineJoin = kCALineJoinRound;
    view.layer.addSublayer(shape);
    this.#shape = shape;
    return view;
  }

  override onLayout(left: number, top: number, right: number, bottom: number): void {
    super.onLayout(left, top, right, bottom);
    this.redraw();
  }

  redraw(): void {
    if (!this.nativeViewProtected) return;
    const [width, height] = [this.getMeasuredWidth(), this.getMeasuredHeight()];
    const route = this.route ?? [];
    if (!isIOS) {
      drawOnCanvas(this.nativeViewProtected, route, width, height, { grid: false, line: 2.5, dot: 0 });
      return;
    }
    if (width <= 0 || height <= 0 || route.length < 2) return;
    // Layout is in device pixels; Core Animation in points.
    const scale = Utils.layout.getDisplayDensity();
    const project = projection(route, width / scale, height / scale, 8);
    const path = UIBezierPath.bezierPath();
    route.forEach((point, index) => {
      const [x, y] = project(point);
      if (index === 0) path.moveToPoint(CGPointMake(x, y));
      else path.addLineToPoint(CGPointMake(x, y));
    });
    const shape = this.#shape;
    shape.frame = this.nativeViewProtected.bounds;
    shape.path = path.CGPath;
    const draw = CABasicAnimation.animationWithKeyPath('strokeEnd');
    draw.fromValue = 0;
    draw.toValue = 1;
    draw.duration = 0.9;
    draw.timingFunction = CAMediaTimingFunction.functionWithName(kCAMediaTimingFunctionEaseOut);
    shape.addAnimationForKey(draw, 'draw');
  }
}

// Android: the route on a bitmap, shown by an ImageView. Width and height in device pixels, the style's sizes in dp.
function drawOnCanvas(
  image: any,
  route: Point[],
  width: number,
  height: number,
  style: { grid: boolean; line: number; dot: number },
): void {
  if (width <= 0 || height <= 0) return;
  const { Bitmap, Canvas, Color, Paint, Path } = android.graphics;
  const bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
  const canvas = new Canvas(bitmap);
  canvas.drawColor(Color.parseColor('#151517'));
  const density = Utils.layout.getDisplayDensity();

  if (style.grid) {
    // A faint grid, so the empty canvas reads as a map.
    const grid = new Paint();
    grid.setColor(Color.parseColor('#222226'));
    grid.setStrokeWidth(density);
    for (let x = 0; x < width; x += 32 * density) canvas.drawLine(x, 0, x, height, grid);
    for (let y = 0; y < height; y += 32 * density) canvas.drawLine(0, y, width, y, grid);
  }

  if (route.length > 1) {
    const project = projection(route, width, height, (style.grid ? 28 : 8) * density);
    const path = new Path();
    route.forEach((point, index) => {
      const [x, y] = project(point);
      if (index === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    });
    const line = new Paint(Paint.ANTI_ALIAS_FLAG);
    line.setStyle(Paint.Style.STROKE);
    line.setStrokeWidth(style.line * density);
    line.setStrokeCap(Paint.Cap.ROUND);
    line.setStrokeJoin(Paint.Join.ROUND);
    line.setColor(Color.parseColor('#D7FF3A'));
    canvas.drawPath(path, line);

    if (style.dot) {
      const [x, y] = project(route.at(-1)!);
      const dot = new Paint(Paint.ANTI_ALIAS_FLAG);
      dot.setColor(Color.WHITE);
      canvas.drawCircle(x, y, style.dot * density, dot);
    }
  }
  image.setImageBitmap(bitmap);
}

// Fits the route in the canvas, keeping its shape: longitude shrinks with the cosine of the latitude.
function projection(
  route: Point[],
  width: number,
  height: number,
  padding: number,
): (point: Point) => [number, number] {
  const scaleX = Math.cos((route[0]![0] * Math.PI) / 180);
  const xs = route.map(([, lng]) => lng * scaleX);
  const ys = route.map(([lat]) => lat);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((width - padding * 2) / (maxX - minX || 1e-9), (height - padding * 2) / (maxY - minY || 1e-9));
  const offsetX = (width - (maxX - minX) * scale) / 2;
  const offsetY = (height - (maxY - minY) * scale) / 2;
  return ([lat, lng]) => [offsetX + (lng * scaleX - minX) * scale, height - (offsetY + (lat - minY) * scale)];
}

const color = ([red, green, blue]: number[], alpha = 1): any =>
  UIColor.colorWithRedGreenBlueAlpha(red, green, blue, alpha);

// The class that answers MapKit's mapView:rendererForOverlay:, made once: an Objective-C class from JavaScript.
let delegateClass: any;
function mapDelegate(): any {
  delegateClass ??= NSObject.extend(
    {
      mapViewRendererForOverlay(_map: any, overlay: any): any {
        if (overlay.isKindOfClass(MKCircle.class())) {
          const renderer = MKCircleRenderer.alloc().initWithCircle(overlay);
          renderer.fillColor = color(VOLT);
          renderer.strokeColor = color([0, 0, 0], 0.85);
          renderer.lineWidth = 3;
          return renderer;
        }
        // From where it started to where it is: teal, volt, orange.
        const renderer = MKGradientPolylineRenderer.alloc().initWithPolyline(overlay);
        renderer.setColorsAtLocations([color(TEAL), color(VOLT), color(ORANGE)], [0, 0.55, 1]);
        renderer.lineWidth = 6;
        renderer.lineCap = kCGLineCapRound;
        renderer.lineJoin = kCGLineJoinRound;
        return renderer;
      },
    },
    { protocols: [MKMapViewDelegate] },
  );
  return delegateClass;
}

export const routeProperty = new Property<MapView, Point[]>({
  name: 'route',
  defaultValue: [],
  valueChanged: (view) => view.redraw(),
});
routeProperty.register(MapView);

export const followProperty = new Property<MapView, boolean>({
  name: 'follow',
  defaultValue: false,
  valueConverter: (value) => value === 'true',
});
followProperty.register(MapView);

export const sketchRouteProperty = new Property<RouteSketch, Point[]>({
  name: 'route',
  defaultValue: [],
  valueChanged: (view) => view.redraw(),
});
sketchRouteProperty.register(RouteSketch);
