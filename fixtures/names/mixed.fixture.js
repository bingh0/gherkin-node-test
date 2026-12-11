// @ts-check
'use strict';
// Fixture for scope/0.13/features/name-filters.feature: spawned, never auto-discovered.
// "the counter glows" has no step code and no register lists it; "the counter
// gleams" has no step code and the register holds it. One filter matches both.
const path = require('node:path');
const { runFeatures } = require('../../index');

runFeatures(path.join(__dirname, 'mixed'), {
  glow: (reg) => { reg.define(/^a step$/, () => {}); },
}, { wip: [{ feature: 'glow', scenarios: ['the counter gleams'] }] });
