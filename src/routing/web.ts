// The routing tree in a browser: the browser's history keeps each entry's tree (history.state), so back, forward and
// reload show the same pages. Frames are WebFrameHosts without a router of their own: the tree keeps the history.
import { mountWebShell } from '../web-app.ts';
import { WebFrameHost } from '../web-host.ts';
import { browserHistory } from './history.ts';
import { startTreeApp, type TreeApp, type TreeApplicationOptions } from './start.ts';

export interface WebTreeApplicationOptions extends Omit<TreeApplicationOptions, 'history'> {
  /** The element the app fills, or a selector for it. Defaults to the body. */
  into?: HTMLElement | string;
  /** The part of the path before the app's URLs, as the router's rootURL. */
  rootURL?: string;
}

export function createWebTreeApplication(options: WebTreeApplicationOptions = {}): Promise<TreeApp> {
  const { nativeDocument, frame } = mountWebShell(options.into);
  return startTreeApp(nativeDocument, new WebFrameHost(frame), {
    ...options,
    history: browserHistory(options.rootURL),
  });
}
