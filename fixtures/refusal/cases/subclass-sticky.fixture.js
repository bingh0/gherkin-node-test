// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). D8: a RegExp subclass with the sticky flag whose sticky getter says false.
const path = require('node:path');
const { runFeatures } = require('../../../index');

class Sneaky extends RegExp { get sticky() { return false; } }
const pattern = new Sneaky('^the counter is (\\d+)$', 'y');
runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    reg.define(pattern, () => {});
  },
});
