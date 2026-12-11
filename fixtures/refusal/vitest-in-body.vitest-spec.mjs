// Fixture (spawned by test/refusal-frame.test.js; never collected by the
// repository's own vitest config). A refusal raised and caught inside a test body.
import { test } from 'vitest';
import { StepRegistry } from '../../vitest.mjs';
test('probe in body', () => { try { new StepRegistry().define(/^x$/g, () => {}); } catch { /* caught */ } });
