// Fixture for the D9 scenarios on vitest, the twin of own.fixture.js: run by
// test/steps/how-a-refusal-arrives.steps.js with fixtures/refusal/vitest.config.mjs,
// never collected by the repository's own vitest config. The test file
// registers a test of its own, then its definer refuses a definition.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';
import { runFeatures } from '../../vitest.mjs';

test('a test of its own', () => {});

runFeatures(path.join(path.dirname(fileURLToPath(import.meta.url)), 'counter'), {
  counter: (reg) => {
    console.log('gnt-fixture: reached the global-flag definition');
    reg.define(/^the counter is (\d+)$/g, (w, n) => { w.count = Number(n); });
    reg.define(/^I add (\d+)$/, (w, n) => { w.count += Number(n); });
    console.log('gnt-fixture: defined the pattern after it');
  },
});
console.log('gnt-fixture: the test file loaded past the runFeatures call');
