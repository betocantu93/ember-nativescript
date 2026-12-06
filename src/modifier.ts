// A modifier from a function, through Ember's public modifier manager API, without depending on ember-modifier.
// The function runs when the element is inserted and again whenever tracked state it read changes.
import { capabilities, setModifierManager } from '@ember/modifier';
import type { ModifierLike } from '@glint/template';

interface State {
  element: Element | null;
}

export function modifier<Positional extends unknown[]>(
  run: (element: Element, positional: Positional) => void,
): ModifierLike<{ Element: Element; Args: { Positional: Positional } }> {
  return setModifierManager(
    () => ({
      capabilities: capabilities('3.22'),
      createModifier: (): State => ({ element: null }),
      installModifier(state: State, element: Element, args: { positional: unknown[] }) {
        state.element = element;
        run(element, args.positional as Positional);
      },
      updateModifier(state: State, args: { positional: unknown[] }) {
        run(state.element!, args.positional as Positional);
      },
      destroyModifier() {},
    }),
    {},
  ) as never;
}
