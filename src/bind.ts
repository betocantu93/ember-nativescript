// Two-way binding for the views that hold a value, like Vue's v-model:
//
//   <textField {{bind this 'name'}} />
//   <switch {{bind this.settings 'notifications'}} />
//   <slider {{bind this 'volume'}} />
//
// The view's property follows the tracked field, and the field follows the user: the modifier listens to the
// property's change event (`textChange`, `checkedChange`…) and writes the new value back. Which property depends on the
// tag; `property=` picks another one.
import type { ModifierLike } from '@glint/template';

import type { NativeElement } from './dom.ts';
import { modifier } from './modifier.ts';

const VALUE_PROPERTY: Record<string, string> = {
  textField: 'text',
  textView: 'text',
  searchBar: 'text',
  switch: 'checked',
  slider: 'value',
  datePicker: 'date',
  timePicker: 'time',
  listPicker: 'selectedIndex',
  segmentedBar: 'selectedIndex',
  tabView: 'selectedIndex',
};

interface ChangeData {
  value: unknown;
}

const bindModifier = modifier<[target: Record<string, unknown>, key: string], { property?: string }>(
  (element, [target, key], { property }) => {
    const native = element as unknown as NativeElement;
    const name = property ?? VALUE_PROPERTY[native.localName];
    if (!name) {
      throw new Error(
        `[ember-nativescript] {{bind}} doesn't know which property of <${native.localName}> holds its value; pass property=.`,
      );
    }

    const value = target[key];
    // Don't write back what the user just typed: setting a TextField's text moves the cursor.
    if (native.properties.get(name) !== value) native.setProperty(name, value);

    const changed = (data: unknown): void => {
      const next = (data as ChangeData).value;
      native.properties.set(name, next);
      if (target[key] !== next) target[key] = next;
    };
    native.addEventListener(`${name}Change`, changed);
    return () => native.removeEventListener(`${name}Change`, changed);
  },
);

/** `{{bind object 'field'}}`: the field must be one of the object's own, and tracked. */
export const bind = bindModifier as unknown as abstract new <
  Target extends object,
  Key extends keyof Target & string,
>() => InstanceType<
  ModifierLike<{ Element: Element; Args: { Positional: [target: Target, key: Key]; Named: { property?: string } } }>
>;
