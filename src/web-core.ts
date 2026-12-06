// What an app gets for @nativescript/core in a browser (the web Vite config points the import here): the names an app
// commonly imports, done with the browser's APIs where there's a match. ApplicationSettings keeps values in
// localStorage, dialogs are the browser's, Utils.openUrl opens a tab. Views render through the web adapter, not these
// classes; native APIs (UIKit, Android) aren't here, so guard them with `__WEB__` or isWeb().
/* eslint-disable @typescript-eslint/no-extraneous-class -- placeholders for classes the web never constructs */

export * from './testing-core.ts';

export const isIOS = false;
export const isAndroid = false;

const store = (): Storage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};
const PREFIX = 'ns:';
const read = (key: string): unknown => {
  const raw = store()?.getItem(PREFIX + key);
  if (raw === null || raw === undefined) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};
const write = (key: string, value: unknown): void => {
  try {
    store()?.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the value lasts this session only, as nothing keeps it.
  }
};

export const ApplicationSettings = {
  getString: (key: string, fallback?: string) => (read(key) as string | undefined) ?? fallback,
  setString: (key: string, value: string) => write(key, value),
  getNumber: (key: string, fallback?: number) => (read(key) as number | undefined) ?? fallback,
  setNumber: (key: string, value: number) => write(key, value),
  getBoolean: (key: string, fallback?: boolean) => (read(key) as boolean | undefined) ?? fallback,
  setBoolean: (key: string, value: boolean) => write(key, value),
  hasKey: (key: string) => store()?.getItem(PREFIX + key) !== null && store()?.getItem(PREFIX + key) !== undefined,
  remove: (key: string) => store()?.removeItem(PREFIX + key),
  clear: () => {
    const all = store();
    if (!all) return;
    for (const key of Object.keys(all)) if (key.startsWith(PREFIX)) all.removeItem(key);
  },
  getAllKeys: () =>
    Object.keys(store() ?? {})
      .filter((key) => key.startsWith(PREFIX))
      .map((key) => key.slice(PREFIX.length)),
};

export const Screen = {
  get mainScreen() {
    return {
      widthDIPs: globalThis.innerWidth ?? 390,
      heightDIPs: globalThis.innerHeight ?? 844,
      scale: globalThis.devicePixelRatio ?? 1,
    };
  },
};

export const Device = {
  os: 'web',
  osVersion: '',
  model: 'browser',
  get language() {
    return (globalThis.navigator?.language ?? 'en').split('-')[0];
  },
  get region() {
    return (globalThis.navigator?.language ?? 'en-US').split('-')[1] ?? '';
  },
};

export const Utils = {
  android: {},
  ios: {},
  isRealDevice: () => false,
  openUrl: (url: string) => Boolean(globalThis.open?.(url, '_blank', 'noopener')),
};

type DialogOptions = { title?: string; message?: string; okButtonText?: string; defaultText?: string };
const text = (options: string | DialogOptions): string =>
  typeof options === 'string' ? options : [options.title, options.message].filter(Boolean).join('\n\n');

export const alert = (options: string | DialogOptions): Promise<void> =>
  Promise.resolve(globalThis.alert(text(options)));
export const confirm = (options: string | DialogOptions): Promise<boolean> =>
  Promise.resolve(globalThis.confirm(text(options)));
export const prompt = (options: string | DialogOptions): Promise<{ result: boolean; text: string }> => {
  const answer = globalThis.prompt(text(options), typeof options === 'string' ? '' : (options.defaultText ?? ''));
  return Promise.resolve({ result: answer !== null, text: answer ?? '' });
};
export const Dialogs = { alert, confirm, prompt };
