// The vitest config of the early-exit fixtures only: never the repository's own.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['fixtures/early-exit/*.vitest-spec.mjs'],
  },
});
