// @ts-check
'use strict';
// The steps of fixtures/verdict: every step returns or awaits all it starts
// (D43), so the verdict of each scenario is the same on every runtime.
const assert = require('node:assert');

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  reg.define(/^a number (\d+)$/, (w, n) => { w.n = Number(n); });
  reg.define(/^a number (\d+) after a short wait$/, async (w, n) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    w.n = Number(n);
  });
  reg.define(/^a number (\d+) that rejects$/, (w, n) => {
    w.n = Number(n);
    return Promise.reject(new Error('rejected on purpose'));
  });
  reg.define(/^the number is (\d+)$/, (w, n) => { assert.strictEqual(w.n, Number(n)); });
};
