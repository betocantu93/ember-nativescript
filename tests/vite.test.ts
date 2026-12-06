import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { emberVendorExcludes } from '../src/vendor-excludes.ts';

function write(file: string, json: object): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(json));
}

describe('emberVendorExcludes', () => {
  it("keeps Ember and what builds on it out of NativeScript's dev vendor bundle", () => {
    const root = mkdtempSync(path.join(tmpdir(), 'ember-ns-'));
    const app = path.join(root, 'app');
    write(path.join(app, 'package.json'), {
      dependencies: {
        'ember-source': '*',
        '@glimmer/component': '*',
        'ember-nativescript': '*',
        'ember-concurrency': '*',
        'my-addon': '*',
        dayjs: '*',
        '@nativescript/core': '*',
        missing: '*',
      },
      devDependencies: { vite: '*' },
    });
    // Hoisted to the workspace root, as pnpm and npm workspaces do.
    write(path.join(root, 'node_modules/ember-nativescript/package.json'), {
      peerDependencies: { 'ember-source': '*' },
    });
    write(path.join(app, 'node_modules/ember-concurrency/package.json'), {
      dependencies: { '@glimmer/tracking': '*' },
    });
    write(path.join(app, 'node_modules/my-addon/package.json'), { keywords: ['ember-addon'] });
    write(path.join(app, 'node_modules/dayjs/package.json'), {});
    write(path.join(app, 'node_modules/@nativescript/core/package.json'), { dependencies: { tslib: '*' } });

    expect(emberVendorExcludes(app).sort()).toEqual(
      ['@glimmer/component', 'ember-concurrency', 'ember-nativescript', 'ember-source', 'my-addon'].sort(),
    );
  });
});
