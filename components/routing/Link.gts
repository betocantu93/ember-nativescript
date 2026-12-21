// A link to a route, with the tree's semantics: the `link` modifier on any element, or `<Link>` around its content.
//
//   <gridLayout {{link 'main.projects.project' project.id}}> … </gridLayout>
//   <Link @route='main.inbox.message' @model={{message.id}} as |active|> … </Link>
//
// A tap goes to the route as React Navigation's `navigate` does: when a page below in a focused stack (or another
// tab's page) shows it, the tree goes back to that page, with its models (on the web, through the browser's history);
// otherwise the router goes there. `push=true` (`@push`) puts a new page on the stack of the link's page even when one
// there shows the route; `replace=true` (`@replace`) is the router's `replaceWith`.
//
// On the web the element is a link for the keyboard and for assistive technology (`role="link"`, Tab, Enter,
// `aria-current="page"` when active), and a click with Ctrl, ⌘ or Shift, or the middle button, opens its URL in a new
// tab. It isn't an `<a>`: the browser's own link menu doesn't show.
import Component from '@glimmer/component';
import type RouterService from '@ember/routing/router-service';
import { service } from '@ember/service';
import type { StackLayout } from '@nativescript/core';

import type { NativeElement } from '../../src/dom.ts';
import { modifier } from '../../src/modifier.ts';
import { type LinkMethod, type LinkTarget, NavigationController } from '../../src/routing/controller.ts';
import type { NativeElementFor } from '../../types/glint.d.ts';

interface LinkNamed {
  /** More models, after the positional ones. */
  models?: readonly unknown[];
  query?: Record<string, unknown>;
  push?: boolean;
  replace?: boolean;
}

const methodOf = (named: LinkNamed): LinkMethod => (named.replace ? 'replace' : named.push ? 'push' : 'navigate');

export const link = modifier<[route: string, ...models: unknown[]], LinkNamed>((element, positional, named) => {
  const native = element as unknown as NativeElement;
  const controller = NavigationController.for(native.ownerDocument);
  const [route, ...models] = positional;
  const target: LinkTarget = {
    route,
    models: [...models, ...(named.models ?? [])],
    query: named.query,
    method: methodOf(named),
  };
  const go = (): void => {
    void controller.navigate(target, controller.entryOf(native));
  };
  native.addEventListener('tap', go);
  const offWeb = webLink(native, controller, target, go);
  return () => {
    native.removeEventListener('tap', go);
    offWeb?.();
  };
});

// On the web host the view is a DOM element: a link's role, keys and new-tab clicks. Reading `isActive` here runs the
// modifier again when the router moves, for `aria-current`.
function webLink(
  native: NativeElement,
  controller: NavigationController,
  target: LinkTarget,
  go: () => void,
): (() => void) | undefined {
  const view = native.view;
  if (typeof HTMLElement === 'undefined' || !(view instanceof HTMLElement)) return undefined;
  let href: string;
  try {
    href = controller.hrefFor(target);
  } catch {
    return undefined;
  }
  const active = controller.isActive(target);
  view.setAttribute('role', 'link');
  view.dataset.href = href;
  if (!view.hasAttribute('tabindex')) view.tabIndex = 0;
  if (active) view.setAttribute('aria-current', 'page');
  else view.removeAttribute('aria-current');
  const newTab = (event: MouseEvent): boolean => event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1;
  // Before the adapter's click (which raises `tap`): a click for a new tab isn't a tap.
  const onClick = (event: MouseEvent): void => {
    if (!newTab(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    window.open(href, '_blank', 'noopener');
  };
  const onAux = (event: MouseEvent): void => {
    if (event.button !== 1) return;
    event.preventDefault();
    window.open(href, '_blank', 'noopener');
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' || event.target !== view) return;
    event.preventDefault();
    go();
  };
  view.addEventListener('click', onClick, true);
  view.addEventListener('auxclick', onAux);
  view.addEventListener('keydown', onKey);
  return () => {
    view.removeEventListener('click', onClick, true);
    view.removeEventListener('auxclick', onAux);
    view.removeEventListener('keydown', onKey);
  };
}

interface LinkSignature {
  Args: {
    route: string;
    /** The route's model (or id), for one dynamic segment. */
    model?: unknown;
    /** The models, for several. */
    models?: readonly unknown[];
    query?: Record<string, unknown>;
    push?: boolean;
    replace?: boolean;
  };
  Element: NativeElementFor<'stackLayout', StackLayout>;
  Blocks: { default: [active: boolean] };
}

/** A stackLayout that links to a route: its content gets whether the router is there; it has the `active` class then. */
export default class Link extends Component<LinkSignature> {
  @service declare router: RouterService;

  get models(): readonly unknown[] {
    return this.args.models ?? ('model' in this.args ? [this.args.model] : []);
  }

  get active(): boolean {
    const args = [...this.models, ...(this.args.query ? [{ queryParams: this.args.query }] : [])];
    return (this.router.isActive as (...args: unknown[]) => boolean)(this.args.route, ...args);
  }

  <template>
    <stackLayout
      class={{if this.active 'active'}}
      ...attributes
      {{link @route models=this.models query=@query push=@push replace=@replace}}
    >
      {{yield this.active}}
    </stackLayout>
  </template>
}
