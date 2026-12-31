// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). The test file catches the refusal that
// runFeatures raises out of the call (D148) and goes on: the run must still be
// red, from the record.
const path = require('node:path');
const isBun = !!process.versions.bun;
const { test } = require(isBun ? 'bun:test' : 'node:test');
const { runFeatures } = require('../../../index');

test('a test of its own', () => {});
try {
  runFeatures(path.join(__dirname, '..', 'counter'), {
    counter: (reg) => {
      reg.define(/^the counter is (\d+)$/g, () => {});
    },
  });
} catch { /* swallowed on purpose */ }
console.log('gnt-fixture: the test file went on after catching the refusal');
