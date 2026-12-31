// The vitest config of the D9 fixtures only (see own.vitest-spec.mjs): the
// step code names the one spec file it runs.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['fixtures/refusal/*.vitest-spec.mjs'],
  },
});
