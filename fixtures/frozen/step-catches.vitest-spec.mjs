// Fixture for the D14 proof on vitest, the twin of step-catches.fixture.js: run
// by test/frozen-definitions.test.js with fixtures/refusal/vitest.config.mjs's
// sibling, fixtures/frozen/vitest.config.mjs; never collected by the repository's
// own vitest config.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';
import { runFeatures } from '../../vitest.mjs';

// vitest keeps console output of a spec apart; stdout is what the test reads.
const say = (/** @type {string} */ m) => process.stdout.write(`gnt-fixture: ${m}\n`);

test('a test of its own', () => {});

runFeatures(path.join(path.dirname(fileURLToPath(import.meta.url)), 'counter'), {
  counter: (reg) => {
    reg.define(/^I add (\d+)$/, (w, n) => {
      try {
        reg.define(/^the counter is (\d+)$/, () => { say('the rival definition ran'); });
      } catch { say('the step caught the refusal'); }
      w.count = Number(n);
    });
    reg.define(/^the counter is (\d+)$/, (w, n) => { say(`the first definition ran with ${n}`); });
  },
});
