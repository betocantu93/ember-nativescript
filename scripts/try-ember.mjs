// Runs the tests against another ember-source: `pnpm try:ember 7.5.0-beta.4`, or a dist-tag (`beta`, `alpha`).
// Installs it in place of the one in package.json, runs the Vitest suites, then puts package.json and the lockfile
// back (pass --keep to leave it installed, as CI does). The routing tree's Ember contract tests
// (tests/routing-ember-contract.test.ts) are the ones that say which assumption an Ember release broke.
import { execFileSync } from 'node:child_process';

const [spec, ...flags] = process.argv.slice(2);
if (!spec) {
  console.error('Usage: pnpm try:ember <version or dist-tag> [--keep]');
  process.exit(2);
}
const keep = flags.includes('--keep');
const run = (command, args) => execFileSync(command, args, { stdio: 'inherit' });

let failed = false;
try {
  run('pnpm', ['add', '--workspace-root', '--save-dev', `ember-source@${spec}`]);
  const version = execFileSync('node', ['-p', "require('ember-source/package.json').version"]).toString().trim();
  console.log(`\nember-source ${version}\n`);
  try {
    run('pnpm', ['exec', 'vitest', 'run']);
    run('pnpm', ['exec', 'vitest', 'run', '-c', 'vitest.template.config.ts']);
  } catch {
    failed = true;
  }
} finally {
  if (!keep) {
    run('git', ['checkout', '--', 'package.json', 'pnpm-lock.yaml']);
    run('pnpm', ['install', '--frozen-lockfile']);
  }
}
process.exit(failed ? 1 : 0);
