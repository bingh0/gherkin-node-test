// Fixture (spawned by test/refusal-frame.test.js; never collected by the
// repository's own vitest config). bindRunner(vitest.test) without the vitest entry; the spec catches
// the refusal runFeatures raises. Run with -t "a test of its own".
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';
import gnt from '../../index.js';
const here = path.dirname(fileURLToPath(import.meta.url));
test('a test of its own', () => {});
try {
  gnt.bindRunner(test).runFeatures(path.join(here, 'counter'), { counter: (reg) => { reg.define(/^the counter is (\d+)$/g, () => {}); } });
} catch { /* caught */ }
