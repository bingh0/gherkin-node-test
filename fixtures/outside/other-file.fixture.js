// @ts-check
'use strict';
// A second test file for a process shared by test files (node --test
// --test-isolation=none; fixtures/outside/spawn.js, SUITE2), run after the
// first: its own runFeatures call over counter/, with no manifest, and then a
// test of its own that defines a step after its registry closed and catches
// the refusal (it stays on record, D148). A refusal of another test file:
// D152 says it makes the run red through this file and does not withhold the
// first file's manifest. Never auto-discovered.
const path = require('node:path');
const test = require('node:test');
const { runFeatures } = require('../../index');
const { define } = require('./define');

/** @type {any} */
let registry = null;
runFeatures(path.join(__dirname, 'counter'), { counter: (reg) => { registry = reg; define(reg); } });
test('the other test file defines a step too late and catches the refusal', () => {
  try { registry.define(/^a late definition of the other file$/, () => {}); } catch { /* caught on purpose */ }
});
