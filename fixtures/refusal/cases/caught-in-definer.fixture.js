// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). F2: the definer catches the refusal and defines a fallback: the run must still be red.
const path = require('node:path');
const { runFeatures } = require('../../../index');

runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    try {
      reg.define(/^the counter is (\d+)$/g, () => {});
    } catch {
      reg.define(/^the counter is (\d+)$/, () => {});
    }
    reg.define(/^I add (\d+)$/, () => {});
  },
});
