// Builds dist/: JavaScript through Vite (templates and decorators compiled by vite-plugin-ember-gts), declarations
// through ember-tsc, then points the declarations' relative imports at the .js files that ship (./dom.ts → ./dom.js,
// ../components/NativeList.gts → ../components/NativeList.js), the way the JavaScript already does.
import { execFileSync } from 'node:child_process';
import { cpSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const run = (command, args) => execFileSync(command, args, { stdio: 'inherit' });

run('pnpm', ['exec', 'vite', 'build', '-c', 'vite.lib.config.ts', '--logLevel', 'warn']);
run('pnpm', ['exec', 'ember-tsc', '-p', 'tsconfig.build.json']);

// The Glint types are a hand-written declaration file: shipped as is.
cpSync('types', 'dist/types', { recursive: true });

const RELATIVE = /((?:from|import)\s*\(?\s*['"])(\.{1,2}\/[^'"]+?)(?:\.d)?\.g?ts(['"])/g;

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (path.endsWith('.d.ts')) yield path;
  }
}

let count = 0;
for (const path of files('dist')) {
  const source = readFileSync(path, 'utf8');
  const rewritten = source.replace(RELATIVE, '$1$2.js$3');
  if (rewritten !== source) {
    writeFileSync(path, rewritten);
    count++;
  }
}
console.log(`dist/ built; relative imports rewritten in ${count} declaration files.`);
