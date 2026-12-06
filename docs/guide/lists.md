# Long lists

`{{#each}}` builds a view for every row: fine for a screenful, not for a thousand. NativeScript's `ListView` keeps only
the cells on screen. When one scrolls away, the list hands its container back to show another row. `NativeList`
drives that from Ember:

```gts
import { NativeList } from 'ember-nativescript';

<template>
  <NativeList @items={{this.contacts}} @row={{ContactRow}} @onItemTap={{this.open}} @onLoadMore={{this.fetchMore}} />
</template>
```

```gts
// ContactRow.gts
import type { TOC } from '@ember/component/template-only';

<template>
  <gridLayout columns='auto, *' class='contact'>
    <image src={{@item.photo}} class='avatar' />
    <label col='1' text={{@item.name}} />
  </gridLayout>
</template> satisfies TOC<{ Args: { item: Contact; index: number } }>;
```

| Argument            |                                                                       |
| ------------------- | --------------------------------------------------------------------- |
| `@items`            | the rows: an array, or a tracked array whose items change             |
| `@row`              | the component for one row; it gets `@item` and `@index`               |
| `@rows`, `@rowKind` | several kinds of rows (below)                                         |
| `@onItemTap`        | a tap on a row, outside any button in it; gets the item and its index |
| `@onLoadMore`       | the last row was shown: time to fetch more                            |

Other attributes go to the `listView`: `row='2'`, `class`, `separatorColor`, `rowHeight`.

## How it recycles

- Each cell is a render root of its own: `@row` is rendered once into the container the list made, with `@item` and
  `@index` read from tracked state.
- When the list recycles the container, only that state changes, and Glimmer updates the cell in place, inside a run
  loop, so it's done before the list measures it. No views are made while scrolling.
- `@items` changing sets the row count and refreshes the list.
- Destroying the list destroys every cell's render and its listeners.

::: warning A row keeps no state
The same row component shows other items as cells are recycled. Anything per item (a star, an expanded flag) belongs
on the item, not in the row.
:::

## Rows of several kinds

One component per kind, and a function that picks it. They map to ListView's `itemTemplates` and
`itemTemplateSelector`, so a cell is only reused for a row of its kind:

```gts
import { hash } from '@ember/helper';

<template>
  <NativeList @items={{this.entries}} @rows={{hash header=DayHeader post=PostRow}} @rowKind={{this.kindOf}} />
</template>
```

```ts
kindOf = (entry: Entry) => (entry.type === 'day' ? 'header' : 'post');
```

## Examples

In the repository: `components/Contacts.gts` is a thousand contacts with a star each, and `components/Feed.gts` an
endless feed of day headers and posts. `tests/list.test.ts` scrolls them through a fake list that recycles the way
ListView does. In a browser, the web adapter recycles cells the same way: see [In a browser](/guide/web#long-lists).
