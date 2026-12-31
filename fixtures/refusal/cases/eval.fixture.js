// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). F6: the refused define is code built by eval.
const path = require('node:path');
const { runFeatures } = require('../../../index');

runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    // eslint-disable-next-line no-eval
    eval('reg.define(/^the counter is (\\d+)$/g, () => {})');
  },
});
