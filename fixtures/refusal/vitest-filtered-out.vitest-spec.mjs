// Fixture (spawned by test/refusal-frame.test.js; never collected by the
// repository's own vitest config). Run with -t "other test" beside vitest-other.vitest-spec.mjs: the
// filter matches no test of this spec, which catches its refusal.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';
import { runFeatures } from '../../vitest.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
test('refused file own test', () => {});
try {
  runFeatures(path.join(here, 'counter'), { counter: (reg) => { reg.define(/^the counter is (\d+)$/g, () => {}); } });
} catch { /* caught */ }
