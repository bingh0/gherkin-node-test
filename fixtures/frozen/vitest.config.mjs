// The vitest config of the frozen-definitions fixtures only.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['fixtures/frozen/*.vitest-spec.mjs'],
  },
});
