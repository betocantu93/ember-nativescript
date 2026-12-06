// Distances, paces and the words and numbers a run is shown with.

export type Point = [latitude: number, longitude: number];

export interface Run {
  id: string;
  /** When it started, in ms since the epoch. */
  startedAt: number;
  /** Meters. */
  distance: number;
  /** Seconds moving (pauses don't count). */
  duration: number;
  /** Seconds each whole kilometer took. */
  splits: number[];
  route: Point[];
  simulated: boolean;
}

const EARTH_RADIUS = 6_371_000;
const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Meters between two points (haversine). */
export function distanceBetween([lat1, lng1]: Point, [lat2, lng2]: Point): number {
  const dLat = radians(lat2 - lat1);
  const dLng = radians(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(a));
}

/** Keeps at most `max` points, evenly spaced, always with the last one. */
export function thin(route: Point[], max: number): Point[] {
  if (route.length <= max) return route;
  const step = (route.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, index) => route[Math.round(index * step)]!);
}

/** 5.02 */
export const km = (meters: number): string => (Math.floor(meters / 10) / 100).toFixed(2);

/** 28:41, or 1:02:09 past an hour. */
export function clock(seconds: number): string {
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = String(whole % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

/** Seconds per kilometer as 5'12", or -'--" before there's enough to tell. */
export function pace(secondsPerKm: number): string {
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0 || secondsPerKm > 3600) return `-'--"`;
  const whole = Math.round(secondsPerKm);
  return `${Math.floor(whole / 60)}'${String(whole % 60).padStart(2, '0')}"`;
}

export const averagePace = (run: Pick<Run, 'distance' | 'duration'>): number =>
  run.distance > 50 ? run.duration / (run.distance / 1000) : Number.NaN;

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** "Martes por la mañana", the way a run is named. */
export function runName(startedAt: number): string {
  const date = new Date(startedAt);
  const hour = date.getHours();
  const part = hour < 12 ? 'por la mañana' : hour < 19 ? 'por la tarde' : 'por la noche';
  return `${DAYS[date.getDay()]} ${part}`;
}

/** "3 de diciembre" */
export function dayAndMonth(startedAt: number): string {
  const date = new Date(startedAt);
  return `${date.getDate()} de ${MONTHS[date.getMonth()]}`;
}

/** "Diciembre 2026" */
export function monthTitle(startedAt: number): string {
  const date = new Date(startedAt);
  const month = MONTHS[date.getMonth()]!;
  return `${month[0]!.toUpperCase()}${month.slice(1)} ${date.getFullYear()}`;
}

export const dayLetter = (date: Date): string => 'DLMMJVS'[date.getDay()]!;

// A loop of Parque Fundidora, in Monterrey: about 2.6 km. The simulated runner goes round it.
export const FUNDIDORA: Point[] = [
  [25.68118, -100.29086],
  [25.68176, -100.28842],
  [25.68189, -100.28571],
  [25.68152, -100.28296],
  [25.68034, -100.28108],
  [25.67868, -100.28041],
  [25.67702, -100.28102],
  [25.67561, -100.28265],
  [25.67489, -100.28512],
  [25.67498, -100.28793],
  [25.67594, -100.29012],
  [25.67762, -100.29143],
  [25.67951, -100.29171],
  [25.68118, -100.29086],
];

/** Where a runner is after `meters` round the loop. */
export function along(loop: Point[], meters: number): Point {
  const legs = loop.slice(1).map((point, index) => distanceBetween(loop[index]!, point));
  const lap = legs.reduce((sum, leg) => sum + leg, 0);
  let left = meters % lap;
  for (let index = 0; index < legs.length; index++) {
    const leg = legs[index]!;
    if (left <= leg) {
      const t = left / leg;
      const [lat1, lng1] = loop[index]!;
      const [lat2, lng2] = loop[index + 1]!;
      return [lat1 + (lat2 - lat1) * t, lng1 + (lng2 - lng1) * t];
    }
    left -= leg;
  }
  return loop[0]!;
}
