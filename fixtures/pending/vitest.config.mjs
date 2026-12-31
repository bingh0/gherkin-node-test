// The vitest config of the fixtures of pending timers only (unit 10): never
// the repository's own. PENDING_REPORTER=1 adds the runner's reporter;
// fixtures/pending/early.js is a setup file (D158). PENDING_SHARDED=1 runs the two test files of fixtures/pending/sharded/
// instead; PENDING_ONE_WORKER=1 runs every test file in one worker, one after
// another, without isolation (a worker reused for several files).
import { defineConfig } from 'vitest/config';

const reporter = process.env.PENDING_REPORTER === '1';
const one = process.env.PENDING_ONE_WORKER === '1';
export default defineConfig({
  test: {
    include: process.env.PENDING_SHARDED === '1' ? ['fixtures/pending/sharded/*.vitest-spec.mjs'] : ['fixtures/pending/*.vitest-spec.mjs'],
    ...(process.env.PENDING_HOOK_TIMEOUT ? { hookTimeout: Number(process.env.PENDING_HOOK_TIMEOUT) } : {}),
    setupFiles: ['./fixtures/pending/early.js'],
    reporters: reporter ? ['default', './vitest-reporter.mjs'] : ['default'],
    ...(one ? { pool: 'forks', isolate: false, fileParallelism: false, maxWorkers: 1, minWorkers: 1 } : {}),
  },
});
