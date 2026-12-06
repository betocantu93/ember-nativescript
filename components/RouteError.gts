// What a route shows when it can't show its own screen, in the full Ember Application: the reason, on the screen and
// in the console, instead of a crash.
import type { TOC } from '@ember/component/template-only';

const RouteError: TOC<{ Args: { message: string } }> = <template>
  <actionBar title='Error' />
  <stackLayout padding='16'>
    <label id='ember-nativescript-error' textWrap='true' color='#c62828' text={{@message}} />
  </stackLayout>
</template>;

export default RouteError;
