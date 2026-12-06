// A feed that never ends: day headers and posts, two kinds of row on one ListView. A tap on a post selects it; reaching
// the end loads the next day.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { hash } from '@ember/helper';
import type { TOC } from '@ember/component/template-only';

import NativeList from './NativeList.gts';

export interface Header {
  kind: 'header';
  title: string;
}

export interface Post {
  kind: 'post';
  id: string;
  text: string;
}

export type Entry = Header | Post;

const POSTS_PER_DAY = 8;
const MAX_DAYS = 30;

export function day(number: number): Entry[] {
  const posts = Array.from({ length: POSTS_PER_DAY }, (_, index): Post => ({
    kind: 'post',
    id: `${number}-${index + 1}`,
    text: `Ride ${index + 1} on day ${number}`,
  }));
  return [{ kind: 'header', title: `Day ${number}` }, ...posts];
}

const HeaderRow = <template>
  <label class='feed-header'>{{@item.title}}</label>
</template> satisfies TOC<{ Args: { item: Header } }>;

const PostRow = <template>
  <stackLayout class='feed-post'><label class='feed-text'>{{@item.text}}</label></stackLayout>
</template> satisfies TOC<{ Args: { item: Post } }>;

export default class Feed extends Component {
  @tracked entries: Entry[] = [...day(1), ...day(2)];
  @tracked selected?: Post;
  days = 2;

  kindOf = (entry: Entry): string => entry.kind;

  select = (entry: Entry): void => {
    if (entry.kind === 'post') this.selected = entry;
  };

  loadMore = (): void => {
    if (this.days >= MAX_DAYS) return;
    this.days++;
    this.entries = [...this.entries, ...day(this.days)];
  };

  <template>
    <actionBar title={{if this.selected this.selected.text 'Feed'}} />
    <NativeList
      id='feed'
      @items={{this.entries}}
      @rows={{hash header=HeaderRow post=PostRow}}
      @rowKind={{this.kindOf}}
      @onItemTap={{this.select}}
      @onLoadMore={{this.loadMore}}
    />
  </template>
}
