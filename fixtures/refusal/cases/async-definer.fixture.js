// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). F13: an async definer whose refusal comes after an await.
const path = require('node:path');
const { runFeatures } = require('../../../index');

runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: /** @type {any} */ (async (/** @type {any} */ reg) => {
    await null;
    reg.define(/^the counter is (\d+)$/g, () => {});
  }),
});
