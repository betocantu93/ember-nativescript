// The page's back button, in its action bar: there when a back from the page has somewhere to go. At the root of a
// nested stack (a project's board), it leaves the page that holds the stack.
import type { TOC } from '@ember/component/template-only';
import { on } from '@ember/modifier';
import type { EntryNavigation } from 'ember-nativescript/routing';

const Back: TOC<{ Args: { nav: EntryNavigation; text?: string } }> = <template>
  {{#if @nav.canGoBack}}
    <navigationButton class='back' text={{if @text @text 'Back'}} {{on 'tap' @nav.back}} />
  {{/if}}
</template>;

export default Back;
