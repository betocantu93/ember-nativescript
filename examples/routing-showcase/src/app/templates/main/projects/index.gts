import type { TOC } from '@ember/component/template-only';
import { array } from '@ember/helper';

import Fetches from '../../../components/Fetches.gts';
import Row from '../../../components/Row.gts';
import type { Project } from '../../../data.ts';
import type { Page } from '../../../page.ts';

const Projects: TOC<Page<Project[]>> = <template>
  <actionBar title='Projects' />
  <scrollView>
    <stackLayout>
      <label class='section' text='Your projects' />
      {{#each @model as |project|}}
        <Row
          @title='{{project.emoji}}  {{project.name}}'
          @detail='Project {{project.id}}'
          @route='main.projects.project'
          @models={{array project.id}}
        />
      {{/each}}
      <Fetches />
    </stackLayout>
  </scrollView>
</template>;

export default Projects;
