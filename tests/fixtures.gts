// Templates for the tests: what a native toolkit lacks (limits.test.ts), and attributes and composite views
// (elements.test.ts).
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { htmlSafe } from '@ember/template';
import { on } from '@ember/modifier';
import { service } from '@ember/service';

import { Android, IOS } from '../components/Platform.gts';
import { bind } from '../src/bind.ts';
import { nativeView } from '../src/native-view.ts';
import type { Navigator } from '../src/navigator.ts';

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

/** The last instance of each stateful fixture, so a test can change its state. */
export const instances: { form?: Form; composite?: Composite; bound?: Bound } = {};

// Dynamic attributes as values, static ones as strings, and attributes for one platform.
export class Form extends Component {
  constructor(owner: object, args: object) {
    super(owner as never, args);
    instances.form = this;
  }

  @tracked fruits = ['Apple', 'Banana'];
  @tracked selected = 1;
  @tracked on = true;
  date = new Date('2026-01-02T00:00:00.000Z');

  <template>
    <stackLayout>
      <listPicker id='picker' items={{this.fruits}} selectedIndex={{this.selected}} />
      <datePicker id='date' date={{this.date}} />
      <switch id='switch' checked={{this.on}} />
      <label id='static' text='5' />
      <label id='platform' ios:text='iPhone' android:text='Android' />
    </stackLayout>
  </template>
}

// Children that go into properties of their parent: a page's ActionBar and its items, a label's FormattedString and
// its spans, a SegmentedBar's and a TabView's items.
export class Composite extends Component {
  constructor(owner: object, args: object) {
    super(owner as never, args);
    instances.composite = this;
  }

  @tracked editing = false;
  @tracked segments = ['Day', 'Week'];

  <template>
    <actionBar id='bar' title='Inbox'>
      <navigationButton id='nav' text='Back' />
      {{#if this.editing}}
        <actionItem id='done' text='Done' />
      {{/if}}
      <actionItem id='compose' text='Compose' ios.position='right' />
    </actionBar>
    <stackLayout id='body'>
      <label id='rich'><formattedString><span text='Bold ' fontWeight='bold' /><span
          >plain</span></formattedString></label>
      <segmentedBar id='segments'>
        {{#each this.segments as |segment|}}
          <segmentedBarItem title={{segment}} />
        {{/each}}
      </segmentedBar>
      <tabView id='tabs'>
        <tabViewItem title='One'><label>First</label></tabViewItem>
        <tabViewItem title='Two'><label>Second</label></tabViewItem>
      </tabView>
    </stackLayout>
  </template>
}

/** A screen that reaches the navigator as a service instead of through @nav. */
export class Where extends Component {
  @service declare navigator: Navigator;

  next = (): void => {
    this.navigator.navigate(Where, { name: `where-${this.navigator.depth + 1}` });
  };

  <template>
    <stackLayout>
      <label id='where'>{{this.navigator.current}} of {{this.navigator.depth}}</label>
      <button id='next' {{on 'tap' this.next}}>Next</button>
    </stackLayout>
  </template>
}

/** Keeps the events its button gets. */
export const events: Array<{ currentTarget: Element; eventName?: string }> = [];
const keep = (event: { currentTarget: Element }): void => void events.push(event);
export const Tapper = <template>
  <stackLayout><button id='tapper' {{on 'tap' keep}} /></stackLayout>
</template>;

/** A decoration whose native code throws, before a button that still has to answer. */
const fails = (): void => {
  throw new ReferenceError("Can't find variable: FLT_MAX");
};
export const FailingDecoration = <template>
  <gridLayout>
    <stackLayout id='ring' {{nativeView fails}} />
    <button id='tapper' {{on 'tap' keep}} />
  </gridLayout>
</template>;

/** A view whose native view comes later, like one on a page being navigated to. */
export const seen: unknown[] = [];
const see = (view: unknown): (() => void) => {
  seen.push(view);
  return () => seen.push('gone');
};
export const LateView = <template><lateView id='late' {{nativeView see}} /></template>;

/** Two-way bindings, a native view handed out, platform blocks and gestures. */
export class Bound extends Component {
  @tracked name = 'Ada';
  @tracked notify = true;
  @tracked volume = 3;
  @tracked swipes: string[] = [];
  views: unknown[] = [];
  released: unknown[] = [];

  keep = (view: unknown): (() => void) => {
    this.views.push(view);
    return () => this.released.push(view);
  };

  swiped = (event: { direction: number }): void => {
    this.swipes = [...this.swipes, String(event.direction)];
  };

  constructor(owner: object, args: object) {
    super(owner as never, args as never);
    instances.bound = this;
  }

  <template>
    <stackLayout>
      <textField id='name' {{bind this 'name'}} />
      <switch id='notify' {{bind this 'notify'}} />
      <slider id='volume' {{bind this 'volume'}} />
      <label id='summary' {{nativeView this.keep}}>{{this.name}} {{this.notify}} {{this.volume}}</label>
      <IOS><label id='ios-only' text='iOS' /></IOS>
      <Android><label id='android-only' text='Android' /></Android>
      <stackLayout id='swipeable' {{on 'swipe' this.swiped}}>
        <label id='swipes'>{{this.swipes.length}}</label>
      </stackLayout>
    </stackLayout>
  </template>
}
