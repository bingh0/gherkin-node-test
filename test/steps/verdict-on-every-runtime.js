// @ts-check
'use strict';
// The steps of the scenario "Steps that return or await all their work get one
// verdict on every runtime" (D43), shared by the two feature files that hold it:
// features/honest-run.feature (sanctioned change 1) and the staged copy in
// scope/0.13/features/failures-outside-a-step.feature. Each runtime is a real
// subprocess over fixtures/verdict/ (D153).
//
// The last line reads README.md: the section "What still differs between
// runtimes" must name every known difference by its short name (D43, D66).
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { run, SCENARIOS } = require('../../fixtures/verdict/spawn');

/** The verdict the suite of fixtures/verdict must give for each scenario, by the steps' own meaning. */
const EXPECTED = {
  'plain pass': 'pass',
  'pass after awaiting a timer': 'pass',
  'fails at its step': 'fail',
  'fails by a returned rejection': 'fail',
};

/**
 * The short name of each known difference between runtimes: the gap table of
 * unit 15 (scope/0.13/handover/unit-15.md, column "README line (id)"; its first
 * row's id is a phrase, named `reporter-output` here). Each is pinned by a test
 * named in the header of test/gaps-<runtime>.test.js. A gap closed by a runtime
 * leaves this list together with its README line.
 */
const DIFFERENCES = [
  'reporter-output', 'esm-timers', 'isolation-none-path', 'vitest-needs-reporter', 'late-ctx-skip',
  'one-file-by-path', 'node-shard', 'run-isolation-none', 'deno-filter', 'filter-unreadable',
  'bun-no-check-skip', 'no-manifest-no-judgement', 'describe-skip', 'user-exit', 'lower-level-entry',
  'late-listener', 'deno-in-flight', 'deno-node-worker', 'deno-browser-worker', 'bun-own-red',
  'unreported-worker', 'end-hook-order', 'timer-copy', 'timer-in-timer', 'fetch-timer', 'describe-judged',
  'check-sigkill', 'bun-between-tests', 'bun-message', 'bound-runner-skip', 'bun-filter-unmet', 'vitest-late-failure',
  'vitest-sharding', 'vitest-all-unmet', 'bun-foreign-run', 'deno-fail-fast', 'vitest-retry-skip',
  'vitest-two-calls', 'vitest-only', 'vitest-no-manifest-skip', 'vitest-per-project', 'bun-browser-worker',
  'bun-exit-hides-skip', 'deno-no-manifest-skip', 'time-limits-kept', 'vitest-no-reporter-end',
  'vitest-worker-gone', 'vitest-exitcode-latch', 'vitest-two-runs', 'bun-plain-program',
  // Unit 30: D170's difference and the two of unit 29's hand-overs, each pinned in test/one-manifest-rule.test.js.
  'caught-refusal-green', 'shard-older-window', 'uncalled-registry-refusal',
  // Unit 30b: Bun through the check withholds for another test file's failing plain test; pinned in test/gaps-bun.test.js.
  'bun-other-file-red',
  // Unit 33 (D175): a success exit before the end is not judged on Deno and plain Bun (test/gaps-deno.test.js,
  // test/gaps-bun.test.js); on Bun a later test file not yet loaded is not known (test/gaps-bun.test.js); an exit
  // through a saved reference is not seen (test/exit-before-end.test.js for Node, test/gaps-bun.test.js); a runner of the
  // host's own, or a stub, is judged like the runtime's (test/exit-before-end.test.js; first review, F3).
  'exit-before-end', 'bun-later-file', 'saved-exit', 'bound-runner-exit',
  // Unit 38: what units 35 to 37 declared. Pinned: failing-todo, earlier-exit-listener, end-hook-after-skip and
  // caught-parse-error (test/gaps-node.test.js), definer-exit-parked, bun-refusal-twice and folder-fault-filter (test/exit-before-end.test.js).
  'failing-todo', 'earlier-exit-listener', 'end-hook-after-skip', 'caught-parse-error', 'definer-exit-parked', 'bun-refusal-twice', 'folder-fault-filter',
  // Unit 38: seen by a run of its hand-over, with no test yet (the README marks them so).
  'later-exit-listener', 'deno-load-error', 'vitest-own-handler', 'exit-code-in-step',
  'hook-fails-row', 'scheduler-wait', 'exit-before-call',
  // Unit 38, fix round. Pinned: exit-listener-lost and dropped-promise (test/gaps-node.test.js), vitest-file-functions
  // (test/gaps-vitest.test.js), fake-timer (test/gaps-bun.test.js), bound-pending-timer (test/regressions-0.13.test.js). With no test yet: swallowed-failure, process-copy.
  'exit-listener-lost', 'dropped-promise', 'swallowed-failure', 'process-copy', 'vitest-file-functions', 'bound-pending-timer', 'fake-timer',
  // Unit 39: where Bun still runs a test file's exit listeners. Both pinned in test/gaps-bun.test.js.
  'bun-refusal-exit-listener', 'bun-timer-exit-listener',
];

/** The README's section of differences, from its heading to the next heading. */
function differencesSection() {
  // A checkout on Windows may write the file with CRLF line ends: read as LF.
  const text = fs.readFileSync(path.join(__dirname, '..', '..', 'README.md'), 'utf8').replace(/\r\n/g, '\n');
  const start = text.indexOf('\n### What still differs between runtimes\n');
  assert.ok(start >= 0, 'README.md has the section "What still differs between runtimes"');
  const rest = text.slice(start + 1);
  const next = rest.slice(4).search(/\n#{1,3} /);
  return next < 0 ? rest : rest.slice(0, next + 4);
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  reg.define(/^one suite of feature files and step code whose steps return or await everything they start$/, (w) => {
    w.verdictSuite = SCENARIOS;
  });

  reg.define(/^the suite runs under Node, Bun, Deno and vitest$/, (w) => {
    assert.ok(w.verdictSuite, 'the Given named the suite');
    w.byRuntime = {};
    for (const rt of /** @type {const} */ (['Node', 'Bun', 'Deno', 'vitest'])) w.byRuntime[rt] = run(rt);
  });

  reg.define(/^every runtime reports the same verdict for every scenario$/, (w) => {
    const names = Object.keys(w.byRuntime);
    assert.deepStrictEqual(names, ['Node', 'Bun', 'Deno', 'vitest'], 'all four runtimes ran');
    for (const rt of names) {
      const r = w.byRuntime[rt];
      // The expectation is fixed by the steps, so a runtime that reports a
      // scenario "unseen" or differently fails here with the whole output.
      assert.deepStrictEqual(r.verdicts, EXPECTED, `${rt} reported other verdicts (exit ${r.status}):\n${r.out}`);
      assert.notStrictEqual(r.status, 0, `${rt}: two scenarios fail, so the run is red`);
    }
  });

  reg.define(/^a reader of the JavaScript runner's README finds each known difference between runtimes listed by name$/, () => {
    // Lines are joined: the README wraps its sentences.
    const section = differencesSection().replace(/\s+/g, ' ');
    assert.ok(section.includes('the verdict covers what a step returned or awaited, and the process\'s exit; it does not cover work the step detached'),
      'the section carries the shared sentence on the edge of the verdict (D24)');
    const missing = DIFFERENCES.filter((name) => !section.includes(`\`${name}\``));
    assert.deepStrictEqual(missing, [], `README.md, "What still differs between runtimes", names no line for: ${missing.join(', ')}`);
  });
};

module.exports.EXPECTED = EXPECTED;
module.exports.DIFFERENCES = DIFFERENCES;
