// @ts-check
'use strict';
// Fixture for scope/0.13/features/name-filters.feature: spawned, never auto-discovered.
// The scenario "the counter glows" has no step code; here it is listed in the debt register.
const path = require('node:path');
const { runFeatures } = require('../../index');

runFeatures(path.join(__dirname, 'held'), {
  glow: (reg) => { reg.define(/^a step$/, () => {}); },
}, { wip: ['glow'] });
