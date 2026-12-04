// One test file of a folder split over two (unit 10, PENDING_SHARDED=1 in
// fixtures/pending/vitest.config.mjs): the scenario of aa.feature. TIMER_FILE
// names the test file whose step leaves the timer.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runFeatures } from '../../../vitest.mjs';

const require = createRequire(import.meta.url);
const { define } = require('../define.js');
const here = path.dirname(fileURLToPath(import.meta.url));
/** @param {any} r */
const quiet = (r) => { r.define(/^the counter is (?:saved|shown)$/, () => {}); };
const mine = process.env.TIMER_FILE === 'aa';
runFeatures(here, { aa: mine ? define : quiet }, { only: ['aa'], ...(process.env.MANIFEST ? { manifest: process.env.MANIFEST } : {}) });
