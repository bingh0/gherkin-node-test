// @ts-check
'use strict';
// Fixture for test/whole-sentence.test.js, spawned on the runtime running that suite and never
// auto-discovered: the definer refuses a pattern that does not start with ^.
const path = require('node:path');
const { runFeatures } = require('../../../index');

runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    reg.define(/the counter is (\d+)$/, (w, n) => { w.count = Number(n); });
    reg.define(/^I add (\d+)$/, (w, n) => { w.count += Number(n); });
  },
});
console.log('gnt-fixture: the test file loaded past the runFeatures call');
