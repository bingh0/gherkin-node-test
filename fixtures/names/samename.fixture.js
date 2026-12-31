// @ts-check
'use strict';
// Fixture for scope/0.13/features/feature-names.feature: spawned, never auto-discovered.
const path = require('node:path');
const { runFeatures } = require('../../index');

runFeatures(path.join(__dirname, 'samename'), {
  counter: (reg) => { reg.define(/^a step$/, () => { console.log('gnt-fixture: a scenario step ran'); }); },
  tally: (reg) => { reg.define(/^a step$/, () => { console.log('gnt-fixture: a scenario step ran'); }); },
});
