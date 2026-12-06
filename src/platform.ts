// Which platform the app runs on, for templates: {{#if (isIOS)}}…{{/if}}. Set from the adapter when a document is
// created, which happens once, before anything renders. `web` is the browser, through the web adapter.
export type Platform = 'ios' | 'android' | 'web';

let current: Platform | undefined;

export function setPlatform(platform: Platform | undefined): void {
  current = platform;
}

export const platform = (): Platform | undefined => current;
export const isIOS = (): boolean => current === 'ios';
export const isAndroid = (): boolean => current === 'android';
export const isWeb = (): boolean => current === 'web';
