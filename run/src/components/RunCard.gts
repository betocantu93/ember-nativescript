// One run in a list: its route traced small, its name, distance, pace and time.
import type { TOC } from '@ember/component/template-only';

import { averagePace, clock, dayAndMonth, km, pace, type Run, runName } from '../lib/geo.ts';

const RunCard = <template>
  <gridLayout class='run-card' columns='76, *' rows='auto, auto' ...attributes>
    <routeSketch rowSpan='2' class='run-card-map' route={{@run.route}} />
    <stackLayout col='1' class='run-card-head'>
      <label class='run-card-date'>{{dayAndMonth @run.startedAt}}</label>
      <label class='run-card-name'>{{runName @run.startedAt}}</label>
    </stackLayout>
    <gridLayout col='1' row='1' columns='auto, *, auto, *, auto' class='run-card-stats'>
      <label class='run-card-km'>{{km @run.distance}} km</label>
      <label col='2' class='run-card-stat'>{{pace (averagePace @run)}}</label>
      <label col='4' class='run-card-stat'>{{clock @run.duration}}</label>
    </gridLayout>
  </gridLayout>
</template> satisfies TOC<{ Args: { run: Run }; Element: Element }>;

export default RunCard;
