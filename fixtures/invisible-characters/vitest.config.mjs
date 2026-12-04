// The vitest config of the fixtures here only: the step code names the one
// spec file it runs.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['fixtures/invisible-characters/*.vitest-spec.mjs'],
  },
});
