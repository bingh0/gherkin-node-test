// The vitest config of the fixtures of failures outside a step only: never the
// repository's own. OUTSIDE_REPORTER=1 adds the runner's reporter; OUTSIDE_RETRY
// sets vitest's retry; OUTSIDE_EXIT0=1 lists first a reporter that ends the
// process with 0 before the runner's reporter judges (D134); OUTSIDE_IGNORE=1
// sets vitest's dangerouslyIgnoreUnhandledErrors; OUTSIDE_SHARDED=1 runs the two
// shards of fixtures/outside/sharded/ instead (a sharded folder, second read 2A).
import { defineConfig } from 'vitest/config';

const reporter = process.env.OUTSIDE_REPORTER === '1';
const exitZero = process.env.OUTSIDE_EXIT0 === '1' ? ['./fixtures/manifest-integrity/exit-zero.reporter.mjs'] : [];
export default defineConfig({
  test: {
    include: process.env.OUTSIDE_SHARDED === '1' ? ['fixtures/outside/sharded/*.vitest-spec.mjs'] : ['fixtures/outside/*.vitest-spec.mjs'],
    reporters: reporter ? ['default', ...exitZero, './vitest-reporter.mjs'] : ['default', ...exitZero],
    retry: Number(process.env.OUTSIDE_RETRY ?? 0),
    dangerouslyIgnoreUnhandledErrors: process.env.OUTSIDE_IGNORE === '1',
  },
});
