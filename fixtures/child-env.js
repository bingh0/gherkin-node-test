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
// gets. So such a test starts its runtime with these variables empty. For Bun
// its verdict is then the same on a developer's machine, under an agent and on
// CI: these are the only agent variables Bun reads (measured, unit 28 review).
// For vitest it is NOT the whole set (unit 28b, the review's F8): vitest picks
// its `minimal` reporter where its std-env finds an agent, and std-env reads
// more variables than these (AI_AGENT, CODEX_SANDBOX, GEMINI_CLI and others),
// which this helper leaves as they are. A test whose vitest config names no
// reporter can see that print under such an agent; the one such fixture today
// (fixtures/invisible-characters) prints the same lines either way (measured,
// unit 28 review), and fixtures/pending names its reporter.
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

/**
 * The arguments that start a child `node --test`, the reporter named.
 * Unit 28b (the second CI run, Node 22.17): Node 22 picks its reporter by
 * the terminal. On one it uses `spec`; off one (a piped child, a CI log) it
 * uses `tap`, which prints every line a test file's process writes as a TAP
 * comment, `# ` before it: `# gherkin-node-test: error[...]`. Node 23 and
 * later use `spec` in both cases. A test reads the runner's lines from the
 * child's output, so it names the reporter Node 23 and later choose, and the
 * child prints the same lines on every Node version the project supports.
 * The line the runner writes is the same in both: only Node's reporter adds
 * the `# `, as it does to every other line of a child (measured, Node 22.17.1
 * and 24.22.3).
 */
const NODE_TEST = Object.freeze(['--test', '--test-reporter=spec']);

/** @type {[number, number] | undefined} */
let childNodeVersion;

/**
 * The major and minor version of the `node` a test starts: read from that
 * `node`, not from the runtime that runs the test (under Bun or Deno that is
 * not Node's own version).
 * @returns {[number, number]}
 */
function childNode() {
  if (childNodeVersion === undefined) {
    const { spawnSync } = require('node:child_process');
    const r = spawnSync('node', ['--version'], { encoding: 'utf8' });
    const m = /^v(\d+)\.(\d+)\./.exec(String(r.stdout));
    if (!m) throw new Error(`cannot read the version of node on this host: ${r.error?.message ?? r.stdout + r.stderr}`);
    childNodeVersion = [Number(m[1]), Number(m[2])];
  }
  return childNodeVersion;
}

/**
 * The flag that runs a child `node --test` with every test file in one
 * process. Unit 28b (the second CI run): Node 22.17 knows it only as
 * `--experimental-test-isolation=none` ("node: bad option:
 * --test-isolation=none"); Node 23 and later name it `--test-isolation=none`.
 * @returns {string}
 */
function isolationNoneFlag() {
  return childNode()[0] >= 23 ? '--test-isolation=none' : '--experimental-test-isolation=none';
}

/**
 * The flags a child `node` needs to run a TypeScript file. Unit 28b (the
 * second CI run): Node 22.17 strips types only under
 * `--experimental-strip-types` ("Unknown file extension .ts"); Node 22.18 and
 * later do it without a flag.
 * @returns {string[]}
 */
function stripTypesFlags() {
  const [major, minor] = childNode();
  return major > 22 || (major === 22 && minor >= 18) ? [] : ['--experimental-strip-types'];
}

/** @type {[number, number] | undefined} */
let childBunVersion;

/**
 * Is the `bun` a test starts version `major.minor` or later? Read from that `bun`. Unit 40: Bun 1.5.0 changed what its
 * report holds and what its timers do, so some tests expect one thing before it and another from it on; both are pinned.
 * @param {number} major @param {number} minor
 * @returns {boolean}
 */
function childBunIs(major, minor) {
  if (childBunVersion === undefined) {
    const { spawnSync } = require('node:child_process');
    const r = spawnSync('bun', ['--version'], { encoding: 'utf8' });
    const m = /^(\d+)\.(\d+)\./.exec(String(r.stdout));
    if (!m) throw new Error(`cannot read the version of bun on this host: ${r.error?.message ?? r.stdout + r.stderr}`);
    childBunVersion = [Number(m[1]), Number(m[2])];
  }
  return childBunVersion[0] > major || (childBunVersion[0] === major && childBunVersion[1] >= minor);
}

module.exports = { childBunIs, plainReporterEnv, REPORTER_HOST_VARS, NODE_TEST, isolationNoneFlag, stripTypesFlags, childNode };
