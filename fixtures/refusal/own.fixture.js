// @ts-check
'use strict';
// Fixture for the D9 scenarios (scope/0.13/features/how-a-refusal-arrives.feature),
// spawned on Node, Bun and Deno by test/steps/how-a-refusal-arrives.steps.js and
// never auto-discovered. The test file registers a test of its own, then its definer
// refuses a definition: the global-flag pattern is refused,
// so the pattern after it is never defined. The two marker lines let the run show
// how far the definer got.
const path = require('node:path');
const isBun = !!process.versions.bun;
const { test } = require(isBun ? 'bun:test' : 'node:test');
const { runFeatures } = require('../../index');

test('a test of its own', () => {});

runFeatures(path.join(__dirname, 'counter'), {
  counter: (reg) => {
    console.log('gnt-fixture: reached the global-flag definition');
    reg.define(/^the counter is (\d+)$/g, (w, n) => { w.count = Number(n); });
    reg.define(/^I add (\d+)$/, (w, n) => { w.count += Number(n); });
    console.log('gnt-fixture: defined the pattern after it');
  },
});
console.log('gnt-fixture: the test file loaded past the runFeatures call');
