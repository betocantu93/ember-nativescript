// A number and what it is, the way the stats under a run read.
import type { TOC } from '@ember/component/template-only';

const Stat = <template>
  <stackLayout class='stat' ...attributes>
    <label class='stat-value'>{{@value}}</label>
    <label class='stat-label'>{{@label}}</label>
  </stackLayout>
</template> satisfies TOC<{ Args: { value: string; label: string }; Element: Element }>;

export default Stat;
