// The panel next to the phone: what the router and the tree hold, and buttons for the system's and the browser's
// navigation. Plain DOM, outside the app: it reads the app, it isn't part of it.
import type { TreeApp, TreeEntry } from 'ember-nativescript/routing';

import type Store from './app/services/store.ts';

type Nav = NonNullable<TreeEntry['child']>;
interface Stack {
  kind: 'stack';
  entries: TreeEntry[];
}

const PRESETS = ['/projects/3/board/cards/9', '/people/2?tab=activity', '/settings/billing'];

/**
 * The tree, one line per entry, each route named after the one that holds it (`card` under the `board` tab); ▸ marks
 * the focused path, ● the selected tab.
 */
export function printTree(tree: TreeApp): string {
  const lines: string[] = [];
  const short = (route: string, prefix: string): string =>
    prefix && route.startsWith(`${prefix}.`) ? route.slice(prefix.length + 1) : route;
  const stack = (nav: Stack, indent: string, focused: boolean, prefix: string): void => {
    nav.entries.forEach((entry, index) => {
      const top = focused && index === nav.entries.length - 1;
      const marks = [entry.modal ? 'modal' : '', entry.status === 'placeholder' ? 'placeholder' : '']
        .filter(Boolean)
        .map((mark) => ` [${mark}]`)
        .join('');
      lines.push(`${indent}${top ? '▸' : '·'} ${short(entry.route, prefix)}  ${entry.url}${marks}`);
      if (entry.child) child(entry.child, `${indent}  `, top, entry.route);
    });
  };
  const child = (nav: Nav, indent: string, focused: boolean, prefix: string): void => {
    if (nav.kind === 'stack') return stack(nav as Stack, indent, focused, prefix);
    for (const route of nav.tabs) {
      const active = nav.active === route;
      lines.push(`${indent}${active ? '●' : '○'} tab ${short(route, prefix)}`);
      stack(nav.branches.get(route) as unknown as Stack, `${indent}  `, focused && active, route);
    }
  };
  lines.push('root stack');
  stack(tree.controller.root as unknown as Stack, '', true, '');
  return lines.join('\n');
}

export function mountInspector(tree: TreeApp, into: HTMLElement): void {
  const store = tree.instance.lookup('service:store') as Store;
  into.innerHTML = `
    <h2>Inspector</h2>
    <dl>
      <dt>URL</dt><dd><code data-id="url"></code></dd>
      <dt>Route</dt><dd><code data-id="route"></code></dd>
      <dt>Fetches</dt><dd><b data-id="fetches"></b> <span data-id="last" class="dim"></span></dd>
      <dt>history.length</dt><dd><code data-id="history"></code></dd>
    </dl>
    <div class="buttons">
      <button data-do="system-back" title="The system's back: Android's back button, iOS's swipe">◀ System back</button>
      <button data-do="browser-back">⇦ Browser back</button>
      <button data-do="browser-forward">Browser forward ⇨</button>
      <button data-do="reload">⟳ Reload</button>
    </div>
    <form data-id="open" class="open">
      <label>Open a deep link<input name="url" placeholder="/projects/3/board/cards/9" /></label>
      <button>Open</button>
    </form>
    <div class="presets">${PRESETS.map((url) => `<button data-open="${url}">${url}</button>`).join('')}</div>
    <h3>Tree</h3>
    <pre data-id="tree"></pre>
    <p class="dim">▸ focused page · ● selected tab · [placeholder] restored from history, model not loaded yet</p>
  `;
  const field = (id: string) => into.querySelector<HTMLElement>(`[data-id="${id}"]`)!;

  const update = (): void => {
    field('url').textContent = tree.router.currentURL ?? '';
    field('route').textContent = tree.router.currentRouteName ?? '';
    field('fetches').textContent = String(store.fetches);
    field('last').textContent = store.loading ? `loading ${store.loading}…` : `last: ${store.log.at(-1) ?? 'none'}`;
    field('history').textContent = String(history.length);
    field('tree').textContent = printTree(tree);
  };

  // A link from outside: a new history entry without the tree's state, loaded afresh, as when a link opens the app.
  const open = (url: string): void => {
    history.pushState(null, '', `${location.pathname}${location.search}#${url.startsWith('/') ? url : `/${url}`}`);
    location.reload();
  };

  into.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest('button');
    if (!button) return;
    if (button.dataset.open) return open(button.dataset.open);
    switch (button.dataset.do) {
      case 'system-back':
        return void tree.controller.back();
      case 'browser-back':
        return history.back();
      case 'browser-forward':
        return history.forward();
      case 'reload':
        return location.reload();
    }
  });
  field('open').addEventListener('submit', (event) => {
    event.preventDefault();
    const url = new FormData(event.target as HTMLFormElement).get('url');
    if (url) open(String(url));
  });

  tree.router.on('routeDidChange', update);
  addEventListener('popstate', () => setTimeout(update, 50));
  setInterval(update, 250);
  update();
}
