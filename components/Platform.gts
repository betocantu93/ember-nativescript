// What only one platform shows, like NativeScript-Vue's <ios> and <android> blocks:
//
//   <IOS><label text='Swipe down to close' /></IOS>
//   <Android><button text='Close' {{on 'tap' @closeModal}} /></Android>
import type { TOC } from '@ember/component/template-only';

import { isAndroid, isIOS } from '../src/platform.ts';

interface Signature {
  Blocks: { default: [] };
}

export const IOS = <template>{{#if (isIOS)}}{{yield}}{{/if}}</template> satisfies TOC<Signature>;
export const Android = <template>{{#if (isAndroid)}}{{yield}}{{/if}}</template> satisfies TOC<Signature>;
