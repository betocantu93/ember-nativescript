// The Pace demo app (run/) rendered on fake views: its screens, services and navigation, without a phone. The
// native parts (map, GPS, haptics, animations) are stand-ins here; they run only on a device.
import { renderSettled } from '@ember/renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FAKE_TAGS, type FakeView } from '../src/fake-adapter.ts';
import { Navigator } from '../src/navigator.ts';
import { createOwner } from '../src/owner.ts';
import { FakeFrame, fire, setup } from './helpers.ts';

const settings = new Map<string, string>();

vi.mock('@nativescript/core', () => ({
  ApplicationSettings: {
    getString: (key: string) => settings.get(key),
    setString: (key: string, value: string) => settings.set(key, value),
  },
}));
vi.mock('ember-nativescript', async () => ({
  nativeView: (await import('../src/native-view.ts')).nativeView,
  NativeList: (await import('../components/NativeList.gts')).default,
}));
vi.mock('../run/src/native/device.ts', () => ({ haptic: () => undefined, keepAwake: () => undefined }));
vi.mock('../run/src/native/location.ts', () => ({ watchLocation: () => () => undefined }));
vi.mock('../run/src/lib/ui.ts', () => {
  const nothing = () => () => undefined;
  return { bare: nothing, grow: nothing, rise: nothing, pulse: () => undefined, pop: () => undefined };
});

const { default: Today } = await import('../run/src/screens/Today.gts');
const { default: RunsService } = await import('../run/src/services/runs.ts');
const { default: TrackerService } = await import('../run/src/services/tracker.ts');

FAKE_TAGS.add('mapView').add('routeSketch');

function start() {
  const { document } = setup();
  const frame = new FakeFrame();
  const owner = createOwner({ services: { runs: RunsService, tracker: TrackerService } });
  const nav = new Navigator(document, frame, owner);
  nav.navigate(Today, { name: 'today' });
  return { frame, nav, owner };
}

// Views whose class list has `name`, depth first.
function byClass(view: FakeView, name: string): FakeView[] {
  const found: FakeView[] = [];
  const visit = (each: FakeView): void => {
    if ((each.props.get('class') ?? '').split(/\s+/).includes(name)) found.push(each);
    for (const child of each.children) visit(child);
  };
  visit(view);
  return found;
}

const text = (view: FakeView, name: string): string[] => byClass(view, name).map((each) => each.text ?? '');

describe('Pace, the running demo', () => {
  beforeEach(() => {
    settings.clear();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(new Date('2026-12-06T09:00:00'));
  });

  afterEach(() => vi.useRealTimers());

  it('shows the week, the last three runs, and keeps the made-up runs', async () => {
    const { frame } = start();
    await renderSettled();
    const today = frame.top;

    expect(text(today, 'eyebrow')).toEqual(['DOMINGO 6 DIC']);
    expect(text(today, 'week-letter')).toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D']);
    expect(byClass(today, 'run-card')).toHaveLength(3);
    expect(text(today, 'run-card-name')[0]).toMatch(/^Sábado por la (mañana|noche)$/);
    expect(JSON.parse(settings.get('pace.runs.v1')!)).toHaveLength(12);
  });

  it('runs a simulated kilometer, splits the first kilometer, and saves it', async () => {
    const { frame, owner } = start();
    await renderSettled();
    await fire(byClass(frame.top, 'start')[0]!);
    const run = frame.top;
    expect(text(run, 'chip')).toEqual(['SIMULADO ×10 · FUNDIDORA']);

    // 3, 2, 1.
    expect(text(run, 'countdown-number')).toEqual(['3']);
    await vi.advanceTimersByTimeAsync(3000);
    await renderSettled();
    expect(byClass(run, 'countdown')).toHaveLength(0);

    // Ten times real time: a kilometer at about 5'10" takes about 31 s, and its banner stays 4 s.
    await vi.advanceTimersByTimeAsync(33_000);
    await renderSettled();
    const tracker = owner.lookup('service:tracker') as InstanceType<typeof TrackerService>;
    expect(tracker.distance).toBeGreaterThan(1000);
    expect(tracker.splits).toHaveLength(1);
    expect(tracker.splits[0]).toBeGreaterThan(285);
    expect(tracker.splits[0]).toBeLessThan(335);
    expect(text(run, 'split-toast-km')).toEqual(['KILÓMETRO 1']);
    expect(text(run, 'distance')[0]).toMatch(/^1\.0\d$/);

    // Pause, then hold to finish.
    await fire(byClass(run, 'pause')[0]!);
    expect(tracker.state).toBe('paused');
    expect(text(run, 'resume')).toEqual(['Reanudar']);
    expect(byClass(run, 'hold')).toHaveLength(1);
    // Holding fills the button with a native animation, which calls finish when full.
    const finished = tracker.finish();
    expect(finished!.splits).toHaveLength(1);
    expect(finished!.route.length).toBeGreaterThan(50);
  });

  it('lists every run, and opens one with its records and splits', async () => {
    const { frame, nav } = start();
    await renderSettled();
    await fire(byClass(frame.top, 'link')[0]!);
    const history = frame.top;
    expect(text(history, 'display')).toEqual(['Historial']);
    expect(text(history, 'history-total')[0]).toMatch(/^\d+\.\d\d km en 12 carreras$/);

    nav.back();
    await renderSettled();
    await fire(byClass(frame.top, 'run-card')[0]!);
    const summary = frame.top;
    expect(text(summary, 'summary-title')[0]).toMatch(/^Sábado por la/);
    const splits = text(summary, 'split-pace');
    expect(splits.length).toBeGreaterThan(2);
    for (const split of splits) expect(split).toMatch(/^[4-6]'\d\d"$/);
    expect(byClass(summary, 'split-bar-fastest')).toHaveLength(1);
    expect(text(summary, 'close')).toEqual(['‹ Atrás']);
  });
});
