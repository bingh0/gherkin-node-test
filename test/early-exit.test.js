// @ts-check
'use strict';
// test/early-exit.test.js -- runs that end early (D17, D18, D19, D57; unit 8).
//
// Each row spawns a real process of the runtime it names over the fixture of
// fixtures/early-exit/ (its environment says what the suite does: which
// scenario's step ends the process, with what code, which one fails, what the
// user's end hook does), whatever runtime runs this file. A host without a
// runtime fails the row loudly. The scenarios of
// scope/0.13/features/runs-that-end-early.feature read the same behaviour
// through test/steps/runs-that-end-early.steps.js; this file pins the ways a
// process can end on each runtime and the two limits of D19.
const test = require('node:test');
const assert = require('node:assert');
const { refusalFrame } = require('../index');
// Where the behaviour itself differs by operating system, the row is held with the system named (D93, unit 15).
const NO_SIGNALS = 'Windows has no POSIX signals: a signal ends the process outright and no handler runs (not judged here: no Windows host)';

const fs = require('node:fs');
const path = require('node:path');
const { run, ROOT, MANIFEST_DIR } = require('../fixtures/early-exit/spawn');
const { checkFixture } = require('../fixtures/bun-check/client');
const { childNode } = require('../fixtures/child-env');
const FIXTURE_DIR = 'fixtures/early-exit';

const SAVED = 'Counter :: the counter is saved';
const SHOWN = 'Counter :: the counter is shown';
const TAIL = 'The run is red. Remove the exit call.';
/** D187: the ending of the first clause only. */
const TAIL_RUNNING = 'The run is red. Remove the exit call, or let the step fail.';

/** @param {string} title */
const whileLine = (title) => `gherkin-node-test: error[early-exit]: the process ended early, with code 0, while the scenario "${title}" was running. ${TAIL_RUNNING}`;
/** @param {string} title */
const afterLine = (title) => `gherkin-node-test: error[early-exit]: the process ended early, with code 0, after the scenario "${title}" had failed. ${TAIL}`;

/** The lines of the runner about an early exit. @param {{ out: string }} r */
const early = (r) => r.out.split('\n').filter((l) => l.includes('error[early-exit]')).map((l) => l.trim());

const NATIVE = ['Node', 'Bun', 'Deno'];

test('the early-exit message is built, in the words of part A2 row 17', () => {
  const { REFUSAL_NAMES, refusalText } = refusalFrame;
  assert.strictEqual(REFUSAL_NAMES['early-exit'].message === undefined, false, 'the name is built');
  assert.strictEqual(refusalText('early-exit', null, { scenario: SAVED, when: 'running' }).replace(/^/, 'gherkin-node-test: '), whileLine(SAVED));
  assert.strictEqual(refusalText('early-exit', null, { scenario: SAVED, when: 'failed' }).replace(/^/, 'gherkin-node-test: '), afterLine(SAVED));
});

for (const rt of [...NATIVE, 'vitest']) {
  test(`D17 on ${rt}: every scenario passes and the process ends by itself: success, no line about an exit`, () => {
    const r = run(rt);
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), []);
  });

  test(`D17 on ${rt}: a scenario fails and the process ends by itself: failure, no line about an exit`, () => {
    const r = run(rt, { FAIL_IN: 'saved' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), []);
  });
}

for (const rt of NATIVE) {
  test(`D18 on ${rt}: a success exit inside a step is red, with one line naming that scenario`, () => {
    const r = run(rt, { EXIT_IN: 'saved' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [whileLine(SAVED)]);
  });

  test(`D18 on ${rt}: a success exit in a later scenario, after one failed, is red, naming the scenario that was running`, () => {
    const r = run(rt, { FAIL_IN: 'saved', EXIT_IN: 'shown' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [whileLine(SHOWN)]);
  });

  test(`D18 on ${rt}: a failure code keeps its value (the code 3)`, () => {
    const r = run(rt === 'Node' ? 'Node (direct)' : rt, { EXIT_IN: 'saved', EXIT_CODE: '3' });
    assert.strictEqual(r.status, 3, r.out);
    assert.deepStrictEqual(early(r), []);
  });

  test(`D57 on ${rt}: the user's end hook ends a clean run with 0: green, no line`, () => {
    const r = run(rt, { END_HOOK: '0' });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), []);
  });

  test(`D18 on ${rt}: the user's end hook ends a run with a failed scenario with 0: red, one line`, () => {
    const r = run(rt, { END_HOOK: '0', FAIL_IN: 'saved' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [afterLine(SAVED)]);
  });

  // Every way a process ends (unit 8, item 6): what the runner sees.
  for (const how of ['timer', 'promise']) {
    test(`D18 on ${rt}: an exit from a ${how} callback while the scenario runs is red, naming that scenario`, () => {
      const r = run(rt, { EXIT_IN: 'saved', EXIT_HOW: how });
      assert.notStrictEqual(r.status, 0, r.out);
      assert.deepStrictEqual(early(r), [whileLine(SAVED)]);
    });
  }

  test(`D17 on ${rt}: process.exitCode set to 0 in a step and a natural end: green (nothing ended early)`, () => {
    const r = run(rt, { EXIT_IN: 'saved', EXIT_HOW: 'exitCode', EXIT_CODE: '0' });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), []);
  });

  test(`D19 limit on ${rt}: a listener registered later that resets the code to 0 wins (stated, not fixed)`, () => {
    const r = run(rt === 'Node' ? 'Node (direct)' : rt, { EXIT_IN: 'saved', LATE_RESET: '1' });
    assert.strictEqual(r.status, 0, r.out);
  });
}

test('D18 on Deno: Deno.exit(0) inside a step is red, naming that scenario', () => {
  const r = run('Deno', { EXIT_IN: 'saved', EXIT_HOW: 'Deno.exit' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(early(r), [whileLine(SAVED)]);
});

test('D18 on Deno: Deno.exit(3) keeps its code', () => {
  const r = run('Deno', { EXIT_IN: 'saved', EXIT_HOW: 'Deno.exit', EXIT_CODE: '3' });
  assert.strictEqual(r.status, 3, r.out);
});

test('D19 limit: the scenario named is the one running when the process ended, not the one that started the work', () => {
  // The step of "saved" starts a timer that ends the process 250 ms later; the
  // scenario "shown" is the one running then.
  const r = run('Node', { EXIT_IN: 'saved', EXIT_HOW: 'late-timer' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(early(r), [whileLine(SHOWN)]);
});

test('D18 on Deno: Deno.exit(0) in the user\'s end hook after a scenario failed is red, one line', () => {
  const r = run('Deno', { END_HOOK: '0', EXIT_HOW_AT_END: 'Deno.exit', FAIL_IN: 'saved' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(early(r), [afterLine(SAVED)]);
});

test('D57 on Deno: Deno.exit(0) in the user\'s end hook after a clean run stays green, no line', () => {
  const r = run('Deno', { END_HOOK: '0', EXIT_HOW_AT_END: 'Deno.exit' });
  assert.strictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(early(r), []);
});

for (const rt of NATIVE) {
  test(`D18 on ${rt}: an exit in a world.defer cleanup of the running scenario is red, naming that scenario`, () => {
    const r = run(rt, { EXIT_IN: 'saved', EXIT_HOW: 'defer' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [whileLine(SAVED)]);
  });

  // A worker's process.exit ends the worker, not the process: the runner sees
  // no ending (a limit of this unit; failures of workers are unit 10's).
  // Unit 10: on Deno the worker is of the Node kind, which Deno cannot report
  // on (D124): the run is red from that rule, with no early-exit line still.
  test(`limit on ${rt}: process.exit(0) inside a worker thread ends only the worker: no early-exit line; ${rt === 'Deno' ? 'red from unreported-worker (unit 10)' : 'the run is green'}`, () => {
    const r = run(rt, { EXIT_IN: 'saved', EXIT_HOW: 'worker' });
    if (rt === 'Deno') {
      assert.notStrictEqual(r.status, 0, r.out);
      assert.match(r.out, /error\[unreported-worker\]/);
    } else assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), []);
  });

  // A signal is the supervisor's or the system's (units 9 and 10): the process
  // dies without an exit listener, and the system records it.
  test(`a signal on ${rt}: SIGTERM sent to the process during a scenario: no exit line, no success code`, { skip: process.platform === 'win32' ? NO_SIGNALS : false }, () => {
    const r = run(rt === 'Node' ? 'Node (direct)' : rt, { EXIT_IN: 'saved', EXIT_HOW: 'signal' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), []);
  });
}

for (const rt of NATIVE) {
  test(`D57 on ${rt}: a @todo scenario that fails as declared is not a failure: the end hook's 0 stays green, no line`, () => {
    const r = run(rt, { EARLY_DIR: 'debt', END_HOOK: '0' });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), []);
  });

  test(`D18 on ${rt}: a @todo scenario that now passes is a failure (the tag is stale): the end hook's 0 is red, one line`, () => {
    const r = run(rt, { EARLY_DIR: 'debt', DEBT_PASSES: '1', END_HOOK: '0' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [afterLine('Debt :: the debt is declared')]);
  });
}

// Unit 11 (D82, D134 over D57 on Bun): on Bun no manifest is in its real place
// before the check that follows the tests, and an end hook that ends the
// process with 0 stops Bun before it writes its report (measured), so the
// check cannot show that the run agrees: red, no early-exit line, nothing placed.
test('D57 and D134 on Bun: the end hook ends the run with 0 before Bun writes its report: the check refuses (bun-report-missing), no early-exit line, nothing placed', () => {
  const c = checkFixture(path.join(ROOT, 'fixtures', 'early-exit', 'suite.fixture.js'), { END_HOOK: '0' }, null);
  assert.notStrictEqual(c.status, 0, c.out);
  assert.deepStrictEqual(early(c), []);
  assert.match(c.out, /error\[bun-report-missing\]: this run wrote no report at \S*report\.xml, the path the check gave Bun\. /);
  assert.strictEqual(c.manifestText, null);
});
for (const rt of NATIVE.filter((x) => x !== 'Bun')) {
  test(`D57 on ${rt}: a manifest asked for is in its real place when the end hook ends the run with 0: green, no line`, () => {
    const dir = path.join(ROOT, MANIFEST_DIR, `d57-${rt}`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    try {
      const r = run(rt, { END_HOOK: '0', MANIFEST: path.relative(ROOT, path.join(dir, 'manifest.ndjson')) });
      assert.strictEqual(r.status, 0, r.out);
      assert.deepStrictEqual(early(r), []);
      assert.strictEqual(fs.readFileSync(path.join(dir, 'manifest.ndjson'), 'utf8').trim().split('\n').length, 4, 'the header and three rows');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
}

test('a failing suite run in-process through a stub test function is not the process\'s own run: the natural end stays green, no line', () => {
  const { spawnSync } = require('node:child_process');
  const r = spawnSync('node', [`${FIXTURE_DIR}/stub.fixture.js`], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, FAIL_IN: 'saved' } });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /stub run done: \d+ bodies/);
  assert.deepStrictEqual(early({ out: r.stdout + r.stderr }), []);
});

for (const rt of NATIVE) {
  test(`a signal on ${rt}: the user's own SIGTERM handler ends the process with 0 during a scenario: red, one line (it is an exit call)`, { skip: process.platform === 'win32' ? NO_SIGNALS : false }, () => {
    const r = run(rt, { EXIT_IN: 'saved', EXIT_HOW: 'signal-handler' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [whileLine(SAVED)]);
  });
}

// --- The fix round after the first review ---------------------------------

const SET = 'Counter :: the counter is set';

for (const rt of NATIVE) {
  // F1: the scenario whose test is the runner's ambiguity refusal has failed.
  test(`D18 on ${rt}: a scenario that failed as ambiguous, then the end hook's 0: red, one line naming it`, () => {
    const r = run(rt, { AMBIGUOUS: '1', END_HOOK: '0' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [afterLine(SAVED)]);
  });

  // F3: a refusal inside a @todo is a failure, not declared debt.
  test(`D18 on ${rt}: a refusal inside a @todo scenario, then the end hook's 0: red, one line naming that scenario`, () => {
    const r = run(rt, { EARLY_DIR: 'debt', DEBT_REFUSES: '1', END_HOOK: '0' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [afterLine('Debt :: the debt is declared')]);
  });

  // F3: the first failure is the one named.
  test(`D18 on ${rt}: two scenarios failed: the line names the FIRST that failed`, () => {
    const r = run(rt, { FAIL_IN: 'set,saved', END_HOOK: '0' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [afterLine(SET)]);
  });

  // F3: a refusal on record that nothing showed, and an exit with a failure code: the code is kept.
  test(`D18 on ${rt}: a caught refusal is on record and the process ends with 3: the code 3 is kept`, () => {
    const r = run(rt === 'Node' ? 'Node (direct)' : rt, { CATCH_LATE: '1', EXIT_IN: 'saved', EXIT_CODE: '3' });
    // Deno: unit 1's unload guard for a refusal on record ends with 1 (older than this unit; a
    // limit: red either way, the value of the code is 1 there).
    assert.strictEqual(r.status, rt === 'Deno' ? 1 : 3, r.out);
    assert.deepStrictEqual(early(r), []);
  });
}

// F3: the runtime's own test through bindRunner is watched (Node and Bun).
for (const rt of ['Node (direct)', 'Bun']) {
  test(`D18 on ${rt}: scenarios run through bindRunner of the runtime's own test are watched: a success exit is red`, () => {
    const r = run(rt, { BIND: '1', EXIT_IN: 'saved' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [whileLine(SAVED)]);
  });
}

// F3: Deno.exit() with no argument is a success exit.
test('D18 on Deno: Deno.exit() with no argument inside a step is red, naming that scenario', () => {
  const r = run('Deno', { EXIT_IN: 'saved', EXIT_HOW: 'Deno.exit-bare' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(early(r), [whileLine(SAVED)]);
});

// F4: a listener registered EARLIER than the judge (in a definer) that resets the code to 0
// does not hide a failed run (D19 declares only a LATER listener).
for (const rt of NATIVE) {
  test(`D18 on ${rt}: an exit listener registered before the judge that resets the code to 0, after a failed scenario: red`, () => {
    // Bun and Deno run no exit listener at a natural end, so their rows end the run with an
    // exit call (code 1) that the listener then resets (second read, 7.1: without it these two
    // rows never ran the listener and passed with the fix removed).
    const r = run(rt === 'Node' ? 'Node (direct)' : rt, { EARLY_RESET: '1', FAIL_IN: 'saved', ...(rt === 'Node' ? {} : { END_HOOK: '1' }) });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), [afterLine(SAVED)]);
  });
}

// ---- second read and triage (unit 8, step B) ----

// 3.1: a scenario name with a line break (an Examples cell with \n) stays one line.
test('the early-exit line is one line whatever the scenario name holds', () => {
  const { refusalText } = refusalFrame;
  for (const when of /** @type {const} */ (['running', 'failed'])) {
    const text = refusalText('early-exit', null, { scenario: 'NL :: label a\nb [1]', when });
    assert.ok(!text.includes('\n'), text);
    assert.ok(text.includes('"NL :: label a\\nb [1]"'), text);
  }
});

// 2.1: the last scenario passes, then the manifest cannot be placed (its folder is missing):
// the runtime fails that scenario's test, so a later exit with 0 is not green.
for (const rt of NATIVE) {
  test(`D18 on ${rt}: a scenario whose manifest cannot be placed has failed: the end hook's 0 is red, one line`, () => {
    const r = run(rt === 'Node' ? 'Node (direct)' : rt, { END_HOOK: '0', MANIFEST: `${MANIFEST_DIR}/no-such-folder-${process.pid}/m.ndjson` });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(early(r).length, 1, r.out);
    assert.match(early(r)[0], /after the scenario "Counter :: the counter is (set|saved|shown)" had failed\./);
  });
}

// 4.1: a refusal a step caught, and a user hook that ends the process first (Deno runs the
// unload hooks in registration order, the refusal guard's after the user's).
for (const how of ['process.exit', 'Deno.exit']) {
  test(`D148 on Deno: a caught refusal and an end hook that ends the process first (${how}): red, the refusal is printed`, () => {
    const r = run('Deno', { CATCH_LATE: '1', END_HOOK: '0', EXIT_HOW_AT_END: how });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.ok(r.out.includes('error[late-definition]'), r.out);
  });
}

// 4.2: Deno reads the code '0' as 0.
test('D18 on Deno: Deno.exit with the string "0" inside a step is red, naming that scenario', () => {
  const r = run('Deno', { EXIT_IN: 'saved', EXIT_HOW: 'Deno.exit-str' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(early(r), [whileLine(SAVED)]);
});

// 6.2: a scenario that timed out leaves its marker (its promise never settles); a later
// scenario's exit is named by the later one.
// Unit 28b (the second CI run): on Node 22 the case cannot be staged. A step whose promise has nothing pending
// leaves the event loop empty, and Node 22 cancels the rest of the file at once ("Promise resolution is still
// pending but the event loop has already resolved"), before the timeout and before the later scenario runs (measured,
// Node 22.17.1; Node 23 and later wait for the timeout). Judged there by that known outcome: red, and no line of the
// runner, as no process ended early.
for (const [rt, flags] of /** @type {const} */ ([['Node', ['--test-timeout=300']], ['Bun', ['--timeout', '300']]])) {
  test(`D18 on ${rt}: an earlier scenario timed out and a later one ends the process: the line names the later one`, () => {
    const r = run(rt, { HANG_IN: 'set', EXIT_IN: 'saved' }, [...flags]);
    assert.notStrictEqual(r.status, 0, r.out);
    if (rt === 'Node' && childNode()[0] < 23) {
      assert.ok(r.out.includes('Promise resolution is still pending but the event loop has already resolved'), r.out);
      assert.deepStrictEqual(early(r), []);
      return;
    }
    assert.deepStrictEqual(early(r), [whileLine(SAVED)]);
  });
}

// 7.3: vitest. The judge is not installed there; vitest's own handling of process.exit is the
// verdict (it fails the file or the test), in every case below, with no line of the runner.
for (const [what, env] of /** @type {const} */ ([
  ['a success exit inside a step', { EXIT_IN: 'saved' }],
  ['a failure exit (3) inside a step', { EXIT_IN: 'saved', EXIT_CODE: '3' }],
  ['an end hook that ends a clean run with 0', { END_HOOK: '0' }],
  ['an end hook that ends a failed run with 0', { FAIL_IN: 'saved', END_HOOK: '0' }],
])) {
  test(`vitest: ${what} is red by vitest's own message, with no line of the runner`, () => {
    const r = run('vitest', env);
    assert.notStrictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r).filter((l) => l.startsWith('gherkin-node-test:')), [], r.out);
    assert.match(r.out, /process\.exit unexpectedly called/);
  });
}
