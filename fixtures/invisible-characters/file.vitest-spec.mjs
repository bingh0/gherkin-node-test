// Fixture for test/invisible-characters-runtimes.test.js on vitest: the twin of
// file.fixture.js, run with fixtures/invisible-characters/vitest.config.mjs.
import path from 'node:path';
import { test } from 'vitest';
import { runFeatureFile, StepRegistry } from '../../vitest.mjs';

const DIR = /** @type {string} */ (process.env.GNT_FIXTURE_DIR);
test('a test of its own', () => {});

const define = (reg) => reg.define(/^the counter is (\d+)$/, () => { console.log('gnt-fixture: a step ran'); });
// GNT_FIXTURE_CATCH: the test file catches what the door raises and goes on (D148: the refusal is on record and the run is red all the same).
try { runFeatureFile(path.join(DIR, 'counter.feature'), (() => { const reg = new StepRegistry(); define(reg); return reg; })()); } catch (e) {
  if (!process.env.GNT_FIXTURE_CATCH) throw e;
  console.log('gnt-fixture: the test file caught the refusal');
}
console.log('gnt-fixture: the test file loaded past the call');
