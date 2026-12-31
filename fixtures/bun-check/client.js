// @ts-check
'use strict';
// fixtures/bun-check/client.js -- start drive.js (see there) and read its answer.
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { plainReporterEnv } = require('../child-env');

/**
 * @typedef {{ status: number | null, signal: string | null, out: string, tree: string[],
 *   files: Record<string, string | null>, tmp: string[], report?: string | null, created?: string[] }} DriveResult
 */

/**
 * Run a spec through the driver, in a node process of its own.
 * @param {{ files?: Record<string, string>, actions: any[], read?: string[] }} spec
 * @returns {{ project: string, results: DriveResult[] }}
 */
function drive(spec) {
  // The driver's runs inherit this: the tests read what Bun prints, its plain print (see ../child-env.js).
  const env = plainReporterEnv(process.env);
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const r = spawnSync('node', [path.join(__dirname, 'drive.js')], { input: JSON.stringify(spec), encoding: 'utf8', env,
    maxBuffer: 64 * 1024 * 1024, timeout: 240000 });
  if (r.error) throw new Error(`cannot run the driver: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`the driver failed (${r.status}):\n${r.stdout}\n${r.stderr}`);
  return JSON.parse(r.stdout);
}

module.exports = { drive };

/**
 * Run one of this repository's fixture suites on Bun through the check, as a
 * full run: the suite is the one test file of a project the driver makes
 * (`suite.test.js`, which requires the fixture), with the manifest beside it,
 * seeded with `earlier` when given. The fixture reads MANIFEST from its
 * environment.
 * @param {string} fixture absolute path of the fixture's suite
 * @param {Record<string, string>} env @param {string | null} earlier
 * @returns {{ status: number | null, out: string, manifestText: string | null, pending: string | null }}
 */
function checkFixture(fixture, env, earlier) {
  const r = drive({
    files: { 'suite.test.js': `require(${JSON.stringify(fixture)});\n`, ...(earlier === null ? {} : { 'run-manifest.ndjson': earlier }) },
    actions: [{ do: 'check', env: { ...env, MANIFEST: '$PROJECT/run-manifest.ndjson' } }],
    read: ['run-manifest.ndjson', 'run-manifest.ndjson.pending'],
  }).results[0];
  return { status: r.status, out: r.out, manifestText: r.files['run-manifest.ndjson'], pending: r.files['run-manifest.ndjson.pending'] };
}

module.exports.checkFixture = checkFixture;
