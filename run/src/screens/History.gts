// Every run, by month, on NativeScript's ListView: rows recycled as they scroll, two kinds of row.
import Component from '@glimmer/component';
import { hash } from '@ember/helper';
import { on } from '@ember/modifier';
import { service } from '@ember/service';
import type { TOC } from '@ember/component/template-only';
import { type Navigator, NativeList, nativeView } from 'ember-nativescript';

import RunCard from '../components/RunCard.gts';
import { km, monthTitle, type Run } from '../lib/geo.ts';
import { bare } from '../lib/ui.ts';
import type RunsService from '../services/runs.ts';
import Summary from './Summary.gts';

interface Month {
  kind: 'month';
  title: string;
  meters: number;
}

interface RunEntry {
  kind: 'run';
  run: Run;
}

type Entry = Month | RunEntry;

const MonthRow = <template>
  <gridLayout columns='*, auto' class='month'>
    <label class='month-title'>{{@item.title}}</label>
    <label col='1' class='month-total'>{{km @item.meters}} km</label>
  </gridLayout>
</template> satisfies TOC<{ Args: { item: Month } }>;

const RunRow = <template>
  <stackLayout class='history-row'><RunCard @run={{@item.run}} /></stackLayout>
</template> satisfies TOC<{ Args: { item: RunEntry } }>;

export default class History extends Component<{ Args: { nav: Navigator } }> {
  @service declare runs: RunsService;

  get entries(): Entry[] {
    const entries: Entry[] = [];
    let month: Month | undefined;
    for (const run of this.runs.all) {
      const title = monthTitle(run.startedAt);
      if (month?.title !== title) {
        month = { kind: 'month', title, meters: 0 };
        entries.push(month);
      }
      month.meters += run.distance;
      entries.push({ kind: 'run', run });
    }
    return entries;
  }

  kindOf = (entry: Entry): string => entry.kind;

  open = (entry: Entry): void => {
    if (entry.kind === 'run') this.args.nav.navigate(Summary, { name: 'summary', args: { runId: entry.run.id } });
  };

  back = (): void => this.args.nav.back();

  <template>
    <gridLayout rows='auto, *' class='screen' {{nativeView (bare)}}>
      <stackLayout class='history-head'>
        <label class='link' {{on 'tap' this.back}}>‹ Hoy</label>
        <label class='display'>Historial</label>
        <label class='history-total'>{{km this.runs.totalMeters}} km en {{this.runs.all.length}} carreras</label>
      </stackLayout>
      <NativeList
        row='1'
        class='history-list'
        separatorColor='transparent'
        @items={{this.entries}}
        @rows={{hash month=MonthRow run=RunRow}}
        @rowKind={{this.kindOf}}
        @onItemTap={{this.open}}
      />
    </gridLayout>
  </template>
}
