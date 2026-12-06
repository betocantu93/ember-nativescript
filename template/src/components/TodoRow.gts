// One row of the list. NativeList reuses rows as they scroll, so a row shows `@item` and keeps no state of its own.
import type { TOC } from '@ember/component/template-only';

import type { Todo } from '../services/todos.ts';

<template>
  <gridLayout columns='auto, *' class='todo {{if @item.done "done"}}'>
    <label class='check' text={{if @item.done '✓' '○'}} />
    <label col='1' class='todo-title' text={{@item.title}} />
  </gridLayout>
</template> satisfies TOC<{ Args: { item: Todo; index: number } }>;
