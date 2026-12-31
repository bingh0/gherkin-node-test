// One shard of a sharded folder (OUTSIDE_SHARDED=1 in vitest.config.mjs): the
// scenarios of aa.feature, with the counter's failing work of define.js.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runFeatures } from '../../../vitest.mjs';

const require = createRequire(import.meta.url);
const { define } = require('../define.js');
const here = path.dirname(fileURLToPath(import.meta.url));
runFeatures(here, { aa: define }, { only: ['aa'], manifest: process.env.MANIFEST });
