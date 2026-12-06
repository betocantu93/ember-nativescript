// Checked by `pnpm glint`, not run: what the native element types accept and refuse.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import type { NativeEvent } from '../../types/glint.d.ts';
import type { Button, PropertyChangeData, StackLayout, TapGestureEventData } from '@nativescript/core';

import { bind } from '../../src/bind.ts';
import { nativeView } from '../../src/native-view.ts';

const colors = ['red', 'green'];
const when = new Date();
const tapped = (event: NativeEvent<TapGestureEventData>): void => void event.object;
const typed = (event: NativeEvent<PropertyChangeData & { value: string }>): string => event.value;
const returned = (event: NativeEvent): string => event.eventName;
const checked = (event: { value: boolean }): boolean => event.value;

export const Accepted = <template>
  <stackLayout orientation='horizontal' padding='8' isEnabled='false' color='red' backgroundColor='#eee'>
    <listPicker items={{colors}} selectedIndex={{1}} />
    <datePicker date={{when}} minDate={{when}} />
    <switch checked={{true}} {{on 'checkedChange' checked}} />
    <textField text='Hi' hint='Name' maxLength='20' {{on 'textChange' typed}} {{on 'returnPress' returned}} />
    <gridLayout columns='*, auto' rows='auto'>
      <label col='0' row={{0}} text='A' textWrap='true' />
      <button col='1' ios:text='Tap' android:text='Press' {{on 'tap' tapped}} />
    </gridLayout>
    <actionItem ios.position='right' text='Go' />
    <image src='~/logo.png' stretch='aspectFit' width='100' height='50%' />
  </stackLayout>
</template>;

export const Refused = <template>
  {{! @glint-expect-error: not a property of StackLayout }}
  <stackLayout notAProperty='x' />
  {{! @glint-expect-error: items is an array, not a number }}
  <listPicker items={{1}} />
  {{! @glint-expect-error: a date, not a string }}
  <datePicker date={{'tomorrow'}} />
  {{! @glint-expect-error: isEnabled is a boolean; this string can't be written as one }}
  <button isEnabled='maybe' />
  {{! @glint-expect-error: a tap's data has no value }}
  <button {{on 'tap' checked}} />
</template>;

const fadeIn = (view: StackLayout): void => void view.animate({ opacity: 1 });
const pressButton = (view: Button): string => view.text;

export class Bindings extends Component {
  @tracked name = '';

  <template>
    <textField {{bind this 'name'}} />
    {{! @glint-expect-error: not a field of this component }}
    <textField {{bind this 'nope'}} />
    <stackLayout {{nativeView fadeIn}} />
    {{! @glint-expect-error: a stackLayout's view isn't a Button }}
    <stackLayout {{nativeView pressButton}} />
  </template>
}
