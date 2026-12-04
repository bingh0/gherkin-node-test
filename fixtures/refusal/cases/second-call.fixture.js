// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). M19: a second runFeatures call after a
// refused one, reachable only by catching the refusal the first call raises.
const path = require('node:path');
const { runFeatures } = require('../../../index');

try {
  runFeatures(path.join(__dirname, '..', 'counter'), {
    counter: (reg) => {
      reg.define(/^the counter is (\d+)$/g, () => {});
    },
  });
} catch { /* swallowed on purpose */ }
runFeatures(path.join(__dirname, '..', '..', '..', 'features', 'good'), {
  counter: (reg) => {
    reg.define(/^a counter at (\d+)$/, () => {});
    reg.define(/^I add (\d+)$/, () => {});
    reg.define(/^the counter is (\d+)$/, () => {});
  },
});
