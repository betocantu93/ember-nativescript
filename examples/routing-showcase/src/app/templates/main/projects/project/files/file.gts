import type { TOC } from '@ember/component/template-only';

import Back from '../../../../../components/Back.gts';
import type { FileItem } from '../../../../../data.ts';
import type { Page } from '../../../../../page.ts';

const File: TOC<Page<FileItem>> = <template>
  <actionBar title={{@model.name}}>
    <Back @nav={{@nav}} @text='Files' />
  </actionBar>
  <stackLayout>
    <label class='h1' text={{@model.name}} />
    <label class='muted pad' text={{@model.size}} />
  </stackLayout>
</template>;

export default File;
