// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). F3: the test file catches the refusal
// runFeatures raises, then ends the process with a success code.
const path = require('node:path');
const { runFeatures } = require('../../../index');

try {
  runFeatures(path.join(__dirname, '..', 'counter'), {
    counter: (reg) => {
      reg.define(/^the counter is (\d+)$/g, () => {});
    },
  });
} catch { /* swallowed on purpose */ }
process.exit(0);
