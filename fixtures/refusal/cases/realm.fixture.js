// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). F5: a stateful pattern made in another realm.
const path = require('node:path');
const vm = require('node:vm');
const isBun = !!process.versions.bun;
const { test } = require(isBun ? 'bun:test' : 'node:test');
const { runFeatures } = require('../../../index');

test('a test of its own', () => {});
runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    reg.define(vm.runInNewContext('/^the counter is (\\d+)$/g'), () => {});
  },
});
