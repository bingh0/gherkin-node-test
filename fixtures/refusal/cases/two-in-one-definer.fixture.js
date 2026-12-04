// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). D61: a definer catches its first
// refusal and raises a second; one refusal per run, the first.
const path = require('node:path');
const { runFeatures } = require('../../../index');

runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    try { reg.define(/^the counter is (\d+)$/g, () => {}); } catch { /* caught */ }
    reg.define(/^I add (\d+)$/y, () => {});
  },
});
