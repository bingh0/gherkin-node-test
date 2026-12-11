// @ts-check
'use strict';
// The steps of the smoke feature, shared by the four smoke files.
const assert = require('node:assert');

/** @param {import('../index.js').StepRegistry} reg */
module.exports = (reg) => {
  reg.define(/^a number (\d+)$/, (w, n) => { w.n = Number(n); });
  reg.define(/^it is doubled$/, (w) => { w.n *= 2; });
  reg.define(/^the number is (\d+)$/, (w, n) => { assert.strictEqual(w.n, Number(n)); });
};
