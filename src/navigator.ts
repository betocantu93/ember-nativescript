// A tiny stack navigator. Each screen is a component rendered into its own <page>; pushing shows that
// page through the host (NativeScript's Frame on a device, an array in tests), and going back pops it
// and destroys its render, so its listeners and views are let go.

import { tracked } from '@glimmer/tracking';

import type { NativeDocument } from './dom.ts';
import { type NativeRoot, renderNative } from './render.ts';

export interface FrameHost<View = unknown> {
  show(page: View, options: { animated: boolean }): void;
  back(): void;
}

interface Screen {
  name: string;
  root: NativeRoot;
}

export class Navigator {
  @tracked depth = 0;
  readonly #stack: Screen[] = [];

  constructor(
    readonly document: NativeDocument,
    readonly host: FrameHost,
    readonly owner: object = {},
  ) {}

  get current(): string | undefined {
    return this.#stack.at(-1)?.name;
  }

  push = (component: object, args: Record<string, unknown> = {}, name = 'screen'): NativeRoot => {
    const root = renderNative(component, {
      document: this.document,
      root: 'page',
      owner: this.owner,
      args: { ...args, nav: this },
    });
    this.#stack.push({ name, root });
    this.depth = this.#stack.length;
    this.host.show(root.view, { animated: this.#stack.length > 1 });
    return root;
  };

  back = (): void => {
    if (this.#stack.length < 2) return;
    const screen = this.#stack.pop()!;
    this.depth = this.#stack.length;
    this.host.back();
    screen.root.destroy();
  };

  get canGoBack(): boolean {
    return this.depth > 1;
  }
}
