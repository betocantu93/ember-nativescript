// The routing tree in a real browser (Chromium, through Playwright): reload in a nested stack, back and forward, a
// link from outside, tabs. Start the example first (`pnpm web:routing --port 4401`), then:
//
//   node scripts/routing-browser-check.mjs http://localhost:4401
//
// Prints each check, and exits non-zero if one fails.
import { createRequire } from 'node:module';

// Playwright isn't a dependency of the package: the machine's (or CI's) copy.
const { chromium } = createRequire(import.meta.url)('playwright');

const base = process.argv[2] ?? 'http://localhost:4401';
const browser = await chromium.launch();
const results = [];
let failed = 0;

function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failed++;
  results.push(
    `${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`}`,
  );
}

// What the page shows: the URL, the focused page's title (visible on screen), the root stack's URLs, the focused
// stack's URLs and the entries' statuses, all read in the page.
async function state(page) {
  await page.waitForFunction(() => globalThis.routingTree !== undefined);
  return page.evaluate(async () => {
    const tree = await globalThis.routingTree;
    await tree.controller.settled();
    await new Promise((resolve) => setTimeout(resolve, 400)); // Slides finish.
    const controller = tree.controller;
    const path = [];
    let stack = controller.root;
    while (stack?.top) {
      path.push(stack.top);
      const child = stack.top.child;
      stack = child ? (child.kind === 'stack' ? child : child.branches.get(child.active)) : undefined;
    }
    const leaf = path.at(-1);
    const view = controller.pageOf(leaf).view;
    const title = view.querySelector('#title');
    const rect = title?.getBoundingClientRect();
    return {
      url: location.pathname + location.search,
      title: title?.textContent ?? null,
      titleOnScreen: !!rect && rect.width > 0 && rect.left >= 0 && rect.left < innerWidth,
      root: controller.root.entries.map((entry) => entry.url),
      focused: controller.focusedStack.entries.map((entry) => `${entry.url} ${entry.status}`),
      historyLength: history.length,
      errors: controller.errors,
    };
  });
}

const go = (page, url) =>
  page.evaluate(async (to) => {
    const tree = await globalThis.routingTree;
    await tree.router.transitionTo(to).catch(() => undefined);
    await tree.controller.settled();
  }, url);

try {
  // 1. A nested stack, reloaded.
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${base}/`);
  let s = await state(page);
  check('opens at /', [s.url, s.title, s.titleOnScreen], ['/', 'Home', true]);
  await go(page, '/projects/3');
  await go(page, '/projects/3/tasks/5');
  s = await state(page);
  check(
    'pushes into the project’s own stack',
    [s.url, s.title, s.root, s.focused],
    ['/projects/3/tasks/5', 'task 5', ['/', '/projects/3/tasks/5'], ['/projects/3 ready', '/projects/3/tasks/5 ready']],
  );

  await page.reload();
  s = await state(page);
  check(
    'reload: same URL, focused page rendered and on screen',
    [s.url, s.title, s.titleOnScreen],
    ['/projects/3/tasks/5', 'task 5', true],
  );
  check('reload: the pages under it are placeholders', s.focused, [
    '/projects/3 placeholder',
    '/projects/3/tasks/5 ready',
  ]);

  await page.goBack();
  s = await state(page);
  check(
    'back after reload: the placeholder fills in',
    [s.url, s.title, s.focused],
    ['/projects/3', 'Project 3', ['/projects/3 ready']],
  );
  await page.goBack();
  s = await state(page);
  check('back again: the project page leaves the root stack', [s.url, s.title, s.root], ['/', 'Home', ['/']]);
  await page.goForward();
  s = await state(page);
  check('forward: project 3 again', [s.url, s.title], ['/projects/3', 'Project 3']);
  await page.goForward();
  s = await state(page);
  check(
    'forward: task 5 in project 3’s stack',
    [s.url, s.title, s.focused],
    ['/projects/3/tasks/5', 'task 5', ['/projects/3 ready', '/projects/3/tasks/5 ready']],
  );
  check('no errors', [s.errors, errors], [[], []]);

  // 2. A link from outside, in a new tab.
  const link = await browser.newPage();
  await link.goto(`${base}/todos/7/edit`);
  s = await state(link);
  check(
    'link from outside: its page, over its shorter URLs',
    [s.url, s.title, s.root],
    ['/todos/7/edit', 'Edit todo 7', ['/', '/todos', '/todos/7', '/todos/7/edit']],
  );
  // A new tab's about:blank, then one entry per page.
  check('link from outside: a history entry each', s.historyLength, 5);
  await link.goBack();
  s = await state(link);
  check('link from outside: back walks up', [s.url, s.title], ['/todos/7', 'todo 7']);

  // 3. Tabs: a tap on a tab, and back to the tab before.
  const tabs = await browser.newPage();
  await tabs.goto(`${base}/app/feed/posts/1`);
  s = await state(tabs);
  check('tabs: a post in the feed tab', [s.url, s.title], ['/app/feed/posts/1', 'post 1']);
  await tabs.getByRole('tab', { name: 'Settings' }).click();
  s = await state(tabs);
  check('tabs: a tap on Settings', [s.url, s.title], ['/app/settings', 'Settings']);
  await tabs.goBack();
  s = await state(tabs);
  check('tabs: back to the feed tab, its post still there', [s.url, s.title], ['/app/feed/posts/1', 'post 1']);
  await tabs.reload();
  s = await state(tabs);
  check('tabs: reload', [s.url, s.title, s.errors], ['/app/feed/posts/1', 'post 1', []]);

  // 4. Links: a link's role, aria-current, Enter, and a new tab for a click with Ctrl.
  const links = await browser.newPage();
  await links.goto(`${base}/app/feed/posts/1`);
  s = await state(links);
  const self = links.getByRole('link', { name: 'This post' });
  check('links: a link for assistive technology, current when there', await self.getAttribute('aria-current'), 'page');
  const member = links.getByRole('link', { name: 'Member 9' });
  check('links: not current elsewhere', await member.getAttribute('aria-current'), null);
  const [opened] = await Promise.all([links.context().waitForEvent('page'), member.click({ modifiers: ['Control'] })]);
  await opened.waitForLoadState();
  check('links: Ctrl+click opens the URL in a new tab', new URL(opened.url()).pathname, '/app/team/9');
  await opened.close();
  s = await state(links);
  check('links: and the page stays', [s.url, s.title], ['/app/feed/posts/1', 'post 1']);
  await links.getByRole('link', { name: 'Settings' }).focus();
  await links.keyboard.press('Enter');
  s = await state(links);
  check('links: Enter follows it', [s.url, s.title, s.errors], ['/app/settings', 'Settings', []]);

  // 5. An error page: a failed transition shows templates/error.gts over the page, and the browser's back closes it.
  const failing = await browser.newPage();
  await failing.goto(`${base}/todos/1`);
  s = await state(failing);
  await go(failing, '/failing');
  s = await state(failing);
  check(
    'error page: over the page, at its URL',
    [s.url, s.title, s.root],
    ['/todos/1', 'The server is down', ['/', '/todos', '/todos/1', '/todos/1']],
  );
  await failing.goBack();
  s = await state(failing);
  check(
    'error page: back closes it',
    [s.url, s.title, s.root, s.errors],
    ['/todos/1', 'todo 1', ['/', '/todos', '/todos/1'], []],
  );
} catch (error) {
  failed++;
  results.push(`FAIL ${error.stack ?? error}`);
} finally {
  await browser.close();
}

console.log(results.join('\n'));
process.exit(failed ? 1 : 0);
