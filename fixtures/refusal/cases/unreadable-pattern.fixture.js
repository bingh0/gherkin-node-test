// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). D166: a pattern that looks like a regular
// expression and whose source and flags cannot be read.
const path = require('node:path');
const isBun = !!process.versions.bun;
const { test } = require(isBun ? 'bun:test' : 'node:test');
const { runFeatures } = require('../../../index');

test('a test of its own', () => {});
runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    reg.define(new Proxy(/^the counter is (\d+)$/, {}), () => {});
  },
});
console.log('gnt-fixture: the test file loaded past the runFeatures call');
