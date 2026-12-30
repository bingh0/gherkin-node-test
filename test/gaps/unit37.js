// @ts-check
'use strict';
// The cases the gap pins of unit 37 share: two scenarios, an older manifest,
// and a run of the test file by `node <file>` or through a runtime's own test
// command. Not a test file.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { runCase, writeCase } = require('../../fixtures/needs/spawn');

/** Two scenarios, `one` (Given a) and `two` (Given b). */
const FEATURE = 'Feature: A\n  Scenario: one\n    Given a\n  Scenario: two\n    Given b\n';
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
const MANIFEST = 'm.ndjson';
const OPTS = `{ manifest: ${JSON.stringify(MANIFEST)} }`;
/** The call: `a` and `b` are the bodies of the two steps. @param {string} [a] @param {string} [b] */
const call = (a = '', b = '') => `runFeatures('features', { a: (r) => { r.define(/^a$/, () => { ${a} }); r.define(/^b$/, () => { ${b} }); } }, ${OPTS});\n`;
const FAILS = "throw new Error('a fails');";

/** @typedef {{ status: number | null, out: string, manifest: string | null, read?: Record<string, string | null> }} Ran */

/** `node <file>`. @param {string} body @param {Record<string, string>} [files] @returns {Ran} */
function nodeFile(body, files = {}) {
  const { dir, entry } = writeCase('Node', { features: { 'a.feature': FEATURE }, files: { [MANIFEST]: SEED, ...files }, body });
  try {
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const r = spawnSync('node', [`./${entry}`], { cwd: dir, encoding: 'utf8', env, timeout: 120000 });
    if (r.error) throw new Error(`cannot run Node: ${r.error.message}`);
    let manifest = null;
    try { manifest = fs.readFileSync(path.join(dir, MANIFEST), 'utf8'); } catch { /* none */ }
    return { status: r.status, out: r.stdout + r.stderr, manifest };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** The runtime's own test command. @param {import('../../fixtures/needs/spawn').Runtime} rt @param {string} body @param {Record<string, any>} [extra] @returns {Ran} */
function on(rt, body, extra = {}) {
  const r = runCase(rt, { features: { 'a.feature': FEATURE }, files: { [MANIFEST]: SEED }, body, ...extra, read: [MANIFEST, ...(extra.read ?? [])] });
  return { status: r.status, out: r.out, manifest: r.read[MANIFEST], read: r.read };
}

/** Whether the run says anything of the runner's. @param {Ran} r */
const silent = (r) => !r.out.includes('gherkin-node-test: ') && !r.out.includes('error[');

module.exports = { FEATURE, SEED, MANIFEST, OPTS, FAILS, call, nodeFile, on, silent };
