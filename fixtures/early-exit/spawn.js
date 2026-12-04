// @ts-check
'use strict';
// Spawns the early-exit fixture on a runtime (never auto-discovered). Shared by
// test/early-exit.test.js and test/steps/runs-that-end-early.steps.js.
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { NODE_TEST } = require('../child-env');

const ROOT = path.join(__dirname, '..', '..');
const FIX = 'fixtures/early-exit';
const VITEST_BIN = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');
/** Where a run's manifest goes: the folder the Deno lane may write. */
const MANIFEST_DIR = 'fixtures/.manifest-out/early-exit';

/**
 * @param {string} runtime Node | Node (direct) | Bun | Deno | vitest
 * @param {Record<string, string>} [extra] the fixture's environment (see define.js)
 * @param {string[]} [flags] flags of the runtime's own test command (Node and Bun)
 * @returns {{ status: number | null, out: string }}
 */
function run(runtime, extra = {}, flags = []) {
  const env = { ...process.env, NO_COLOR: '1', ...extra };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const file = `${FIX}/suite.fixture.js`;
  /** @type {[string, string[]]} */
  const [cmd, args] = runtime === 'Node' ? ['node', [...NODE_TEST, ...flags, file]]
    : runtime === 'Node (direct)' ? ['node', [file]]
      : runtime === 'Bun' ? ['bun', ['test', ...flags, `./${file}`]]
        : runtime === 'Deno' ? ['deno', ['test', '--no-check', '--allow-read', '--allow-env', `--allow-write=${MANIFEST_DIR}`, file]]
          : ['node', [VITEST_BIN, 'run', '--config', `${FIX}/vitest.config.mjs`]];
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', env, timeout: 120000 });
  if (r.error) throw new Error(`cannot run ${runtime} on this host (${cmd}): ${r.error.message}`);
  return { status: r.status, out: r.stdout + r.stderr };
}

module.exports = { run, ROOT, MANIFEST_DIR };
