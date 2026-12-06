// Home: this week in columns, the last runs, and the button that starts one. The switch under it picks the phone's
// GPS or the simulated runner.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { service } from '@ember/service';
import { type Navigator, nativeView } from 'ember-nativescript';

import RunCard from '../components/RunCard.gts';
import WeekBars from '../components/WeekBars.gts';
import { km, type Run } from '../lib/geo.ts';
import { bare, pulse, rise } from '../lib/ui.ts';
import { haptic } from '../native/device.ts';
import type RunsService from '../services/runs.ts';
import History from './History.gts';
import RunScreen from './Run.gts';
import Summary from './Summary.gts';

const DAYS = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
const MONTHS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

const riseAfter = (index: number) => rise(250 + index * 80);

export default class Today extends Component<{ Args: { nav: Navigator } }> {
  @service declare runs: RunsService;
  @tracked simulated = true;

  get date(): string {
    const now = new Date();
    return `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
  }

  get recent(): Run[] {
    return this.runs.all.slice(0, 3);
  }

  useGps = (gps: boolean): void => {
    this.simulated = !gps;
    haptic('tick');
  };

  start = (): void => {
    haptic('heavy');
    this.args.nav.navigate(RunScreen, {
      name: 'run',
      args: { simulated: this.simulated },
      backstackVisible: false,
      transition: { name: 'fade', duration: 220 },
    });
  };

  open = (run: Run): void => {
    this.args.nav.navigate(Summary, { name: 'summary', args: { runId: run.id } });
  };

  openHistory = (): void => {
    this.args.nav.navigate(History, { name: 'history' });
  };

  <template>
    <gridLayout rows='*, auto' class='screen' {{nativeView (bare)}}>
      <scrollView>
        <stackLayout class='today'>
          <label class='eyebrow'>{{this.date}}</label>
          <label class='display'>Correr</label>

          <stackLayout class='card' {{nativeView (rise 80)}}>
            <gridLayout columns='*, auto'>
              <stackLayout>
                <label class='card-title'>Esta semana</label>
                <label class='card-number'>{{km this.runs.weekMeters}} km</label>
              </stackLayout>
              <label col='1' class='card-aside'>{{this.runs.weekRuns}} carreras</label>
            </gridLayout>
            <WeekBars @days={{this.runs.week}} />
          </stackLayout>

          <gridLayout columns='*, auto' class='section-head'>
            <label class='section'>Recientes</label>
            <label col='1' class='link' {{on 'tap' this.openHistory}}>Ver todas</label>
          </gridLayout>
          {{#each this.recent as |run index|}}
            <RunCard @run={{run}} {{on 'tap' (fn this.open run)}} {{nativeView (riseAfter index)}} />
          {{/each}}
        </stackLayout>
      </scrollView>

      <stackLayout row='1' class='start-area'>
        <gridLayout columns='*, *' class='source'>
          <label
            class='source-option {{unless this.simulated "source-on"}}'
            text='GPS'
            {{on 'tap' (fn this.useGps true)}}
          />
          <label
            col='1'
            class='source-option {{if this.simulated "source-on"}}'
            text='Simulado ×10'
            {{on 'tap' (fn this.useGps false)}}
          />
        </gridLayout>
        <gridLayout class='start-wrap'>
          <stackLayout class='start-ring' isUserInteractionEnabled='false' {{nativeView pulse}} />
          <label class='start' {{on 'tap' this.start}}>EMPEZAR</label>
        </gridLayout>
      </stackLayout>
    </gridLayout>
  </template>
}
