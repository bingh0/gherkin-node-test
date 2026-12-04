// The vitest config of fixtures/verdict only: never the repository's own.
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['fixtures/verdict/*.vitest-spec.mjs'] } });
