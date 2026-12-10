import type { TOC } from '@ember/component/template-only';
import { array } from '@ember/helper';

import Back from '../../../../../components/Back.gts';
import Fetches from '../../../../../components/Fetches.gts';
import Row from '../../../../../components/Row.gts';
import type { FileItem, Project } from '../../../../../data.ts';
import type { Page } from '../../../../../page.ts';

const Files: TOC<Page<{ project: Project; files: FileItem[] }>> = <template>
  <actionBar title='{{@model.project.emoji}} Files'>
    <Back @nav={{@nav}} @text='Projects' />
  </actionBar>
  <scrollView>
    <stackLayout>
      {{#each @model.files as |file|}}
        <Row
          @title={{file.name}}
          @detail={{file.size}}
          @route='main.projects.project.files.file'
          @models={{array @model.project.id file.id}}
        />
      {{/each}}
      <Fetches />
    </stackLayout>
  </scrollView>
</template>;

export default Files;
