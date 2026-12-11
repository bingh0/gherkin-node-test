// @ts-check
'use strict';
// Fixture for the @todo proof (spawned by test/frozen-definitions.test.js; never
// auto-discovered). The code of the step "I add 3" of an @todo scenario defines
// a rival pattern late and does NOT catch the refusal. A runner refusal is not
// declared debt: the scenario must fail as a refusal, not be inverted into
// "fails as declared", and the manifest row must not say todo.
const path = require('node:path');
const { runFeatures } = require('../../index');

runFeatures(path.join(__dirname, 'todo'), {
  counter: (reg) => {
    reg.define(/^I add (\d+)$/, (w, n) => {
      w.count = Number(n);
      reg.define(/^the counter is (\d+)$/, () => {});
    });
    reg.define(/^the counter is (\d+)$/, () => {});
  },
}, { manifest: process.env.GNT_FIXTURE_MANIFEST });
