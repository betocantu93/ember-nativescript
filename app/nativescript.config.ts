import type { NativeScriptConfig } from '@nativescript/core';

export default {
  id: 'org.inertiaember.native',
  appPath: 'src',
  appResourcesPath: 'App_Resources',
  bundler: 'vite',
  bundlerConfigPath: 'vite.config.mts',
  android: { v8Flags: '--expose_gc', markingMode: 'none' },
} as NativeScriptConfig;
