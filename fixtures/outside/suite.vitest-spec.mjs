// The vitest twin of suite.fixture.js. Run with fixtures/outside/vitest.config.mjs.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll } from 'vitest';
import { runFeatures } from '../../vitest.mjs';

const require = createRequire(import.meta.url);
const { define, defineLastSaved } = require('./define.js');

const last = process.env.OUTSIDE_DIR === 'last-saved';
const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = process.env.MANIFEST ? { manifest: process.env.MANIFEST } : {};
// PROBE=1 (unit 9b): an end hook registered before the call runs after the
// runner's (vitest runs end hooks last first) and says whether this run's
// manifest is in its place there: vitest's placing is D30's, unmoved.
if (process.env.PROBE === '1') {
  afterAll(() => {
    let text = '';
    try { text = readFileSync(process.env.MANIFEST, 'utf8'); } catch { /* absent */ }
    console.error(`PROBE: the manifest of this run is ${text.includes('"title":"the counter is set"') ? 'present' : 'absent'}`);
  });
}
runFeatures(path.join(here, last ? 'last-saved' : 'counter'), { counter: last ? defineLastSaved : define }, manifest);
