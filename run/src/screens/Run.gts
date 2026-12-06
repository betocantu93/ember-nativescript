// The run itself: the map follows the runner under a panel with the distance, pace and time. 3, 2, 1 to start, a
// banner at each kilometer, pause, and hold to finish.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import type Owner from '@ember/owner';
import { service } from '@ember/service';
import type { View } from '@nativescript/core';
import { type Navigator, nativeView } from 'ember-nativescript';

import HoldButton from '../components/HoldButton.gts';
import Stat from '../components/Stat.gts';
import { clock, km, pace } from '../lib/geo.ts';
import { bare, pop, rise } from '../lib/ui.ts';
import { haptic } from '../native/device.ts';
import type RunsService from '../services/runs.ts';
import type TrackerService from '../services/tracker.ts';
import Summary from './Summary.gts';

interface Signature {
  Args: { nav: Navigator; simulated: boolean };
}

export default class RunScreen extends Component<Signature> {
  @service declare tracker: TrackerService;
  @service declare runs: RunsService;
  @tracked count = 3;
  #countdown?: ReturnType<typeof setInterval>;

  constructor(owner: Owner, args: Signature['Args']) {
    super(owner, args);
    haptic('tick');
    this.#countdown = setInterval(() => {
      this.count--;
      if (this.count > 0) haptic('tick');
      else {
        clearInterval(this.#countdown);
        this.tracker.start(this.args.simulated);
        haptic('heavy');
      }
    }, 1000);
  }

  override willDestroy(): void {
    super.willDestroy();
    clearInterval(this.#countdown);
    if (this.tracker.state !== 'idle') this.tracker.discard();
  }

  get counting(): boolean {
    return this.count > 0;
  }

  get source(): string {
    return this.args.simulated ? 'SIMULADO ×10 · FUNDIDORA' : 'GPS';
  }

  // A new function for each number, so the modifier runs again and each one lands.
  popCount = (_count: number) => (view: View) => pop(view);

  pause = (): void => this.tracker.pause();
  resume = (): void => this.tracker.resume();

  finish = (): void => {
    const run = this.tracker.finish();
    if (!run) {
      this.args.nav.back();
      return;
    }
    this.runs.save(run);
    this.args.nav.navigate(Summary, {
      name: 'summary',
      args: { runId: run.id, fresh: true },
      transition: { name: 'slideTop', duration: 320 },
    });
  };

  <template>
    <gridLayout rows='auto, *, auto' class='run' {{nativeView (bare true)}}>
      <mapView rowSpan='3' route={{this.tracker.route}} follow='true' />

      <stackLayout row='0' class='run-top'>
        <label class='chip'>{{this.source}}</label>
        {{#if this.tracker.error}}
          <label class='chip chip-error'>{{this.tracker.error}}</label>
        {{/if}}
      </stackLayout>

      {{#if this.tracker.lastSplit}}
        <stackLayout row='1' class='split-toast' {{nativeView (rise)}}>
          <label class='split-toast-km'>KILÓMETRO {{this.tracker.lastSplit.km}}</label>
          <label class='split-toast-pace'>{{pace this.tracker.lastSplit.seconds}}</label>
        </stackLayout>
      {{/if}}

      <stackLayout row='2' class='panel'>
        <label class='distance'>{{km this.tracker.distance}}</label>
        <label class='unit'>KILÓMETROS</label>
        <gridLayout columns='*, *, *' class='stats'>
          <Stat @value={{pace this.tracker.currentPace}} @label='Ritmo' />
          <Stat col='1' @value={{clock this.tracker.elapsed}} @label='Tiempo' />
          <Stat col='2' @value={{pace this.tracker.averagePace}} @label='Promedio' />
        </gridLayout>

        {{#if this.tracker.isRunning}}
          <label class='round-button pause' {{on 'tap' this.pause}}>❚❚</label>
        {{else if this.counting}}
          <label class='round-button waiting'>…</label>
        {{else}}
          <gridLayout columns='*, *' class='paused-controls' {{nativeView (rise)}}>
            <label class='resume' {{on 'tap' this.resume}}>Reanudar</label>
            <HoldButton col='1' @label='Mantén para terminar' @onHold={{this.finish}} />
          </gridLayout>
        {{/if}}
      </stackLayout>

      {{#if this.counting}}
        <gridLayout rowSpan='3' class='countdown'>
          <label class='countdown-number' {{nativeView (this.popCount this.count)}}>{{this.count}}</label>
        </gridLayout>
      {{/if}}
    </gridLayout>
  </template>
}
