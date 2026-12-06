// A modifier from a function, through Ember's public modifier manager API, without depending on ember-modifier.
// The function runs when the element is inserted and again whenever tracked state it read changes. If it returns a
// function, that runs before the next run and when the element is destroyed.
import { capabilities, setModifierManager } from '@ember/modifier';
import type { ModifierLike } from '@glint/template';

type Cleanup = void | (() => void);

interface State {
  element: Element | null;
  cleanup: Cleanup;
}

interface Args {
  positional: unknown[];
  named: Record<string, unknown>;
}

export function modifier<Positional extends unknown[], Named extends object = Record<string, never>>(
  run: (element: Element, positional: Positional, named: Named) => Cleanup,
): ModifierLike<{ Element: Element; Args: { Positional: Positional; Named: Named } }> {
  const call = (state: State, args: Args): void => {
    state.cleanup?.();
    state.cleanup = run(state.element!, args.positional as Positional, { ...args.named } as Named);
  };

  return setModifierManager(
    () => ({
      capabilities: capabilities('3.22'),
      createModifier: (): State => ({ element: null, cleanup: undefined }),
      installModifier(state: State, element: Element, args: Args) {
        state.element = element;
        call(state, args);
      },
      updateModifier: call,
      destroyModifier(state: State) {
        state.cleanup?.();
        state.cleanup = undefined;
      },
    }),
    {},
  ) as never;
}
