// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). D61: the first feature's definer
// catches its refusal; the second feature's definer would raise another.
const path = require('node:path');
const { runFeatures } = require('../../../index');

runFeatures(path.join(__dirname, '..', '..', '..', 'features', 'twofiles'), {
  aa: (reg) => {
    try { reg.define(/^the counter is (\d+)$/g, () => {}); } catch { /* caught */ }
  },
  zz: (reg) => {
    console.log('gnt-fixture: a later definer ran');
    reg.define(/^I add (\d+)$/y, () => {});
  },
});
