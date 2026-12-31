// Fixture (spawned by test/refusal-frame.test.js; never collected by the
// repository's own vitest config). A hand-built registry whose refusal the spec catches, without the
// vitest entry.
import { test } from 'vitest';
import gnt from '../../index.js';
test('a test of its own', () => {});
try { new gnt.StepRegistry().define(/^the counter is (\d+)$/g, () => {}); } catch { /* caught */ }
