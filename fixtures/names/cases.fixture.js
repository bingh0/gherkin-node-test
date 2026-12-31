// @ts-check
'use strict';
// Fixture for scope/0.13/features/feature-names.feature: spawned, never auto-discovered.
// Two feature names that differ only in letter case are two names.
const path = require('node:path');
const { runFeatures } = require('../../index');

runFeatures(path.join(__dirname, 'cases'), {
  upper: (reg) => { reg.define(/^a step$/, () => { console.log('gnt-fixture: a scenario step ran'); }); },
  lower: (reg) => { reg.define(/^a step$/, () => { console.log('gnt-fixture: a scenario step ran'); }); },
});
