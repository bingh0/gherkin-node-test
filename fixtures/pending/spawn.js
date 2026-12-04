// @ts-check
'use strict';
// Spawns the fixture of pending timers on a runtime (never auto-discovered).
// Shared by test/pending-timers-end.test.js and the step files of unit 10.
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ROOT, MANIFEST_DIR } = require('../outside/spawn');
const { plainReporterEnv, NODE_TEST, isolationNoneFlag } = require('../child-env');

const VITEST_BIN = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');

const FIX = 'fixtures/pending';

/**
 * @param {string} runtime Node | Node (direct) | Node (force exit) | Node (one process) | Bun | Deno |
 *   vitest | vitest+reporter; "<Bun | Deno | Node (one process)> (two files)" runs quiet.fixture.js
 *   first and the suite second, in one process (review F1 of unit 10)
 * @param {Record<string, string>} [extra] the fixture's environment (see define.js)
 * @param {string[]} [more] more arguments for vitest (a shard flag)
 * @returns {{ status: number | null, out: string, ms: number }}
 */
function run(runtime, extra = {}, more = []) {
  // The tests of this fixture count a failure's lines: the runtime's plain print (see ../child-env.js).
  const env = { ...plainReporterEnv(process.env), NO_COLOR: '1', ...extra };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  delete env.GNT_SHARD_DIR;
  if (runtime === 'vitest+reporter') env.PENDING_REPORTER = '1';
  const file = extra.ENTRY ? `${FIX}/entry.fixture.js` : `${FIX}/suite.fixture.js`;
  const two = runtime.endsWith(' (two files)');
  if (two) runtime = runtime.slice(0, -' (two files)'.length);
  const files = two ? [`${FIX}/quiet.fixture.js`, file] : [file];
  /** @type {[string, string[]]} */
  const [cmd, args] = runtime === 'Node' ? ['node', [...NODE_TEST, file]]
    : runtime === 'Node (force exit)' ? ['node', [...NODE_TEST, '--test-force-exit', file]]
      : runtime === 'Node (one process)' ? ['node', [...NODE_TEST, isolationNoneFlag(), ...files]]
        : runtime === 'Node (direct)' ? ['node', [file]]
          : runtime === 'Bun' ? ['bun', ['test', ...files.map((f) => `./${f}`)]]
            : runtime.startsWith('vitest') ? ['node', [VITEST_BIN, 'run', '--config', `${FIX}/vitest.config.mjs`, ...more]]
              : ['deno', ['test', '--no-check', '--allow-read', '--allow-env', '--allow-net=127.0.0.1', '--allow-run', `--allow-write=${MANIFEST_DIR}`, ...files]];
  const t0 = Date.now();
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', env, timeout: 120000 });
  if (r.error) throw new Error(`cannot run ${runtime} on this host (${cmd}): ${r.error.message}`);
  return { status: r.status, out: r.stdout + r.stderr, ms: Date.now() - t0 };
}

/** The runner's pending-timer lines. @param {{ out: string }} r */
// vitest prints the error the runner's end hook throws as `Error: <line>`.
const pendingLines = (r) => r.out.split('\n').filter((l) => l.includes('error[pending-timer]')).map((l) => l.trim().replace(/^Error: /, ''));

/**
 * Run the fixture on each runtime with one environment, each run with a
 * manifest of its own (seeded with the earlier manifest when `earlier`), for
 * the step files of unit 10. On Node, which waits for a timer that keeps the
 * process alive, a timer of the fixture's default 60 s is made 300 ms unless
 * `keepMs` (the verdict is the same: it is pending when the file ends).
 * @param {string[]} runtimes @param {Record<string, string>} env
 * @param {{ name: string, earlier: boolean, keepMs?: boolean }} how
 * @returns {{ rt: string, status: number | null, out: string, ms: number, manifest: string, manifestText: string | null }[]}
 */
function runRows(runtimes, env, how) {
  const { manifestFor, readManifest, cleanManifests } = require('../outside/spawn');
  try {
    return runtimes.map((rt) => {
      // Unit 11 (D82, D109): a full run on Bun with a manifest is a run of
      // its check, the one way a manifest is placed on Bun.
      if (rt === 'Bun') {
        const { EARLIER } = require('../outside/spawn');
        const file = path.join(ROOT, FIX, env.ENTRY ? 'entry.fixture.js' : 'suite.fixture.js');
        const t0 = Date.now();
        const c = require('../bun-check/client').checkFixture(file, env, how.earlier ? EARLIER : null);
        return { rt, status: c.status, out: c.out, ms: Date.now() - t0, manifest: 'run-manifest.ndjson', manifestText: c.manifestText };
      }
      const manifest = manifestFor(`pending-${how.name}-${rt}`, how.earlier);
      const shortOnNode = rt.startsWith('Node') && rt !== 'Node (force exit)' && !how.keepMs && env.TIMER_MS === undefined;
      const r = run(rt, { ...env, ...(shortOnNode ? { TIMER_MS: '300' } : {}), MANIFEST: manifest });
      return { rt, ...r, manifest, manifestText: readManifest(manifest) };
    });
  } finally { cleanManifests(); }
}

/**
 * A run that expects this run's manifest in place, seeded with the earlier
 * manifest: on Bun a full run and its check (D109; unit 11: on Bun only the
 * check places a manifest), elsewhere the runtime alone.
 * @param {string} rt @param {Record<string, string>} env @param {string} name
 * @returns {{ status: number | null, out: string, manifest: string | null }}
 */
function placedRun(rt, env, name) {
  const { EARLIER, manifestFor, readManifest } = require('../outside/spawn');
  if (rt === 'Bun') {
    const c = require('../bun-check/client').checkFixture(path.join(ROOT, FIX, 'suite.fixture.js'), env, EARLIER);
    return { status: c.status, out: c.out, manifest: c.manifestText };
  }
  const m = manifestFor(name, true);
  const r = run(rt, { ...env, MANIFEST: m });
  return { status: r.status, out: r.out, manifest: readManifest(m) };
}

module.exports = { run, pendingLines, runRows, placedRun };
