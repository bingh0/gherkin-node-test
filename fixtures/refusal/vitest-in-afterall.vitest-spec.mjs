// Fixture (spawned by test/refusal-frame.test.js; never collected by the
// repository's own vitest config). A refusal raised and caught inside afterAll.
import { test, afterAll } from 'vitest';
import { StepRegistry } from '../../vitest.mjs';
test('ok', () => {});
afterAll(() => { try { new StepRegistry().define(/^x$/g, () => {}); } catch { /* caught */ } });
