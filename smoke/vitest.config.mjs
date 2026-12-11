// The vitest config of the smoke test only: never the repository's own.
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['smoke/vitest.smoke.mjs'] } });
