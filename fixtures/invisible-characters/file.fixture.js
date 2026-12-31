// @ts-check
'use strict';
// Fixture for test/invisible-characters-runtimes.test.js, spawned on Node, Bun
// and Deno and never auto-discovered. The test file registers a test of its
// own, then reads a feature folder (named by GNT_FIXTURE_DIR, written by the
// test) that holds a refused character, through the `runFeatureFile, StepRegistry` door. The
// marker lines show how far the file got.
const path = require('node:path');
const isBun = !!process.versions.bun;
const { test } = require(isBun ? 'bun:test' : 'node:test');
const { runFeatureFile, StepRegistry } = require('../../index');

const DIR = /** @type {string} */ (process.env.GNT_FIXTURE_DIR);
test('a test of its own', () => {});

/** @param {any} reg */
const define = (reg) => reg.define(/^the counter is (\d+)$/, () => { console.log('gnt-fixture: a step ran'); });
// GNT_FIXTURE_CATCH: the test file catches what the door raises and goes on (D148: the refusal is on record and the run is red all the same).
try { runFeatureFile(path.join(DIR, 'counter.feature'), (() => { const reg = new StepRegistry(); define(reg); return reg; })()); } catch (e) {
  if (!process.env.GNT_FIXTURE_CATCH) throw e;
  console.log('gnt-fixture: the test file caught the refusal');
}
console.log('gnt-fixture: the test file loaded past the call');
