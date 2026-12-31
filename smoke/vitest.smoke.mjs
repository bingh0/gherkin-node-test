// Smoke test, vitest: the package's vitest entry loads and runs one tiny
// feature with no other runtime on the PATH (see smoke/README.md).
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runFeatures } from '../vitest.mjs';

const require = createRequire(import.meta.url);
runFeatures(path.join(path.dirname(fileURLToPath(import.meta.url)), 'features'), { tiny: require('./define.js') });
