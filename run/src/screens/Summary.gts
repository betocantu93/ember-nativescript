// A finished run: the route framed on the map, the numbers, records it broke, and each kilometer's split as a bar
// (longer is faster, the fastest in volt).
import Component from '@glimmer/component';
import { on } from '@ember/modifier';
import { service } from '@ember/service';
import { type Navigator, nativeView } from 'ember-nativescript';

import Stat from '../components/Stat.gts';
import { averagePace, clock, dayAndMonth, km, pace, type Run, runName } from '../lib/geo.ts';
import { bare, grow, rise } from '../lib/ui.ts';
import type RunsService from '../services/runs.ts';

interface Signature {
  Args: { nav: Navigator; runId: string; fresh?: boolean };
}

interface SplitRow {
  km: number;
  pace: string;
  width: `${number}%`;
  fastest: boolean;
}

// Roughly: kilocalories per kilogram per kilometer, for someone of 70 kg.
const KCAL_PER_KM = 1.036 * 70;

const growAfter = (index: number) => grow('right', 200 + index * 60);

export default class Summary extends Component<Signature> {
  @service declare runs: RunsService;

  get run(): Run {
    return this.runs.find(this.args.runId)!;
  }

  get calories(): string {
    return String(Math.round((this.run.distance / 1000) * KCAL_PER_KM));
  }

  get records(): string[] {
    const others = this.runs.all.filter((run) => run.id !== this.run.id);
    if (others.length === 0) return ['Tu primera carrera'];
    const records: string[] = [];
    if (others.every((run) => run.distance < this.run.distance)) records.push('Tu carrera más larga');
    const mine = averagePace(this.run);
    const paces = others.filter((run) => run.distance >= 1000).map(averagePace);
    if (this.run.distance >= 1000 && paces.every((other) => mine < other)) records.push('Tu ritmo más rápido');
    return records;
  }

  get splits(): SplitRow[] {
    const splits = this.run.splits;
    const fastest = Math.min(...splits);
    const slowest = Math.max(...splits);
    return splits.map((seconds, index) => ({
      km: index + 1,
      pace: pace(seconds),
      // The slowest still gets a bar: from 55% to 100%.
      width: `${Math.round(100 - ((seconds - fastest) / (slowest - fastest || 1)) * 45)}%`,
      fastest: seconds === fastest,
    }));
  }

  close = (): void => this.args.nav.back();

  <template>
    <gridLayout class='screen' {{nativeView (bare)}}>
      <scrollView>
        <stackLayout>
          <gridLayout class='summary-map' rows='*, auto'>
            <mapView rowSpan='2' route={{this.run.route}} />
            <stackLayout row='1' class='summary-fade' />
          </gridLayout>

          <stackLayout class='summary-body'>
            <label class='eyebrow'>{{dayAndMonth this.run.startedAt}}{{if this.run.simulated ' · SIMULADA'}}</label>
            <label class='summary-title'>{{runName this.run.startedAt}}</label>
            <label class='distance summary-distance' {{nativeView (rise 100)}}>{{km this.run.distance}}</label>
            <label class='unit'>KILÓMETROS</label>

            <gridLayout columns='*, *, *' class='stats'>
              <Stat @value={{pace (averagePace this.run)}} @label='Ritmo prom.' />
              <Stat col='1' @value={{clock this.run.duration}} @label='Tiempo' />
              <Stat col='2' @value={{this.calories}} @label='Calorías' />
            </gridLayout>

            {{#each this.records as |record|}}
              <label class='record' {{nativeView (rise 300)}}>🏆 {{record}}</label>
            {{/each}}

            {{#if this.splits.length}}
              <label class='section'>Parciales</label>
              {{#each this.splits as |split index|}}
                <gridLayout columns='40, *, 64' class='split'>
                  <label class='split-km'>{{split.km}}</label>
                  <gridLayout col='1' class='split-track'>
                    <stackLayout
                      class='split-bar {{if split.fastest "split-bar-fastest"}}'
                      width={{split.width}}
                      {{nativeView (growAfter index)}}
                    />
                  </gridLayout>
                  <label col='2' class='split-pace'>{{split.pace}}</label>
                </gridLayout>
              {{/each}}
            {{/if}}
          </stackLayout>
        </stackLayout>
      </scrollView>
      <label class='close' {{on 'tap' this.close}}>{{if @fresh 'Listo' '‹ Atrás'}}</label>
    </gridLayout>
  </template>
}
