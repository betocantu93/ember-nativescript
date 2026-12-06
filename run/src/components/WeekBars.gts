// The last seven days as columns, today's in volt. They grow in one after another.
import type { TOC } from '@ember/component/template-only';
import { nativeView } from 'ember-nativescript';

import type { Day } from '../services/runs.ts';
import { grow } from '../lib/ui.ts';

const TALLEST = 96;

const height = (day: Day, days: Day[]): number => {
  const most = Math.max(...days.map((each) => each.meters), 1);
  return day.meters === 0 ? 4 : Math.max(10, Math.round((day.meters / most) * TALLEST));
};

const growAfter = (index: number) => grow('up', 120 + index * 70);

const WeekBars = <template>
  <gridLayout class='week' columns='*, *, *, *, *, *, *' rows='{{TALLEST}}, auto'>
    {{#each @days as |day index|}}
      <stackLayout
        col={{index}}
        class='week-bar {{if day.isToday "week-bar-today"}} {{unless day.meters "week-bar-empty"}}'
        height={{height day @days}}
        {{nativeView (growAfter index)}}
      />
      <label col={{index}} row='1' class='week-letter {{if day.isToday "week-letter-today"}}'>{{day.letter}}</label>
    {{/each}}
  </gridLayout>
</template> satisfies TOC<{ Args: { days: Day[] } }>;

export default WeekBars;
