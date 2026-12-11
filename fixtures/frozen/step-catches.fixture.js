// @ts-check
'use strict';
// Fixture for the D14 proof on Node, Bun and Deno (spawned by
// test/frozen-definitions.test.js; never auto-discovered). The code of the step
// "I add 3" defines a rival pattern for "the counter is" while the scenario runs,
// and CATCHES the refusal: the run must still end red, and the sentence "the
// counter is 3" must run the code of the first definition.
const path = require('node:path');
const isBun = !!process.versions.bun;
const { test } = require(isBun ? 'bun:test' : 'node:test');
const { runFeatures } = require('../../index');

test('a test of its own', () => {});

runFeatures(path.join(__dirname, 'counter'), {
  counter: (reg) => {
    reg.define(/^I add (\d+)$/, (w, n) => {
      try {
        reg.define(/^the counter is (\d+)$/, () => { console.log('gnt-fixture: the rival definition ran'); });
      } catch { console.log('gnt-fixture: the step caught the refusal'); }
      w.count = Number(n);
    });
    reg.define(/^the counter is (\d+)$/, (w, n) => { console.log(`gnt-fixture: the first definition ran with ${n}`); });
  },
});
