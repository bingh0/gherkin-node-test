// Fixture for the vitest name-filter case (F4): the spec catches the refusal
// runFeatures raises out of the call (D148), so only the record and the
// adapter's afterAll can keep the run red under a filter. Run by
// test/refusal-frame.test.js; never collected by the repository's own config.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';
import { runFeatures } from '../../vitest.mjs';

test('a test of its own', () => {});
try {
  runFeatures(path.join(path.dirname(fileURLToPath(import.meta.url)), 'counter'), {
    counter: (reg) => {
      reg.define(/^the counter is (\d+)$/g, () => {});
    },
  });
} catch { /* swallowed on purpose */ }
