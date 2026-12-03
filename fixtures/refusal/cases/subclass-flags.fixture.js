// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). D8: a RegExp subclass with the global flag whose flags getter returns undefined.
const path = require('node:path');
const { runFeatures } = require('../../../index');

class BadFlags extends RegExp { get flags() { return /** @type {any} */ (undefined); } }
const pattern = new BadFlags('^the counter is (\\d+)$', 'g');
runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    reg.define(pattern, () => {});
  },
});
