// The vitest twin of suite.fixture.js. Run with fixtures/early-exit/vitest.config.mjs.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll } from 'vitest';
import { runFeatures } from '../../vitest.mjs';

const require = createRequire(import.meta.url);
const { define, userCode } = require('./define.js');

runFeatures(path.join(path.dirname(fileURLToPath(import.meta.url)), 'counter'), { counter: define });
userCode(afterAll);
