// Which of an app's dependencies are Ember, or build on it. Kept apart from vite.ts, which loads @nativescript/vite.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  keywords?: string[];
  'ember-addon'?: unknown;
}

const isEmberName = (name: string): boolean =>
  name === 'ember-source' || name.startsWith('@ember/') || name.startsWith('@glimmer/');

function readPackage(file: string): PackageJson | undefined {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as PackageJson;
  } catch {
    return undefined;
  }
}

// Walks up from the project like Node does, so hoisted and workspace installs are found too.
function findPackage(name: string, projectRoot: string): PackageJson | undefined {
  for (let dir = projectRoot; ; dir = path.dirname(dir)) {
    const file = path.join(dir, 'node_modules', name, 'package.json');
    if (existsSync(file)) return readPackage(file);
    if (path.dirname(dir) === dir) return undefined;
  }
}

/**
 * The app's dependencies that are Ember or build on it: ember-source, @glimmer/*, @ember/*, Ember addons, and any
 * package that depends on one of those. These must not go in NativeScript's dev vendor bundle.
 */
export function emberVendorExcludes(projectRoot: string = process.cwd()): string[] {
  const app = readPackage(path.join(projectRoot, 'package.json'));
  const names = Object.keys({ ...app?.dependencies });

  return names.filter((name) => {
    if (isEmberName(name)) return true;
    const pkg = findPackage(name, projectRoot);
    if (!pkg) return false;
    if (pkg['ember-addon'] || pkg.keywords?.includes('ember-addon')) return true;
    return Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies }).some(isEmberName);
  });
}
