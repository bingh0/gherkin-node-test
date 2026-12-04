// @ts-check
'use strict';
// Spawns the fixture of failures outside a step on a runtime (never
// auto-discovered). Shared by test/outside.test.js and
// test/steps/failures-outside-a-step.steps.js.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { NODE_TEST, isolationNoneFlag } = require('../child-env');

const ROOT = path.join(__dirname, '..', '..');
const FIX = 'fixtures/outside';
const VITEST_BIN = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');
/** The folder of this process's manifests: the process id keeps two suites apart. */
const MANIFEST_DIR = `fixtures/.manifest-out/outside-${process.pid}`;

/**
 * @param {string} runtime Node | Node (direct) | Bun | Deno | vitest | vitest+reporter
 * @param {Record<string, string>} [extra] the fixture's environment (see define.js)
 * @param {string[]} [more] more arguments for vitest (a shard flag, a name filter)
 * @returns {{ status: number | null, out: string }}
 */
function run(runtime, extra = {}, more = []) {
  const env = { ...process.env, NO_COLOR: '1', ...extra };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  delete env.GNT_SHARD_DIR;
  if (runtime === 'vitest+reporter') env.OUTSIDE_REPORTER = '1';
  const file = extra.SUITE ?? `${FIX}/suite.fixture.js`;
  // SUITE2: a second test file, run after the first in the same process
  // (Node (one process) only).
  const files = runtime === 'Node (one process)' && extra.SUITE2 ? [file, extra.SUITE2] : [file];
  // DENO_ALLOW_RUN=1: Deno may start a child process.
  const allowRun = extra.DENO_ALLOW_RUN === '1' ? ['--allow-run'] : [];
  /** @type {[string, string[]]} */
  const [cmd, args] = runtime === 'Node' ? ['node', [...NODE_TEST, file]]
    : runtime === 'Node (one process)' ? ['node', [...NODE_TEST, isolationNoneFlag(), ...files]]
    : runtime === 'Node (direct)' ? ['node', [file]]
    : runtime === 'Bun' ? ['bun', ['test', `./${file}`]]
      : runtime === 'Deno' ? ['deno', ['test', '--no-check', '--allow-read', '--allow-env', ...allowRun, `--allow-write=${MANIFEST_DIR}`, file]]
        : ['node', [VITEST_BIN, 'run', '--config', `${FIX}/vitest.config.mjs`, ...more]];
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', env, timeout: 120000 });
  if (r.error) throw new Error(`cannot run ${runtime} on this host (${cmd}): ${r.error.message}`);
  return { status: r.status, out: r.stdout + r.stderr };
}

/** The earlier manifest a run must leave alone, as bytes. */
const EARLIER = '{"run-manifest":1}\n{"file":"counter/counter.feature","title":"an earlier run","status":"passed"}\n';

/**
 * A fresh manifest path for one run, under this process's folder, with the
 * earlier manifest on disk when `earlier` is set. Returns the path relative to
 * the repository root.
 * @param {string} name @param {boolean} earlier
 */
function manifestFor(name, earlier) {
  const dir = path.join(ROOT, MANIFEST_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name.replace(/\W+/g, '-')}.ndjson`);
  fs.rmSync(file, { force: true });
  if (earlier) fs.writeFileSync(file, EARLIER);
  // With `/` on every system: the tests look for this path in the runner's lines, which name a path so (part A1).
  return path.relative(ROOT, file).split(path.sep).join('/');
}

/** @param {string} rel @returns {string | null} */
function readManifest(rel) {
  try { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); } catch { return null; }
}

/** Remove this process's manifest folder. */
function cleanManifests() {
  fs.rmSync(path.join(ROOT, MANIFEST_DIR), { recursive: true, force: true });
}

module.exports = { run, ROOT, MANIFEST_DIR, EARLIER, manifestFor, readManifest, cleanManifests };
