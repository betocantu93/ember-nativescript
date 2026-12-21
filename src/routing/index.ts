// ember-nativescript/routing: Ember's router, with the pages kept in a tree of stacks and tabs, as a native app keeps
// them. See docs/design/routing.md. A spike: the API may change.
//
// The app starts with createNativeTreeApplication (ember-nativescript/routing/native) on a phone, or
// createWebTreeApplication (ember-nativescript/routing/web) in a browser; tests with startTreeApplication
// (ember-nativescript/routing/testing).
export { default as Link, link } from '../../components/routing/Link.gts';
export { default as Stack } from '../../components/routing/Stack.gts';
export { type TabSpec, default as Tabs } from '../../components/routing/Tabs.gts';
export { EntryNavigation, type LinkMethod, type LinkTarget, NavigationController } from './controller.ts';
export { browserHistory, FakeHistory, hashHistory, type HistoryPort, type TreeHistoryState } from './history.ts';
export { startTreeApp, type TreeApp, type TreeApplicationOptions } from './start.ts';
export type { EntrySnap, NavSnap, StackSnap, TabsBackBehavior, TabsSnap, TreeEntry } from './tree.ts';
