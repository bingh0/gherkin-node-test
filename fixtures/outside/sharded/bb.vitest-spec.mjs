// The other shard of the sharded folder.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runFeatures } from '../../../vitest.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
runFeatures(here, { bb: (r) => r.define(/^beta passes$/, () => {}) }, { only: ['bb'], manifest: process.env.MANIFEST });
