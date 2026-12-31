// Fixture for test/unreadable-handler.test.js on vitest (D11, D148): run with
// fixtures/refusal/vitest.config.mjs, never collected by the repository's own vitest
// config. The spec registers a test of its own, then binds "I add" to a bound
// function, whose parameters cannot be read: the definition is refused.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';
import { runFeatures } from '../../vitest.mjs';

const plain = (w, n) => { w.count += Number(n); };

test('a test of its own', () => {});

runFeatures(path.join(path.dirname(fileURLToPath(import.meta.url)), 'counter'), {
  counter: (reg) => {
    reg.define(/^the counter is (\d+)$/, (w, n) => { w.count = Number(n); });
    console.log('gnt-fixture: reached the unreadable handler');
    reg.define(/^I add (\d+)$/, plain.bind(null));
    console.log('gnt-fixture: defined the unreadable handler');
  },
});
console.log('gnt-fixture: the test file loaded past the runFeatures call');
