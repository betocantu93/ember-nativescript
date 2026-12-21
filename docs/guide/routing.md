# Routing (preview)

A preview of `ember-nativescript/routing`: Ember's router decides **where** to go, as in any Ember app, and the
pages stay in a **tree of stacks and tabs**, as a native app keeps them. A tab keeps its stack while you look at
another tab, a project opened over another keeps its own tabs, a back shows the page that was there (with its model,
without loading it again), and on the web each browser history entry knows the whole tree, so back, forward and reload
show the same pages.

::: warning A spike
This is on the `spike/routing-tree` branch, not released. The API may change. Everything below runs in a browser
through the web adapter, and in Node's tests; **nothing has run on a phone yet** (see
[what only a device can tell](#what-only-a-device-can-tell)). The [design study](https://github.com/betocantu93/ember-nativescript/blob/spike/routing-tree/docs/design/routing.md)
has the reasoning.
:::

The app on this page is [`examples/routing-showcase`](https://github.com/betocantu93/ember-nativescript/tree/spike/routing-tree/examples/routing-showcase):
one `router.ts`, real-looking screens, a store that takes 350 ms per read and counts them, and, next to the phone, an
inspector with the URL, the router's route, the tree, `history.length`, the fetch count, and buttons for the system's
back, the browser's back and forward, reload, and deep links. Every frame below is that app, live, opened at the
case's URL.

<ShowcaseFrame url="/inbox" />

Locally:

```sh
pnpm install
pnpm web:showcase          # the showcase, at http://localhost:5173
node scripts/routing-showcase-check.mjs http://localhost:5173/   # every case below, in Chromium
pnpm docs:dev              # this page, with the showcase built into it
```

## The API

### Starting the app

The app is an Ember Application: a router, routes with `model()` hooks, controllers for query params, services, and a
template per route. `modules` is what Ember's resolver looks in, by path.

```ts
// src/main.web.ts: in a browser
import { createWebTreeApplication, hashHistory } from 'ember-nativescript/routing/web';

void createWebTreeApplication({
  modules: import.meta.glob(
    ['./router.ts', './routes/**/*.ts', './controllers/**/*.ts', './services/*.ts', './templates/**/*.gts'],
    { eager: true },
  ),
  history: hashHistory(), // optional: URLs in the hash, for a static host; the default keeps them in the path
});
```

```ts
// src/app.ts: on a phone, the same modules
import { createNativeTreeApplication } from 'ember-nativescript/routing/native';

void createNativeTreeApplication({ modules });
```

### Pages and layouts

A route's template is a **page**. A route whose template renders `<Stack />` or `<Tabs />` is a **layout**: its child
routes' pages go in that navigator. A route without a template adds nothing: its children belong to the navigator
above. Nothing in `router.ts` says which is which.

```ts
// src/router.ts
Router.map(function () {
  this.route('main', { path: '/' }, function () {
    // templates/main.gts: <Tabs>
    this.route('inbox', function () {
      // no template: the Inbox tab's stack holds its children
      this.route('message', { path: ':message_id' });
    });
    this.route('projects', function () {
      this.route('project', { path: ':project_id' }, function () {
        // templates/…/project.gts: <Tabs> again
        this.route('board', function () {
          this.route('card', { path: 'cards/:card_id' });
        });
        this.route('files', function () {
          this.route('file', { path: ':file_id' });
        });
      });
    });
    this.route('settings', function () {
      this.route('billing');
    });
  });
  // Over the tabs, in the root stack:
  this.route('people', function () {
    this.route('person', { path: ':person_id' });
  });
  this.route('login');
  this.route('new-card', { path: '/projects/:project_id/new' }, function () {
    // a modal with its own <Stack />
    this.route('details');
  });
});
```

```gts
// src/templates/main.gts: the tab bar, each tab with its own stack
import { Tabs, type TabSpec } from 'ember-nativescript/routing';

const TABS: TabSpec[] = [
  { route: 'main.inbox', title: 'Inbox' },
  { route: 'main.projects', title: 'Projects' },
  { route: 'main.settings', title: 'Settings' },
];

<template><Tabs @tabs={{TABS}} /></template>
```

Every child route of a `<Tabs>` layout must be one of its tabs: that's why `people`, `login` and `new-card` are
outside `main`, and why `main` and a project have an index route that goes to their first tab:

```ts
// src/routes/main/index.ts: "/" opens the first tab
export default class MainIndexRoute extends Route {
  @service declare router: RouterService;

  beforeModel(): void {
    this.router.replaceWith('main.inbox');
  }
}
```

The page that holds a navigator hides its own action bar: the pages inside have theirs.

### What a page gets

Each page is one **entry** of the tree, and gets that entry's own arguments, not the route's last ones:

| Argument      | What                                                                             |
| ------------- | -------------------------------------------------------------------------------- |
| `@model`      | the model this entry was opened with. Project 3's board keeps project 3's.       |
| `@query`      | this entry's query params, as strings.                                           |
| `@nav`        | `back()`, `canGoBack`, `navigate()` and `push()` (see Links), and `key`.         |
| `@controller` | the route's controller, which Ember keeps one of per route (so prefer `@query`). |

```gts
// src/components/Back.gts: the page's back button
const Back: TOC<{ Args: { nav: EntryNavigation; text?: string } }> = <template>
  {{#if @nav.canGoBack}}
    <navigationButton text={{if @text @text 'Back'}} {{on 'tap' @nav.back}} />
  {{/if}}
</template>;
```

Going somewhere is the router's: `router.transitionTo('main.projects.project', '4')`, `replaceWith`, query params.
The tree then shows the destination: a page in a stack below the top is popped back to, a new one is pushed (or, for
`replaceWith`, put in the top one's place), and a page in another tab selects that tab.

### Links

The `link` modifier makes any element a link; `<Link>` is a `stackLayout` around its content, which gets whether the
router is there (and has the `active` class then):

```gts
import { Link, link } from 'ember-nativescript/routing';

<template>
  <gridLayout {{link 'main.projects.project' @model.id}}> … </gridLayout>
  <button {{link 'main.inbox.message' message.id push=true}}>Open again</button>
  <Link @route='main.settings' as |active|>
    <label text={{if active 'Settings (here)' 'Settings'}} />
  </Link>
</template>
```

A tap **navigates**, as React Navigation's `navigate`: when a page below in a focused stack shows the route, or another
tab's page does, the tree goes back to it, as a back would, with its models: no `model()` runs again, and on the web
it's the browser's back (over the entries of the pages it takes off). Otherwise the router goes there, as with
`transitionTo`. `push=true` (`@push`) puts a new page on the stack of the link's page even when one there shows the
route, also the page itself; `replace=true` (`@replace`) is `replaceWith`. `query=(hash …)` (`@query`) sets query
params. From a page, `@nav.navigate('route', id)` and `@nav.push('route', id)` do the same.

On the web a link has `role="link"`, takes the keyboard's focus and Enter, has `aria-current="page"` when the router
is there, and a click with Ctrl, ⌘ or Shift, or the middle button, opens its URL in a new tab. It isn't an `<a>`, so
the browser's link menu doesn't show.

### Back

- The **system's back** (Android's button, iOS's swipe, the inspector's "System back") pops the innermost focused
  stack that has more than one page. At the root of a nested stack (a project's board), it leaves the page that holds
  the stack, with everything inside it.
- `@nav.back()` does the same from a page.
- The router then follows with the models the pages kept: **no `model()` runs again**, for dynamic segments
  (`:project_id`) and for routes without one (a list, a tab's index) alike. The fetch counter shows it.
- On the web, a back goes back in the browser's history to the entry that shows the page the pop shows, over the
  entries of the pages it takes off with it (closing a wizard from step 2 goes back two entries). When no entry does
  (the entry before is another tab), the tree pops, and the new page gets a history entry of its own.
- A `replaceWith` that takes pages off with it (the wizard the new card takes the place of) goes back in history over
  their entries first, then pushes the new page: neither the browser's back nor its forward shows them again.

### URLs, deep links and reload

- Each page has its URL; the address bar shows the focused page's.
- On the web, each history entry's `history.state` holds the **whole tree** (routes, params, query params, keys; no
  models). Back and forward restore it: pages with the same keys stay as they are, missing ones come back. A forward
  slides its page in as a push; a back slides as a pop, and a page the stack no longer had comes in from the left
  (NativeScript's `slideRight`).
- A **reload** renders only the focused page; the pages under it come back as **placeholders** (the `loading`
  template) and load their model when a back shows them.
- A **link from outside** (no state) opens over `/` and the shorter URLs the router knows, each in the stack it belongs
  to, so a back walks up: `/projects/3/board/cards/9` opens Inbox, then Projects, project 3's board, and the card.
- `hashHistory()` keeps the URLs in the hash (`index.html#/projects/3`): a static host serves a reload or a link
  without a rewrite rule. It's what this page's frames use.

### Modals

A route with `presentation = 'modal'` shows as a modal over the stack it's in. Its template can hold a `<Stack />`:
the modal then has a stack of its own. A back at that stack's root closes the modal.

```ts
// src/routes/new-card.ts
export default class NewCardRoute extends Route {
  presentation = 'modal';
  @service declare store: Store;

  async model({ project_id }: { project_id: string }) {
    return new Draft(await this.store.project(project_id));
  }
}
```

### Loading pages

When a transition's `model()` takes time and the app has a loading template for it (`templates/loading.gts`, or one
nearer the route), Ember enters its loading substate, and the tree shows that template as a page at once, sliding in
over the page you're on. When the transition is done, its page takes the loading page's place without a second slide
(a modal opens over the page under it). A back from the loading page stops the transition; an abort takes the page
off; a redirect's page, another transition's page or an error page takes its place. A loading page has no history
entry and isn't in snapshots. Without a loading template, the page you're on stays until the transition is done.

The same template shows the pages a reload restores under the focused one until a back reveals them.

### Error pages

A transition whose `model()` (or another hook) throws goes to Ember's error substate, as without the tree:
`templates/error.gts`, or one nearer the route (`templates/main/projects/error.gts`), gets the error as `@model`. The
tree shows it as a page over the one the transition failed from, at that page's URL, in the stack where that
substate's route shows its pages (the root stack for `error`, a tab's stack for an error template inside the tab). A
back closes it; the next transition puts its page in its place, so a back never shows it again. On the web it has a
history entry of its own, and a reload there tries the page's URL again. Without an error template, the page stays
and the error goes to the console, as before.

```gts
// src/templates/error.gts
<template>
  <actionBar title="Couldn't load" />
  <stackLayout>
    <label textWrap='true' text={{@model.message}} />
    <button {{on 'tap' @nav.back}}>Back</button>
  </stackLayout>
</template>
```

## The cases

Each frame opens the showcase at the case's URL, as a link from outside would. The inspector's tree marks the focused
page with ▸ and the selected tab with ●.

### Tabs, each with its own stack

Open the card, switch to Inbox, open a message, switch back to Projects: the card is still there, and Inbox kept its
message. The fetch counter only moves for the message.

<ShowcaseFrame url="/projects/3/board/cards/9" />

The tab bar is `templates/main.gts` above: `<Tabs>` with three routes. A tap on a tab goes back to the page that tab
was showing, with its model; a tab's first visit goes to its route.

A back at the root of a tab other than the first goes to the first tab, as React Navigation's default
`backBehavior: 'firstRoute'`: Android's back button and a page's `@nav.back()` do it (on the web, through the
browser's history when the entry before is that tab). iOS has no back button, and its swipe is the Frame's own: it
leaves the tabs' page. `<Tabs @backBehavior='none' />` leaves the tabs' page from any tab.

`@tabs` can change after render (a tab only signed-in people see): the other tabs keep their stacks, a new tab starts
empty, and a tab that goes releases its pages. When the shown tab goes, the first tab takes over, as a back to it would.
The browser's history keeps that tab's entries, so its routes should redirect once it's gone.

### A deep link into a nested stack, and back at each level

`/projects/3/board/cards/9` is four levels deep: the root stack, the Projects tab's stack, project 3's Board tab's
stack, and the card. Press **System back** three times: the card, then the board (the board's stack is at its root,
so project 3 leaves the Projects stack), then the projects list. The fetch count doesn't move.

The deep link built the stack from the URL's prefixes, each its own history entry: **Browser back** walks the same
way.

### Two instances of one layout

A project's page is a layout with tabs of its own:

```gts
// src/templates/main/projects/project.gts
const TABS: TabSpec[] = [
  { route: 'main.projects.project.board', title: 'Board' },
  { route: 'main.projects.project.files', title: 'Files' },
];

<template><Tabs @tabs={{TABS}} /></template>
```

Filter project 3's board by **Doing**, then open **Design system** under "Related projects": project 4 opens over
project 3, with its own Board and Files tabs and their stacks. Open a file in project 4's Files tab, then go back
three times: the file, then project 4's first tab (Board), then project 4 leaves, and project 3 is as you left it,
filter included. The tree in the inspector shows both
projects, each with its tabs.

<ShowcaseFrame url="/projects/3/board" />

### The same route twice

A person's colleagues open the same route, over this one: `/people/1`, then `/people/2`. Each entry has its own model
and its own `?tab`; a back from person 2 shows person 1 as it was, without fetching.

<ShowcaseFrame url="/people/1" />

```gts
// src/templates/people/person.gts (part)
pick = (event: { value: number }): void => {
  const tab = event.value === 1 ? 'activity' : null;
  // replaceWith: the tab changes this entry; a back leaves the person.
  this.router.replaceWith({ queryParams: { tab } });
};
```

### Query params per entry

The board's filter is a query param (`?column=Doing`) on the board's route. Its controller declares it, as in any
Ember app, but the page reads the entry's `@query`: project 3's board and project 4's, one over the other, each keep
their own. A filter uses `replaceWith`, so it changes the entry instead of adding a page to go back to.

```gts
// src/templates/main/projects/project/board/index.gts (part)
get column(): string {
  return this.args.query.column ?? 'All';
}

filter = (column: string): void => {
  this.router.replaceWith({ queryParams: { column: column === 'All' ? null : column } });
};
```

<ShowcaseFrame url="/projects/4/board?column=Doing" />

### A modal with its own stack, and replaceWith

Tap **+ Card**: the new-card wizard is a modal over the tabs, with a stack of its own for its steps. Step 2's back
goes to step 1, with the title you typed; step 1's **Cancel** closes the modal. **Create card** makes the card, and
`replaceWith` puts it in the wizard's place: the modal closes, the card is pushed on the board's stack, and a back
from it goes to the board, not to the wizard. So does the browser's back: the wizard's history entries went with it
(the inspector's `history.length` is the board's plus one).

<ShowcaseFrame url="/projects/3/board" />

```gts
// src/templates/new-card.gts: the modal's page holds a stack
import { Stack } from 'ember-nativescript/routing';

<template><Stack /></template>
```

```ts
// src/templates/new-card/details.gts (part)
create = async (): Promise<void> => {
  const draft = this.args.model;
  const card = await this.store.createCard(draft.project.id, draft.title, draft.column);
  this.router.replaceWith('main.projects.project.board.card', draft.project.id, card.id);
};
```

### A guard that retries

Settings › Billing needs a login. Its route stops the transition in `beforeModel` and opens `/login` over the tabs;
logging in retries the stopped transition with `method('replace')`, so billing takes the login's place: a back from
billing goes to Settings, not to the login page. The login is kept for the session (`sessionStorage`), so a reload of
billing stays there; **Log out** in Settings to try again.

<ShowcaseFrame url="/settings" />

```ts
// src/routes/main/settings/billing.ts
export default class BillingRoute extends Route {
  @service declare auth: Auth;
  @service declare router: RouterService;

  beforeModel(transition: Transition): void {
    if (this.auth.loggedIn) return;
    this.auth.attempted = transition;
    this.router.transitionTo('login');
  }
}
```

```ts
// src/services/auth.ts (part)
login(name: string): Transition | undefined {
  this.user = name;
  const attempted = this.attempted;
  this.attempted = null;
  return attempted?.retry().method('replace');
}
```

### Reload in a nested stack

Open **Design system** from project 3's board, open a card, then press **Reload**: the same card comes back, with
project 4 still over project 3. The pages under it are placeholders (the tree marks them); a back fills each in,
which is the only time the fetch count moves.

<ShowcaseFrame url="/projects/3/board" />

### Back doesn't load again

Every page above has the fetch counter at its foot, and the inspector shows it too. Each read takes 350 ms: a page you
go back to shows at once, with the model it had.

## How it's tested

- **In Node**, with the fake adapter, fake Frames and a FakeHistory, through the real Ember router:
  `tests/routing-*.test.ts`, including `tests/routing-showcase.test.ts`, which runs this app's cases.
  `pnpm try:ember <version>` runs the suite against another ember-source; it passes on 7.4.2 (the minimum), 7.5.0,
  7.6.0-beta.1 and 7.6.0-alpha.7.
- **In Chromium**: `scripts/routing-showcase-check.mjs` taps through every case above (67 checks), against the dev
  server or the built showcase on a static server.
- `tests/routing-ember-contract.test.ts` names each thing the tree relies on in Ember's router, so a change there
  fails a test instead of an app.

## What only a device can tell

::: danger Only a device can tell
Nothing above has run on a phone. Not verified: NativeScript Frames nested in tabs and in pushed pages (and which Frame
Android's back and iOS's swipe act on), `Frame.goBack(entry)` for a back of several pages, replacing a page in a
Frame's back stack, a Page with a Frame shown as a modal (and a modal taking a page's place), a real TabView's
`selectedIndexChange` (also as tabs come and go), Android's `activityBackPressed` for the first-tab back, loading pages
filled without a second slide, and releasing a page while its pop animation still shows it.
:::
