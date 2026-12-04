// @ts-check
'use strict';
// fixtures/child-env.js -- the environment of a runtime a test starts, where
// the test reads what that runtime prints.
//
// A runtime's reporter prints differently by the host it finds in its
// environment (measured on Bun 1.4.4 and 1.4.5 and on vitest 5.1.0, unit 28):
//  - GITHUB_ACTIONS=true: Bun wraps a test file's lines in `::group::` and
//    `::endgroup::` and prints every failure a second time as one `::error`
//    line (its stack included, with the absolute path of the file that
//    threw); vitest adds its github-actions reporter, which prints one
//    `::error` line for each failure too.
//  - AGENT=1, or CLAUDECODE=1 where AGENT is not set (a coding agent's own
//    variable): Bun prints no `(pass)` line and none of the lines above.
//    AGENT, where it is set, decides alone: AGENT= (empty) beside
//    CLAUDECODE=1 gives the plain print.
//  - REPL_ID, any value that is not empty: as the two before (measured).
// A test that counts the lines of a failure, or reads where a line names a
// path, reads the runtime's plain print: the one a person's own terminal
// gets. So such a test starts its runtime with these variables empty, and its
// verdict is the same on a developer's machine, under an agent and on CI.
// The runner itself reads nothing a runtime prints (the Bun check reads
// Bun's JUnit report file), so no behaviour of the runner is left out.

/** The variables by which a runtime's reporter chooses what it prints. */
const REPORTER_HOST_VARS = Object.freeze(['GITHUB_ACTIONS', 'CLAUDECODE', 'AGENT', 'REPL_ID']);

/**
 * A copy of `env` in which each of the variables above is empty. Empty, not
 * removed: Deno's node:child_process adds the environment it is given to its
 * own instead of replacing it (measured, Deno 2.9.6), so a variable that is
 * only left out still reaches the child there. Bun reads each of them empty
 * as not set (measured, 1.4.4), and vitest asks for GITHUB_ACTIONS to be
 * "true".
 * @param {NodeJS.ProcessEnv} env
 * @returns {NodeJS.ProcessEnv}
 */
function plainReporterEnv(env) {
  const out = { ...env };
  for (const name of REPORTER_HOST_VARS) out[name] = '';
  return out;
}

module.exports = { plainReporterEnv, REPORTER_HOST_VARS };
