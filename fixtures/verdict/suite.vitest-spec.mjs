// The vitest twin of suite.fixture.js. Run with fixtures/verdict/vitest.config.mjs.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runFeatures } from '../../vitest.mjs';

const require = createRequire(import.meta.url);
runFeatures(path.join(path.dirname(fileURLToPath(import.meta.url)), 'suite'), { verdict: require('./define.js') });
