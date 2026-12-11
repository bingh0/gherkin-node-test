// @ts-check
'use strict';
// Steps for scope/0.13/features/name-filters.feature (D32, D55).
//
// The scenarios name no runtime, and are PROVED ON NODE ONLY: both steps spawn
// Node with a name filter, whatever runtime runs this suite, because Node is
// where the filter's text can be read, so where the guard can say why a filter
// ran nothing. Deno gives the general line and vitest (with the reporter) the
// true reason; Bun runs no end-of-file hook when only todo placeholders match
// and exits 0. Those are held by test/runner.test.js ("name filter (Bun,
// Deno)") and features/vitest/edges.lane.js, not by these scenarios.
//
// The scenario's folder holds the described scenario and, beside it, one
// scenario that has step code ("the counter shines"): the guard speaks of a
// filter that left a runnable scenario unrun, so the folder needs one.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ROOT, OUT_DIR } = require('./world');
const { NODE_TEST } = require('../../fixtures/child-env');

const INDEX = path.join(ROOT, 'index.js');

/**
 * @param {any} w @param {string} pattern the name filter, passed to node as written
 */
function runFiltered(w, pattern) {
  const dir = fs.mkdtempSync(path.join(OUT_DIR, 'gnt-filter-'));
  try {
    fs.mkdirSync(path.join(dir, 'features'));
    fs.writeFileSync(path.join(dir, 'features', 'glow.feature'),
      `Feature: Glow\n  Scenario: ${w.title}\n    Given the counter glows\n\n  Scenario: the counter shines\n    Given the counter shines\n`);
    fs.writeFileSync(path.join(dir, 'suite.test.js'),
      `const { runFeatures } = require(${JSON.stringify(INDEX)});\n`
      + `runFeatures(${JSON.stringify(path.join(dir, 'features'))}, {\n`
      + '  glow: (reg) => { reg.define(/^the counter shines$/, () => {}); },\n'
      + `}, { wip: [${w.held ? "'glow'" : ''}] });\n`);
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const r = spawnSync('node', [...NODE_TEST, `--test-name-pattern=${pattern}`, 'suite.test.js'],
      { cwd: dir, encoding: 'utf8', env });
    if (r.error) throw new Error(`cannot run node: ${r.error.message}`);
    w.status = r.status;
    w.out = r.stdout + r.stderr;
    w.guard = w.out.split('\n').find((/** @type {string} */ l) => l.startsWith('gherkin-node-test: the filter'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  reg.define(/^a scenario "([^"]+)" that has no step code and is listed in no debt register$/, (w, title) => {
    w.title = title;
    w.held = false;
  });

  reg.define(/^a scenario "([^"]+)" held in the debt register$/, (w, title) => {
    w.title = title;
    w.held = true;
  });

  reg.define(/^the suite runs (?:on Node )?with a name filter that matches only "([^"]+)"$/, (w, title) => {
    assert.strictEqual(title, w.title);
    runFiltered(w, title);
  });

  reg.define(/^the system receives a failure code from the process$/, (w) => {
    assert.ok(typeof w.status === 'number' && w.status !== 0, `a failure code, got ${w.status}:\n${w.out}`);
  });

  reg.define(/^the reader of the verdict sees that the matched scenario has no step code and is in no register$/, (w) => {
    assert.ok(w.guard, `the guard's line:\n${w.out}`);
    assert.ok(w.guard.includes('a scenario it matched has no step code and is in no debt register, so nothing ran'), w.guard);
  });

  reg.define(/^the message does not say that the filter matched only scenarios held in the register$/, (w) => {
    assert.ok(w.guard, `the guard's line is there to be read:\n${w.out}`);
    // step-lint: allow unearned-absence -- guarded: the guard's own line is asserted present above, and the D55 scenario asserts the held wording on a run that holds
    assert.ok(!/wip-held|held in/.test(w.guard), w.guard);
  });

  reg.define(/^the reader of the verdict sees that the filter matched only scenarios held in the register$/, (w) => {
    assert.ok(w.guard, `the guard's line:\n${w.out}`);
    assert.ok(w.guard.includes('matched no runnable scenario, only wip-held ones'), w.guard);
    // step-lint: allow unearned-absence -- guarded: the guard's line and its held wording are asserted above
    assert.ok(!w.guard.includes('no step code'), w.guard);
  });
};
