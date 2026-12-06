// The runs kept on the phone, newest first, and what the home screen sums up from them. The first time, a few weeks
// of runs round Parque Fundidora are made up so the history and the week have something to show.
import { tracked } from '@glimmer/tracking';
import { ApplicationSettings } from '@nativescript/core';

import { along, dayLetter, FUNDIDORA, type Point, type Run, thin } from '../lib/geo.ts';

const KEY = 'pace.runs.v1';

export interface Day {
  letter: string;
  meters: number;
  isToday: boolean;
}

export default class RunsService {
  @tracked all: Run[] = load();

  save(run: Run): void {
    this.all = [run, ...this.all];
    ApplicationSettings.setString(KEY, JSON.stringify(this.all));
  }

  find(id: string): Run | undefined {
    return this.all.find((run) => run.id === id);
  }

  /** The last seven days, oldest first, with today last. */
  get week(): Day[] {
    const today = startOfDay(Date.now());
    return Array.from({ length: 7 }, (_, index) => {
      const start = today - (6 - index) * DAY;
      const meters = this.all
        .filter((run) => run.startedAt >= start && run.startedAt < start + DAY)
        .reduce((sum, run) => sum + run.distance, 0);
      return { letter: dayLetter(new Date(start)), meters, isToday: index === 6 };
    });
  }

  get weekMeters(): number {
    return this.week.reduce((sum, day) => sum + day.meters, 0);
  }

  get weekRuns(): number {
    const since = startOfDay(Date.now()) - 6 * DAY;
    return this.all.filter((run) => run.startedAt >= since).length;
  }

  get totalMeters(): number {
    return this.all.reduce((sum, run) => sum + run.distance, 0);
  }
}

const DAY = 86_400_000;

function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function load(): Run[] {
  const stored = ApplicationSettings.getString(KEY);
  if (stored) {
    try {
      return JSON.parse(stored) as Run[];
    } catch {
      // Unreadable: start again from the made-up runs.
    }
  }
  const runs = madeUp();
  ApplicationSettings.setString(KEY, JSON.stringify(runs));
  return runs;
}

// Always the same runs: a small seeded random.
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

function madeUp(): Run[] {
  const next = random(42);
  const today = startOfDay(Date.now());
  // Days ago, and the hour: about every other day for three weeks.
  const days = [1, 2, 4, 6, 8, 9, 11, 13, 15, 16, 18, 20];
  return days.map((ago, index): Run => {
    const distance = Math.round((3 + next() * 7 + (index % 4 === 0 ? 4 : 0)) * 1000);
    const basePace = 290 + next() * 70;
    const splits = Array.from({ length: Math.floor(distance / 1000) }, () => basePace + (next() - 0.5) * 24);
    const rest = ((distance % 1000) / 1000) * basePace;
    const route: Point[] = [];
    for (let meters = 0; meters <= distance; meters += 20) route.push(jitter(along(FUNDIDORA, meters), next));
    const startedAt = today - ago * DAY + (next() < 0.6 ? 6.5 : 19) * 3_600_000 + Math.floor(next() * 40) * 60_000;
    return {
      id: `seed-${index}`,
      startedAt,
      distance,
      duration: Math.round(splits.reduce((sum, split) => sum + split, 0) + rest),
      splits: splits.map(Math.round),
      route: thin(route, 240),
      simulated: true,
    };
  });
}

// GPS is never quite on the line.
function jitter([lat, lng]: Point, next: () => number): Point {
  return [lat + (next() - 0.5) * 0.00004, lng + (next() - 0.5) * 0.00004];
}
