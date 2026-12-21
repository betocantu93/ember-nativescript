// The routing showcase (examples/routing-showcase) in a real browser (Chromium, through Playwright): every case of the
// routing guide, with taps on the phone and the inspector's buttons. Start the showcase first
// (`pnpm web:showcase --port 4411`, or `pnpm build:showcase` and serve docs/public/showcase), then:
//
//   node scripts/routing-showcase-check.mjs http://localhost:4411/
//
// Prints each check, and exits non-zero if one fails. With RECORD=<dir>, also records a video of each flow there.
import { createRequire } from 'node:module';

// Playwright isn't a dependency of the package: the machine's (or CI's) copy.
const { chromium } = createRequire(import.meta.url)('playwright');

const base = (process.argv[2] ?? 'http://localhost:4411/').replace(/#.*$/, '');
const record = process.env.RECORD;
const latency = Number(process.env.LATENCY ?? (record ? 350 : 120));
const browser = await chromium.launch();
const results = [];
let failed = 0;

function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failed++;
  const line = `${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`}`;
  results.push(line);
  console.log(line);
}

/** A new tab at `url` (the app's URL, after the #). */
async function open(name, url = '/') {
  const context = await browser.newContext({
    viewport: { width: 940, height: 790 },
    ...(record ? { deviceScaleFactor: 2 } : {}),
    ...(record ? { recordVideo: { dir: `${record}/${name}`, size: { width: 940, height: 790 } } } : {}),
  });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(error.message));
  await page.goto(`${base}?latency=${latency}#${url}`);
  await settle(page);
  return page;
}

async function close(page) {
  await page.context().close();
}

// Waits for the router and the tree: no read in flight, no transition, the tree's work done, slides finished.
async function settle(page) {
  await page.waitForFunction(() => globalThis.routingShowcase !== undefined);
  await page.evaluate(async () => {
    const tree = await globalThis.routingShowcase;
    const store = tree.instance.lookup('service:store');
    const busy = () => store.loading !== null || tree.router._router?._routerMicrolib?.activeTransition;
    for (let i = 0; i < 100 && busy(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
    await tree.controller.settled();
    await new Promise((resolve) => setTimeout(resolve, 450));
  });
}

// What the phone and the inspector show.
async function state(page) {
  await settle(page);
  return page.evaluate(async () => {
    const tree = await globalThis.routingShowcase;
    const controller = tree.controller;
    const store = tree.instance.lookup('service:store');
    const path = [];
    let stack = controller.root;
    while (stack?.top) {
      path.push(stack.top);
      const child = stack.top.child;
      stack = child ? (child.kind === 'stack' ? child : child.branches.get(child.active)) : undefined;
    }
    const leaf = path.at(-1);
    const view = controller.pageOf(leaf)?.view;
    const title = view?.querySelector(':scope > .ns-actionBar .ns-actionBar-title');
    const rect = title?.getBoundingClientRect();
    const phone = document.querySelector('#phone').getBoundingClientRect();
    const urls = (nav) => nav.entries.map((entry) => `${entry.url}${entry.status === 'placeholder' ? ' …' : ''}`);
    return {
      url: tree.router.currentURL,
      hash: location.hash.slice(1),
      route: tree.router.currentRouteName,
      title: title?.textContent ?? null,
      onScreen: !!rect && rect.width > 0 && rect.left >= phone.left && rect.right <= phone.right + 1,
      root: urls(controller.root),
      focused: urls(controller.focusedStack),
      fetches: store.fetches,
      history: history.length,
      errors: controller.errors.map(String),
    };
  });
}

/** Taps the visible element in the phone with this text. */
async function tap(page, text, { exact = false } = {}) {
  const target = page.locator('#phone').getByText(text, { exact }).filter({ visible: true }).last();
  await target.click();
  await settle(page);
}

/** Taps the back button in the visible page's action bar. */
async function back(page) {
  await page.locator('#phone .ns-navigationButton').filter({ visible: true }).last().click();
  await settle(page);
}

/** The browser's back or forward button (`history.go(delta)`). */
async function browserGo(page, delta) {
  await page.evaluate((delta) => history.go(delta), delta);
  await page.waitForTimeout(100);
  await settle(page);
}

/** Taps a filter chip. */
async function chip(page, name) {
  await page.locator('#phone .chip').filter({ hasText: name, visible: true }).last().click();
  await settle(page);
}

/** Taps a tab of the visible tab bar that has it. */
async function tapTab(page, name) {
  await page.locator('#phone [role="tab"]').filter({ hasText: name, visible: true }).last().click();
  await settle(page);
}

/** The inspector's buttons. */
async function inspector(page, label) {
  await page.locator('#inspector button', { hasText: label }).first().click();
  await settle(page);
}

const pause = (page, ms = 600) => (record ? page.waitForTimeout(ms) : Promise.resolve());

/** With RECORD, a screenshot of the phone and the inspector. */
async function shot(page, name) {
  if (record) await page.screenshot({ path: `${record}/${name}.png` });
}

try {
  // 1. A deep link into a nested stack, then back at each level, without fetching again.
  {
    const page = await open('1-deep-link', '/projects/3/board/cards/9');
    let s = await state(page);
    check(
      'deep link: the card, in project 3’s board, in the Projects tab',
      [s.url, s.route, s.title, s.onScreen],
      ['/projects/3/board/cards/9', 'main.projects.project.board.card', 'Outline', true],
    );
    check('deep link: the board under the card', s.focused, ['/projects/3/board', '/projects/3/board/cards/9']);
    await shot(page, '1-deep-link');
    const fetches = s.fetches;
    await pause(page, 1200);
    await back(page);
    s = await state(page);
    check('back (the page’s button): the board', [s.url, s.title], ['/projects/3/board', '🎤 EmberConf talk']);
    check('back: no fetch', s.fetches, fetches);
    await pause(page);
    await inspector(page, 'System back');
    s = await state(page);
    check('system back at the board’s root: the project leaves, the list', [s.url, s.title], ['/projects', 'Projects']);
    check('system back: no fetch', s.fetches, fetches);
    await pause(page);
    await inspector(page, 'Browser forward');
    s = await state(page);
    check(
      'browser forward: the project again, the same page',
      [s.url, s.title],
      ['/projects/3/board', '🎤 EmberConf talk'],
    );
    await inspector(page, 'Browser forward');
    s = await state(page);
    check('browser forward: the card', [s.url, s.title], ['/projects/3/board/cards/9', 'Outline']);
    check('deep link: no errors', [s.errors, page.errors], [[], []]);
    await pause(page);
    await close(page);
  }

  // 2. Tabs keep their stacks.
  {
    const page = await open('2-tabs', '/projects/3/board/cards/9');
    let s = await state(page);
    const fetches = s.fetches;
    await tapTab(page, 'Inbox');
    s = await state(page);
    check('tab switch: Inbox', [s.url, s.title], ['/inbox', 'Inbox']);
    await pause(page);
    await tap(page, 'Build 2.3');
    s = await state(page);
    check('a message, in the Inbox tab’s stack', [s.url, s.focused], ['/inbox/2', ['/inbox', '/inbox/2']]);
    await pause(page);
    await tapTab(page, 'Projects');
    s = await state(page);
    check('back to Projects: the card still there', [s.url, s.title], ['/projects/3/board/cards/9', 'Outline']);
    check('back to Projects: its stack kept', s.focused, ['/projects/3/board', '/projects/3/board/cards/9']);
    await pause(page);
    await tapTab(page, 'Inbox');
    s = await state(page);
    check('and Inbox kept its message', [s.url, s.title], ['/inbox/2', 'Build 2.3']);
    await shot(page, '2-tabs');
    check('tabs: one fetch, the message', s.fetches, fetches + 1);
    await pause(page);
    await inspector(page, 'Browser back');
    s = await state(page);
    check('browser back: the tab before', [s.url, s.title], ['/projects/3/board/cards/9', 'Outline']);
    check('tabs: no errors', [s.errors, page.errors], [[], []]);
    await pause(page);
    await close(page);
  }

  // 3. Two projects, one over the other, each with its tabs, stacks and query params.
  {
    const page = await open('3-two-projects', '/projects');
    await tap(page, 'EmberConf talk');
    let s = await state(page);
    check('project 3 opens on its board', [s.url, s.title], ['/projects/3/board', '🎤 EmberConf talk']);
    await pause(page);
    await chip(page, 'Doing');
    s = await state(page);
    check(
      'a filter: project 3’s board entry, replaced',
      [s.url, s.focused],
      ['/projects/3/board?column=Doing', ['/projects/3/board?column=Doing']],
    );
    await pause(page);
    await tap(page, 'Design system');
    s = await state(page);
    check('related project 4, over project 3', [s.url, s.title], ['/projects/4/board', '🎨 Design system']);
    await pause(page);
    await tapTab(page, 'Files');
    await tap(page, 'brief.pdf');
    s = await state(page);
    check(
      'project 4’s Files tab, a file in its stack',
      [s.url, s.title, s.focused],
      ['/projects/4/files/4-1', 'brief.pdf', ['/projects/4/files', '/projects/4/files/4-1']],
    );
    const tree = await page.locator('[data-id="tree"]').textContent();
    check(
      'the tree holds both projects',
      ['project  /projects/3', 'project  /projects/4'].map((line) => tree.includes(line)),
      [true, true],
    );
    await shot(page, '3-two-projects');
    const fetches = s.fetches;
    await pause(page);
    await inspector(page, 'System back');
    await inspector(page, 'System back');
    s = await state(page);
    check(
      'back twice: at the Files tab’s root, project 4’s first tab',
      [s.url, s.title],
      ['/projects/4/board', '🎨 Design system'],
    );
    await inspector(page, 'System back');
    s = await state(page);
    check(
      'back again: project 4 leaves, project 3 with its filter',
      [s.url, s.title],
      ['/projects/3/board?column=Doing', '🎤 EmberConf talk'],
    );
    check('two projects: no fetch on back', s.fetches, fetches);
    check('two projects: no errors', [s.errors, page.errors], [[], []]);
    await pause(page);
    await close(page);
  }

  // 4. The same route twice: two people, each with its model and its ?tab.
  {
    const page = await open('4-same-route', '/inbox/1');
    await tap(page, 'Ana Garza');
    let s = await state(page);
    check('person 1, over the tabs', [s.url, s.title, s.root], ['/people/1', 'Ana Garza', ['/inbox/1', '/people/1']]);
    await pause(page);
    await tap(page, 'Diego Treviño');
    await tap(page, 'Activity', { exact: true });
    s = await state(page);
    check(
      'person 2 over person 1, its own ?tab',
      [s.url, s.title, s.root],
      ['/people/2?tab=activity', 'Diego Treviño', ['/inbox/1', '/people/1', '/people/2?tab=activity']],
    );
    await shot(page, '4-same-route');
    const fetches = s.fetches;
    await pause(page);
    await back(page);
    s = await state(page);
    check('back: person 1, without the tab', [s.url, s.title], ['/people/1', 'Ana Garza']);
    check('same route: no fetch on back', s.fetches, fetches);
    await pause(page);
    await inspector(page, 'Browser forward');
    s = await state(page);
    check('browser forward: person 2 on Activity', [s.url, s.title], ['/people/2?tab=activity', 'Diego Treviño']);
    check('same route: no errors', [s.errors, page.errors], [[], []]);
    await pause(page);
    await close(page);
  }

  // 5. The modal wizard, with its own stack; then replaceWith the new card.
  {
    const page = await open('5-modal-wizard', '/projects/3/board');
    await tap(page, '+ Card');
    let s = await state(page);
    check(
      'the wizard: a modal over the tabs',
      [s.url, s.title, s.root],
      ['/projects/3/new', 'New card · 1 of 2', ['/projects/3/board', '/projects/3/new']],
    );
    await pause(page);
    await page.locator('#card-title').fill('Q&A slide');
    await tap(page, 'Next', { exact: true });
    s = await state(page);
    check(
      'step 2 in the modal’s stack',
      [s.url, s.focused],
      ['/projects/3/new/details', ['/projects/3/new', '/projects/3/new/details']],
    );
    await shot(page, '5-modal-wizard');
    await pause(page);
    await back(page);
    s = await state(page);
    check(
      'back in the modal: step 1, its title kept',
      [s.url, s.title, await page.locator('#card-title').inputValue()],
      ['/projects/3/new', 'New card · 1 of 2', 'Q&A slide'],
    );
    await pause(page);
    await tap(page, 'Next', { exact: true });
    await tap(page, 'Doing', { exact: true });
    await tap(page, 'Create card');
    s = await state(page);
    check(
      'create: the new card in the wizard’s place',
      [s.url, s.title, s.root],
      ['/projects/3/board/cards/17', 'Q&A slide', ['/projects/3/board/cards/17']],
    );
    check('create: the card over the board', s.focused, ['/projects/3/board', '/projects/3/board/cards/17']);
    await pause(page, 1000);
    await back(page);
    s = await state(page);
    check(
      'back from the new card: the board, the wizard gone',
      [s.url, s.title, s.root.length],
      ['/projects/3/board', '🎤 EmberConf talk', 1],
    );
    await pause(page);
    await tap(page, '+ Card');
    await back(page);
    s = await state(page);
    check(
      'cancel: the modal closes, the board',
      [s.url, s.title, s.root.length],
      ['/projects/3/board', '🎤 EmberConf talk', 1],
    );
    check('wizard: no errors', [s.errors, page.errors], [[], []]);
    await pause(page);
    await close(page);
  }

  // 5b. The browser's back and forward after the wizard: its pages' history entries go with it.
  {
    const page = await open('5b-wizard-history', '/projects/3/board');
    let s = await state(page);
    const board = s.history;
    await tap(page, '+ Card');
    await page.locator('#card-title').fill('Q&A slide');
    await tap(page, 'Next', { exact: true });
    await tap(page, 'Create card');
    s = await state(page);
    check(
      'create: one history entry after the board’s, the wizard’s gone',
      [s.url, s.history],
      ['/projects/3/board/cards/17', board + 1],
    );
    await browserGo(page, -1);
    s = await state(page);
    check(
      'browser back from the new card: the board, no wizard',
      [s.url, s.title, s.root.length, s.onScreen],
      ['/projects/3/board', '🎤 EmberConf talk', 1, true],
    );
    await browserGo(page, 1);
    s = await state(page);
    check(
      'browser forward: the new card, no wizard',
      [s.url, s.title, s.root.length],
      ['/projects/3/board/cards/17', 'Q&A slide', 1],
    );
    await back(page);
    s = await state(page);
    check(
      'in-app back from the card: history’s back, no entry pushed',
      [s.url, s.history],
      ['/projects/3/board', board + 1],
    );
    await tap(page, '+ Card');
    await tap(page, 'Next', { exact: true });
    await back(page);
    await back(page);
    s = await state(page);
    check('step 2’s back, then Cancel: the board', [s.url, s.root.length], ['/projects/3/board', 1]);
    await browserGo(page, -1);
    s = await state(page);
    check(
      'browser back after Cancel: before the board, never the wizard',
      [s.url, s.root.includes('/projects/3/new')],
      ['/projects', false],
    );
    check('wizard history: no errors', [s.errors, page.errors], [[], []]);
    await close(page);
  }

  // 6. Reload in the deepest stack: the page comes back, the pages under it as placeholders.
  {
    const page = await open('6-reload', '/projects/3/board');
    await tap(page, 'Design system');
    await tap(page, 'Palette');
    let s = await state(page);
    check('a card in project 4, over project 3', [s.url, s.title], ['/projects/4/board/cards/13', 'Palette']);
    await pause(page);
    await inspector(page, 'Reload');
    s = await state(page);
    check('reload: the same page', [s.url, s.title, s.onScreen], ['/projects/4/board/cards/13', 'Palette', true]);
    check('reload: the board under it is a placeholder', s.focused, [
      '/projects/4/board …',
      '/projects/4/board/cards/13',
    ]);
    const tree = await page.locator('[data-id="tree"]').textContent();
    check('reload: project 3 still under project 4', tree.includes('project  /projects/3'), true);
    await shot(page, '6-reload');
    const fetches = s.fetches;
    await pause(page);
    await inspector(page, 'System back');
    s = await state(page);
    check(
      'back after reload: the board fills in',
      [s.url, s.title, s.focused],
      ['/projects/4/board', '🎨 Design system', ['/projects/4/board']],
    );
    check('back after reload: it fetches, once', s.fetches, fetches + 1);
    await pause(page);
    await inspector(page, 'System back');
    s = await state(page);
    check('back again: project 3’s board', [s.url, s.title], ['/projects/3/board', '🎤 EmberConf talk']);
    await pause(page);
    await inspector(page, 'Browser forward');
    await inspector(page, 'Browser forward');
    s = await state(page);
    check('forward twice: the card again', [s.url, s.title], ['/projects/4/board/cards/13', 'Palette']);
    check('reload: no errors', [s.errors, page.errors], [[], []]);
    await pause(page);
    await close(page);
  }

  // 7. The guard: Billing needs a login; the login retries the transition it stopped.
  {
    const page = await open('7-guard', '/settings');
    await tap(page, 'Billing');
    let s = await state(page);
    check(
      'billing, logged out: the login page instead',
      [s.url, s.route, s.root],
      ['/login', 'login', ['/settings', '/login']],
    );
    await shot(page, '7-guard');
    await pause(page, 900);
    await tap(page, 'Log in', { exact: true });
    s = await state(page);
    check(
      'log in: billing, in the Settings tab',
      [s.url, s.title, s.root, s.focused],
      ['/settings/billing', 'Billing', ['/settings/billing'], ['/settings', '/settings/billing']],
    );
    await pause(page);
    await back(page);
    s = await state(page);
    check('back from billing: Settings, not the login', [s.url, s.title], ['/settings', 'Settings']);
    await pause(page);
    await tap(page, 'Log out');
    await page.goto(`${base}?latency=${latency}#/settings/billing`);
    await page.reload();
    s = await state(page);
    check('a link to billing, logged out: the login page', [s.url, s.route], ['/login', 'login']);
    check('guard: no errors', [s.errors, page.errors], [[], []]);
    await pause(page);
    await close(page);
  }

  // 8. The inspector's deep links: links from outside, each opening over its shorter URLs.
  {
    const page = await open('8-deep-links', '/inbox');
    await page.locator('#inspector .presets button', { hasText: '/people/2?tab=activity' }).click();
    let s = await state(page);
    check(
      'link to /people/2?tab=activity: person 2 on Activity',
      [s.url, s.title],
      ['/people/2?tab=activity', 'Diego Treviño'],
    );
    check('link: over the tabs and the people list', s.root, ['/inbox', '/people', '/people/2?tab=activity']);
    await back(page);
    s = await state(page);
    check('back: the people list', [s.url, s.title], ['/people', 'People']);
    await page.locator('#inspector .presets button', { hasText: '/settings/billing' }).click();
    s = await state(page);
    check('link to /settings/billing, logged out: the login page', [s.url, s.route], ['/login', 'login']);
    await tap(page, 'Log in', { exact: true });
    s = await state(page);
    check('log in: billing', [s.url, s.title], ['/settings/billing', 'Billing']);
    check('deep links: no errors', [s.errors, page.errors], [[], []]);
    await close(page);
  }
} finally {
  await browser.close();
}

console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
