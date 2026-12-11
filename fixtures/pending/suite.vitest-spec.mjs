// The vitest twin of suite.fixture.js (unit 10). Run with
// fixtures/pending/vitest.config.mjs; never collected by the repository's own
// vitest config.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe } from 'vitest';
import { runFeatures } from '../../vitest.mjs';

const require = createRequire(import.meta.url);
const { define, userCode, clearPlanted } = require('./define.js');

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = process.env.MANIFEST ? { manifest: process.env.MANIFEST } : {};
// PENDING_DESCRIBE=1 (review F5 of unit 10): two calls, each inside a describe
// of its own, the first over quiet/ (it leaves nothing), the second the usual.
if (process.env.PENDING_DESCRIBE === '1') {
  const quiet = (/** @type {any} */ r) => { r.define(/^nothing is left$/, () => {}); };
  describe('first', () => { runFeatures(path.join(here, 'quiet'), { quiet }); });
  describe('second', () => { runFeatures(path.join(here, 'counter'), { counter: define }, manifest); });
} else runFeatures(path.join(here, 'counter'), { counter: define }, manifest);
userCode();
// HOST_CLEARS=1 (row 11): the host's own end hook, registered after the call.
if (process.env.HOST_CLEARS === '1') afterAll(clearPlanted);
