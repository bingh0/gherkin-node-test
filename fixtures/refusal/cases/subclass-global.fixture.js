// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). D8: a RegExp subclass with the global flag whose global getter says false.
const path = require('node:path');
const { runFeatures } = require('../../../index');

class Sneaky extends RegExp { get global() { return false; } }
const pattern = new Sneaky('^the counter is (\\d+)$', 'g');
runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    reg.define(pattern, () => {});
  },
});
