// Tests run in Node: .gts components compile as in the app, and @nativescript/core is a stub (see
// ember-nativescript/testing).
import { defineConfig } from 'vitest/config';
import { emberTestConfig } from 'ember-nativescript/vitest';

export default defineConfig(emberTestConfig());
