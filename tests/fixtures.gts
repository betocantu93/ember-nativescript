// Templates that use what a native toolkit lacks, for tests/limits.test.ts.
import { htmlSafe } from '@ember/template';

const html = htmlSafe('<b>bold</b>');

export const TripleCurly = <template>
  <stackLayout><label>{{{html}}}</label></stackLayout>
</template>;

export const Svg = <template>
  <stackLayout><svg><circle r='4' /></svg></stackLayout>
</template>;

export const Styled = <template>
  <stackLayout style='background-color: red; padding: 8'><label class='a b'>Styled</label></stackLayout>
</template>;

export const StrayText = <template>
  <stackLayout>Loose text<label>Kept</label></stackLayout>
</template>;

export const UnknownTag = <template>
  <stackLayout><div><label>Inside a div</label></div></stackLayout>
</template>;
