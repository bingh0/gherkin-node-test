// @ts-check
'use strict';
// The first of two test files in one process (review F1 of unit 10): its
// scenario leaves nothing behind. Spawned before suite.fixture.js by
// fixtures/pending/spawn.js ("<runtime> (two files)"); never auto-discovered.
const path = require('node:path');
const { runFeatures } = require('../../index');

runFeatures(path.join(__dirname, 'quiet'), {
  quiet: (/** @type {import('../../index.js').StepRegistry} */ r) => { r.define(/^nothing is left$/, () => {}); },
});
