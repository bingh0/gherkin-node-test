// @ts-check
'use strict';
// A test file that is an ES module, which sets a timer through a STATIC import
// of a node:timers module (the form two step files of a real project use), run
// on one runtime (first review, F4). The timer outlives the file, so a runtime
// that counts it is red with `error[pending-timer]`.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const url = require('node:url');
const { NODE_TEST } = require('../../fixtures/child-env');

const ROOT = path.join(__dirname, '..', '..');
const FEATURE = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n';
const IMPORTS = {
  'node:timers/promises': ["import { setTimeout as sleep } from 'node:timers/promises';", 'sleep(700).catch(() => {});'],
  'node:timers': ["import { setTimeout as later } from 'node:timers';", 'later(() => {}, 700);'],
};

/**
 * @param {'Node' | 'Bun' | 'Deno'} runtime
 * @param {'node:timers/promises' | 'node:timers'} mod
 * @param {'runner-first' | 'import-first'} [order] which import the test file makes first. runner-first (the default) is the
 *   usual layout: the runner is loaded before the step file that imports the timers. import-first is D158's case, a timer
 *   module taken before the runner loaded (second read of unit 15: with import-first, Deno does not count
 *   node:timers/promises either, so the first review's measurement mixed the two).
 * @returns {{ status: number | null, out: string, counted: boolean }}
 */
function runStaticEsm(runtime, mod, order = 'runner-first') {
  const dir = path.join(ROOT, 'fixtures', '.manifest-out', `esm-${process.pid}-${runtime}-${order}-${mod.replace(/\W/g, '')}`);
  fs.mkdirSync(path.join(dir, 'features'), { recursive: true });
  try {
    fs.writeFileSync(path.join(dir, 'features', 'sandbox.feature'), FEATURE);
    const [imp, call] = IMPORTS[mod];
    // Bun runs only a file its discovery matches, so its file is named *.test.mjs.
    const file = path.join(dir, runtime === 'Bun' ? 'run.test.mjs' : 'run.entry.mjs');
    // An ES module specifier is a URL: a Windows path is not one (second read of unit 15).
    const runnerImport = `import * as gnt from ${JSON.stringify(url.pathToFileURL(path.join(ROOT, 'index.js')).href)};`;
    fs.writeFileSync(file, `${order === 'runner-first' ? `${runnerImport}\n${imp}` : `${imp}\n${runnerImport}`}\n`
      + 'const runFeatures = gnt.runFeatures ?? gnt.default.runFeatures;\n'
      + `runFeatures(${JSON.stringify(path.join(dir, 'features'))}, { sandbox: (reg) => { reg.define(/^a thing$/, async () => { ${call} }); } });\n`);
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const [cmd, args] = runtime === 'Node' ? ['node', [...NODE_TEST, file]]
      : runtime === 'Bun' ? ['bun', ['test', './run.test.mjs']]
        : ['deno', ['test', '--allow-read', '--allow-env', '--no-check', file]];
    const r = spawnSync(cmd, args, { cwd: dir, env, encoding: 'utf8', timeout: 120000 });
    if (r.error) throw new Error(`cannot run ${runtime} on this host: ${r.error.message}`);
    const out = r.stdout + r.stderr;
    return { status: r.status, out, counted: out.includes('error[pending-timer]') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { runStaticEsm };
