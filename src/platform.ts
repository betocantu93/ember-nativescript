// Which platform the app runs on, for templates: {{#if (isIOS)}}…{{/if}}. Set from the adapter when a document is
// created, which happens once, before anything renders.
let current: 'ios' | 'android' | undefined;

export function setPlatform(platform: 'ios' | 'android' | undefined): void {
  current = platform;
}

export const platform = (): 'ios' | 'android' | undefined => current;
export const isIOS = (): boolean => current === 'ios';
export const isAndroid = (): boolean => current === 'android';
