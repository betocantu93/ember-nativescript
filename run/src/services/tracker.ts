// The run going on: time, distance, the route, the pace of the last stretch and each kilometer's split. Fed by the
// phone's GPS, or by a runner that goes round Parque Fundidora ten times faster than real time (for the simulator,
// or to see it without leaving the couch).
import { tracked } from '@glimmer/tracking';

import { haptic, keepAwake } from '../native/device.ts';
import { watchLocation } from '../native/location.ts';
import { along, distanceBetween, FUNDIDORA, type Point, type Run, thin } from '../lib/geo.ts';

export type TrackerState = 'idle' | 'running' | 'paused';

/** How many times faster than real time the simulated runner goes. */
export const SIMULATION_SPEED = 10;

/** The pace shown live is the last this many meters'. */
const PACE_WINDOW = 250;

export default class TrackerService {
  @tracked state: TrackerState = 'idle';
  @tracked simulated = true;
  @tracked route: Point[] = [];
  @tracked distance = 0;
  @tracked elapsed = 0;
  @tracked splits: number[] = [];
  @tracked error?: string;
  /** The kilometer just completed and its time, shown for a few seconds. */
  @tracked lastSplit?: { km: number; seconds: number };

  #startedAt = 0;
  #samples: [elapsed: number, distance: number][] = [];
  #timer?: ReturnType<typeof setInterval>;
  #stopWatching?: () => void;
  #splitTimer?: ReturnType<typeof setTimeout>;
  // Real time when the clock last ran, to add what passed since.
  #resumedAt = 0;
  #elapsedBefore = 0;

  get isRunning(): boolean {
    return this.state === 'running';
  }

  /** Seconds per kilometer over the last stretch. */
  get currentPace(): number {
    const samples = this.#samples;
    if (samples.length < 2) return Number.NaN;
    const [lastTime, lastDistance] = samples.at(-1)!;
    const first = samples.find(([, distance]) => lastDistance - distance <= PACE_WINDOW) ?? samples[0]!;
    const meters = lastDistance - first[1];
    return meters < 20 ? Number.NaN : (lastTime - first[0]) / (meters / 1000);
  }

  get averagePace(): number {
    return this.distance > 50 ? this.elapsed / (this.distance / 1000) : Number.NaN;
  }

  start(simulated: boolean): void {
    this.#clear();
    this.simulated = simulated;
    this.route = simulated ? [FUNDIDORA[0]!] : [];
    this.distance = 0;
    this.elapsed = 0;
    this.splits = [];
    this.error = undefined;
    this.lastSplit = undefined;
    this.#samples = [[0, 0]];
    this.#startedAt = Date.now();
    this.#elapsedBefore = 0;
    keepAwake(true);
    this.#run();
  }

  pause(): void {
    if (this.state !== 'running') return;
    this.#elapsedBefore = this.elapsed;
    this.#stop();
    this.state = 'paused';
    haptic('heavy');
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.#run();
    haptic('heavy');
  }

  /** Stops and hands back the run, or nothing if it was too short to keep. */
  finish(): Run | undefined {
    this.#clear();
    keepAwake(false);
    haptic('success');
    if (this.distance < 10) return undefined;
    return {
      id: String(this.#startedAt),
      startedAt: this.#startedAt,
      distance: Math.round(this.distance),
      duration: Math.round(this.elapsed),
      splits: this.splits.map(Math.round),
      route: thin(this.route, 400),
      simulated: this.simulated,
    };
  }

  discard(): void {
    this.#clear();
    keepAwake(false);
  }

  #run(): void {
    this.state = 'running';
    this.#resumedAt = Date.now();
    if (this.simulated) {
      // Five ticks a second, each two seconds of running.
      this.#timer = setInterval(() => this.#simulate(0.2 * SIMULATION_SPEED), 200);
    } else {
      this.#timer = setInterval(() => this.#tickClock(), 500);
      this.#stopWatching = watchLocation(
        ({ point }) => this.#moveTo(point),
        (message) => (this.error = message),
      );
    }
  }

  #tickClock(): void {
    this.elapsed = this.#elapsedBefore + (Date.now() - this.#resumedAt) / 1000;
  }

  // A runner whose pace drifts between about 4'50" and 5'30" a kilometer.
  #simulate(seconds: number): void {
    const elapsed = this.elapsed + seconds;
    const secondsPerKm = 310 + Math.sin(elapsed / 90) * 18 + Math.sin(elapsed / 23) * 6 + (Math.random() - 0.5) * 6;
    const distance = this.distance + (seconds * 1000) / secondsPerKm;
    this.elapsed = elapsed;
    this.#advance(distance, along(FUNDIDORA, distance));
  }

  #moveTo(point: Point): void {
    if (this.state !== 'running') return;
    const last = this.route.at(-1);
    if (!last) {
      this.route = [point];
      return;
    }
    const step = distanceBetween(last, point);
    // Noise standing still, or a jump no runner makes in a second or two.
    if (step < 2 || step > 60) return;
    this.#tickClock();
    this.#advance(this.distance + step, point);
  }

  #advance(distance: number, point: Point): void {
    const kmBefore = Math.floor(this.distance / 1000);
    this.distance = distance;
    this.route = [...this.route, point];
    this.#samples.push([this.elapsed, distance]);
    if (this.#samples.length > 600) this.#samples.splice(0, 300);

    const kmNow = Math.floor(distance / 1000);
    if (kmNow > kmBefore) {
      const before = this.splits.reduce((sum, split) => sum + split, 0);
      const seconds = this.elapsed - before;
      this.splits = [...this.splits, seconds];
      this.lastSplit = { km: kmNow, seconds };
      haptic('success');
      clearTimeout(this.#splitTimer);
      this.#splitTimer = setTimeout(() => (this.lastSplit = undefined), 4000);
    }
  }

  #stop(): void {
    clearInterval(this.#timer);
    this.#timer = undefined;
    this.#stopWatching?.();
    this.#stopWatching = undefined;
  }

  #clear(): void {
    this.#stop();
    clearTimeout(this.#splitTimer);
    this.state = 'idle';
  }
}
