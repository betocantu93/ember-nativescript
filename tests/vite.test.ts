import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { emberVendorExcludes } from '../src/vendor-excludes.ts';
import { webFlag } from '../src/web-flag.ts';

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

describe('webFlag', () => {
  const transform = (code: string, id = '/src/app.ts'): string | undefined => {
    const plugin = webFlag(false);
    const handler = plugin.transform as (code: string, id: string) => { code: string } | undefined;
    return handler.call({}, code, id)?.code;
  };

  it('writes the value into a module the dev server serves, keeping its length', () => {
    const code = 'if (__WEB__) start();\nexport const kind = typeof __WEB__, on = !__WEB__ ? 1 : 2;';
    const out = transform(code)!;
    expect(out).toBe('if (false  ) start();\nexport const kind = typeof false  , on = !false   ? 1 : 2;');
    expect(out).toHaveLength(code.length);
    expect(new Function(`${out.replace('export ', '')}; return [kind, on];`)()).toEqual(['boolean', 1]);
  });

  it('leaves properties, longer names, strings and modules without it alone', () => {
    expect(transform("globalThis.__WEB__ = x; const __WEB__X = 1; log('__WEB__');")).toBeUndefined();
    expect(transform('const a = 1;')).toBeUndefined();
    expect(transform('a { content: "__WEB__" }', '/src/app.css')).toBeUndefined();
  });

  it('runs only in the dev server: a build uses define', () => {
    expect(webFlag(false).apply).toBe('serve');
    expect(transform('x = __WEB__', '/src/app.ts')).toBe('x = false  ');
    const web = webFlag(true).transform as (code: string, id: string) => { code: string };
    expect(web.call({}, 'x = __WEB__', '/a.ts').code).toBe('x = true   ');
  });
});
