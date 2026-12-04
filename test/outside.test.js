// @ts-check
'use strict';
// test/outside.test.js -- failures that did not come through a step (D28, D29,
// D30, D84, D135; unit 9).
//
// Each row spawns a real process of the runtime it names over the fixture of
// fixtures/outside/ (its environment says how the work a step does not await
// fails, in which scenario and when), whatever runtime runs this file. A host
// without a runtime fails the row loudly. The scenarios of
// scope/0.13/features/failures-outside-a-step.feature read the same behaviour
// through test/steps/failures-outside-a-step.steps.js; this file pins every way
// a failure can arrive outside a step on each runtime, and the gaps that are
// declared (D66: a gap's test passes while the gap exists).
const test = require('node:test');
const assert = require('node:assert');
const { refusalFrame } = require('../index');
const { run, EARLIER, manifestFor, readManifest, cleanManifests } = require('../fixtures/outside/spawn');
const path = require('node:path');
const { checkFixture } = require('../fixtures/bun-check/client');
const ROOT = path.join(__dirname, '..');

const SAVED = 'Counter :: the counter is saved';
const SHOWN = 'Counter :: the counter is shown';
const AWAIT = 'Await or handle the work that failed; it may have been started by an earlier scenario.';
const DENO = ' If it comes from a worker your code listens to, mark the failure as handled: call event.preventDefault() in that listener.';

/** The runner's lines about a failure outside a step. @param {{ out: string }} r */
const outside = (r) => r.out.split('\n').filter((l) => l.includes('error[failure-outside-step]')).map((l) => l.trim());

test.after(cleanManifests);

test('the failure-outside-step message is built, in the words of part A2 row 16', () => {
  const { refusalText } = refusalFrame;
  assert.strictEqual(
    refusalText('failure-outside-step', null, { scenario: SAVED, error: 'Error: x', manifest: 'm.ndjson', deno: false }),
    `error[failure-outside-step]: a failure that did not come through a step was seen while "${SAVED}" ran: Error: x. `
    + `The run is red, and the manifest m.ndjson was withheld: no row is guessed. ${AWAIT}`);
  assert.strictEqual(
    refusalText('failure-outside-step', null, { scenario: null, error: 'Error: x', manifest: null, deno: true }),
    'error[failure-outside-step]: a failure that did not come through a step was seen while no scenario was running: '
    + `Error: x. The run is red. ${AWAIT}${DENO}`);
});

// D28: the runtimes that let the runner see the failure.
for (const rt of ['Node', 'Deno', 'vitest+reporter']) {
  test(`D28 on ${rt}: a timer of "saved" fails while "saved" runs: red, one line, the earlier manifest unchanged`, () => {
    const m = manifestFor(`d28-while-${rt}`, true);
    const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'saved', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = outside(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.ok(lines[0].startsWith('gherkin-node-test: error[failure-outside-step]: a failure that did not come through a step was seen '
      + `while "${SAVED}" ran: Error: the timer of the step fails. The run is red, and the manifest ${m} was withheld`), lines[0]);
    assert.strictEqual(readManifest(m), EARLIER);
  });

  test(`D28 on ${rt}: a promise of the last scenario rejects after it ended: red, one line, the earlier manifest unchanged`, () => {
    const m = manifestFor(`d28-after-${rt}`, true);
    const r = run(rt, { FAIL_HOW: 'reject', FAIL_IN: 'shown', FAIL_WHEN: 'after', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = outside(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.match(lines[0], /Error: the promise of the step fails\. The run is red, and the manifest .* was withheld: no row is guessed\./);
    assert.strictEqual(readManifest(m), EARLIER);
  });

  test(`D28 on ${rt}: a timer(0) of the last scenario fails after it ended: red, one line, the earlier manifest unchanged`, () => {
    const m = manifestFor(`d28-after-timer-${rt}`, true);
    const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'shown', FAIL_WHEN: 'after', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(outside(r).length, 1, r.out);
    assert.strictEqual(readManifest(m), EARLIER);
  });

  test(`D28 on ${rt}: nothing fails outside a step: green, no line, the manifest of this run is placed`, () => {
    const m = manifestFor(`d28-clean-${rt}`, true);
    const r = run(rt, { MANIFEST: m });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(outside(r), []);
    assert.match(readManifest(m) ?? '', /"title":"the counter is shown","status":"passed"/);
  });
}

// Fix round after the first review (F1, F3).
test('D134 on vitest+reporter: a reporter ends the process with 0 before ours judges a whole-directory call: red, one unplaced-manifest line, the earlier manifest unchanged', () => {
  const m = manifestFor('d134-whole-exit0', true);
  const r = run('vitest+reporter', { OUTSIDE_EXIT0: '1', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  const lines = r.out.split('\n').filter((l) => l.includes('error[unplaced-manifest]'));
  assert.strictEqual(lines.length, 1, r.out);
  assert.ok(lines[0].includes(`the run ended before its manifest ${m} was placed`), lines[0]);
  assert.strictEqual(readManifest(m), EARLIER);
});

test('D28 on vitest+reporter with dangerouslyIgnoreUnhandledErrors: a failure outside a step is still red, one line, the earlier manifest unchanged', () => {
  const m = manifestFor('d28-ignore', true);
  const r = run('vitest+reporter', { OUTSIDE_IGNORE: '1', FAIL_HOW: 'reject', FAIL_IN: 'saved', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(outside(r).length, 1, r.out);
  assert.strictEqual(readManifest(m), EARLIER);
});

// Item 6: every way a failure can arrive outside a step, on the two native
// runtimes that let the runner see it.
for (const rt of ['Node', 'Deno']) {
  for (const how of ['reject', 'immediate', 'microtask', 'emitter', 'stream']) {
    test(`D28 on ${rt}: ${how} work of "saved" fails while it runs: red, one line naming "saved", no manifest`, () => {
      const m = manifestFor(`kind-${how}-${rt}`, false);
      const r = run(rt, { FAIL_HOW: how, FAIL_IN: 'saved', MANIFEST: m });
      assert.notStrictEqual(r.status, 0, r.out);
      const lines = outside(r);
      assert.strictEqual(lines.length, 1, r.out);
      assert.ok(lines[0].includes(`while "${SAVED}" ran: `), lines[0]);
      assert.strictEqual(readManifest(m), null);
    });
  }

  // Second read, 5B: a timer the definer starts fires after the file has loaded
  // and before any scenario runs (a failure inside the load itself is not
  // reachable from a timer); the name says that.
  test(`D28 on ${rt}: work the definer starts fails after the file loaded and before any scenario: red, one line, no manifest`, () => {
    const m = manifestFor(`load-${rt}`, false);
    const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'load', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(outside(r).length, 1, r.out);
    assert.ok(outside(r)[0].includes('while no scenario was running'), r.out);
    assert.strictEqual(readManifest(m), null);
  });

  // Second read, 5A: this row said "between two scenarios", but the timer lands
  // while "shown" runs (the same case as D29). A fixture cannot land a failure
  // strictly between two scenarios; the name now says what the row does.
  test(`D28 on ${rt}: a failure that lands while a later scenario runs, with no manifest asked for: red, one line without a manifest clause`, () => {
    const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'saved', FAIL_WHEN: 'later' });
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = outside(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.ok(lines[0].includes(`while "${SHOWN}" ran`), lines[0]);
    assert.ok(lines[0].includes('. The run is red. Await'), lines[0]);
  });

  // Unit 8's open point, closed: the exit judge counts a failure seen outside a step.
  test(`exit judge on ${rt}: a failure seen outside a step, then the user's end hook ends with 0: red`, () => {
    const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'set', END_HOOK: '0' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(outside(r).length, 1, r.out);
  });

  test(`exit judge on ${rt}: a failure seen outside a step, then the user's end hook ends with 3: the code is the one the runtime gives without the failure`, () => {
    const without = run(rt, { END_HOOK: '3' });
    const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'set', END_HOOK: '3' });
    // node --test reports a child's 3 as 1; deno test reports a Deno.exit from
    // its unload event as 1. The runner changes neither.
    assert.notStrictEqual(without.status, 0, without.out);
    assert.strictEqual(r.status, without.status, r.out);
    assert.strictEqual(outside(r).length, 1, r.out);
  });
}

// Second read, 1D: a user's unload hook calling Deno.exit(0) itself skips the
// exit listener of process.exit; the Deno.exit wrapper alone must judge.
test('exit judge on Deno: a failure seen outside a step, then an unload hook calls Deno.exit(0) itself: red', () => {
  const r = run('Deno', { FAIL_HOW: 'timer', FAIL_IN: 'set', END_HOOK: '0', END_HOOK_DIRECT: '1' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(outside(r).length, 1, r.out);
});

for (const rt of ['Node', 'Deno']) {
  test(`exit judge on ${rt}: a failure seen outside a step, then a timer the last step left ends the process with 0: red`, () => {
    const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'set', EXIT_IN: 'shown', EXIT_CODE: '0', EXIT_LATER: '1' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(outside(r).length, 1, r.out);
  });
}

test('exit judge on Node run directly: a failure seen outside a step, then the user\'s end hook ends with 3: the code 3 is kept', () => {
  const r = run('Node (direct)', { FAIL_HOW: 'timer', FAIL_IN: 'set', END_HOOK: '3' });
  assert.strictEqual(r.status, 3, r.out);
  assert.strictEqual(outside(r).length, 1, r.out);
});

test('exit judge on Deno: a failure seen outside a step, then a step ends the process with Deno.exit(3): the code 3 is kept', () => {
  const r = run('Deno', { FAIL_HOW: 'timer', FAIL_IN: 'set', EXIT_IN: 'shown', EXIT_CODE: '3' });
  assert.strictEqual(r.status, 3, r.out);
  assert.strictEqual(outside(r).length, 1, r.out);
});

for (const rt of ['Node', 'Deno']) {
  test(`D61 on ${rt}: two failures outside a step print one line, for the first`, () => {
    const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'saved', FAIL_TWICE: '1' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(outside(r).length, 1, r.out);
    assert.ok(outside(r)[0].includes('Error: the timer of the step fails.'), r.out);
    assert.ok(!outside(r)[0].includes('second failure'), r.out);
  });

}

// The vitest+reporter twin since the fix round (F4).
for (const rt of ['Node', 'Deno', 'vitest+reporter']) {
  test(`on ${rt}: a refusal of the runner's own raised in a timer is the refusal's line, not a failure outside a step`, () => {
    const r = run(rt, { FAIL_HOW: 'late-definition', FAIL_IN: 'saved' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.match(r.out, /error\[late-definition\]/);
    assert.deepStrictEqual(outside(r), [], r.out);
  });
}

// Second read, 4A (D148): a failure outside a step seen first, a refusal caught
// later: the refusal's line is still printed, on every runtime.
for (const rt of ['Node', 'Deno']) {
  test(`D148 on ${rt}: a failure outside a step, then a refusal the step catches: both lines print, red`, () => {
    const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'set', CATCH_LATE_DEFINITION: 'saved' });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(outside(r).length, 1, r.out);
    assert.match(r.out, /error\[late-definition\]/);
  });
}

// Second read, 3B: the line shows the first line of the error, and a CR of a
// CR LF break must not reach the terminal (it would overwrite the line's start).
for (const rt of ['Node', 'Deno', 'vitest+reporter']) {
  test(`on ${rt}: an error whose message has a CR LF break: the line holds its first line and no CR`, () => {
    const r = run(rt, { FAIL_HOW: 'crlf', FAIL_IN: 'saved' });
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = outside(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.ok(lines[0].includes('Error: the first line. The run is red'), lines[0]);
    assert.ok(!lines[0].includes('\r'), lines[0]);
  });
}

// Second read, 2A: a sharded folder's manifest is placed only after a run of
// every test file, so a partial run never says one was withheld.
test('vitest+reporter: a failure outside a step in a shard of a full run: the manifest is withheld, the earlier one stays', () => {
  const m = manifestFor('sharded-full', true);
  const r = run('vitest+reporter', { OUTSIDE_SHARDED: '1', FAIL_HOW: 'timer', FAIL_IN: 'saved', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  const lines = outside(r);
  assert.strictEqual(lines.length, 1, r.out);
  assert.ok(lines[0].includes(`the manifest ${m} was withheld`), lines[0]);
  assert.strictEqual(readManifest(m), EARLIER);
});

for (const [name, more] of [['--shard 2/2', ['--shard', '2/2']], ['a name filter', ['-t', 'the counter is saved']]]) {
  test(`vitest+reporter: a failure outside a step in a shard of a partial run (${name}): red, one line, none says a manifest was withheld`, () => {
    const m = manifestFor(`sharded-partial-${name}`, true);
    const r = run('vitest+reporter', { OUTSIDE_SHARDED: '1', FAIL_HOW: 'timer', FAIL_IN: 'saved', MANIFEST: m }, more);
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = outside(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.ok(!lines[0].includes('withheld'), lines[0]);
    assert.strictEqual(readManifest(m), EARLIER);
  });
}

// D29: a timer set by "saved" fails while "shown" runs.
for (const rt of ['Node', 'Bun', 'Deno', 'vitest']) {
  test(`D29 on ${rt}: a timer of "saved" that fails while "shown" runs turns the run red`, () => {
    const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'saved', FAIL_WHEN: 'later' });
    assert.notStrictEqual(r.status, 0, r.out);
    if (rt === 'Deno' || rt === 'Node') {
      const lines = outside(r);
      assert.strictEqual(lines.length, 1, r.out);
      assert.ok(lines[0].includes(`seen while "${SHOWN}" ran: Error: the timer of the step fails.`), lines[0]);
    }
  });
}

test('D29 on Deno: the line carries D84\'s sentence on marking a worker\'s failure as handled', () => {
  const r = run('Deno', { FAIL_HOW: 'timer', FAIL_IN: 'saved', FAIL_WHEN: 'later' });
  assert.ok(outside(r)[0]?.endsWith(`${AWAIT}${DENO}`), r.out);
});

// D84, D135: a browser-kind worker on Deno.
test('D84 on Deno: a failing browser-kind worker nobody listens to turns the run red', () => {
  const m = manifestFor('worker-deno', true);
  const r = run('Deno', { FAIL_HOW: 'worker', FAIL_IN: 'saved', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(outside(r).length, 1, r.out);
  assert.strictEqual(readManifest(m), EARLIER);
});

test('D135 on Deno: a worker the author listens to without marking the failure handled is red, and says how to mark it', () => {
  const r = run('Deno', { FAIL_HOW: 'worker-listened', FAIL_IN: 'saved' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /the author's listener saw/);
  const lines = outside(r);
  assert.strictEqual(lines.length, 1, r.out);
  assert.ok(lines[0].endsWith(DENO.trim()), lines[0]);
});

test('D135 on Deno: a worker whose failure the author marks as handled (preventDefault) stays green', () => {
  const m = manifestFor('worker-handled-deno', true);
  const r = run('Deno', { FAIL_HOW: 'worker-handled', FAIL_IN: 'saved', MANIFEST: m });
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /the author's listener saw/);
  assert.deepStrictEqual(outside(r), []);
  assert.notStrictEqual(readManifest(m), EARLIER);
});

test('D135 on Node: a worker the author listens to is the author handling it: green', () => {
  const r = run('Node', { FAIL_HOW: 'worker-listened', FAIL_IN: 'saved' });
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /the author's listener saw/);
  assert.deepStrictEqual(outside(r), []);
});

// Bun: what Bun lets the runner see (D66: these rows pass while the gap exists).
test('Bun gap: a failure while a scenario runs reaches no listener of the runner; Bun fails the running test itself', () => {
  const m = manifestFor('bun-while', true);
  const r = run('Bun', { FAIL_HOW: 'timer', FAIL_IN: 'saved', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /\(fail\) Counter :: the counter is saved/);
  assert.deepStrictEqual(outside(r), [], 'the runner saw nothing on Bun');
  // Not the runner's withholding: Bun ends the file while the failed step still
  // waits, so its outcome is never recorded and nothing is placed.
  assert.strictEqual(readManifest(m), EARLIER);
});

// Fix round after the first review (F6): the row that stood here held no
// failure (its timer, then of 50 ms, never runs). It is now named for what it pins, and
// a failure that really lands after the last test is measured beside it.
const FIRED = /FIXTURE: the failing work runs/;
/** The runner's pending-timer lines (unit 10). @param {{ out: string }} r */
const pendingTimer = (r) => r.out.split('\n').filter((l) => l.includes('error[pending-timer]'));

// Unit 10 (D155): these two rows pinned a timer the last step leaves as green
// on Bun, left to unit 10. It is now judged pending when the file ends.
// Unit 28 (the first CI run): the timer was one of 50 ms, and "never runs" then held only where Bun ends its process
// within 50 ms of the file's end. On the Windows host of CI it did not: the timer ran, after the pending-timer line.
// What is pinned is a timer still pending when Bun ends, whatever the host's speed: the timer is now one of 5 s
// (Bun does not wait for it: the test takes no longer).
test('Bun: a timer of 5 s the last step leaves never runs, as Bun ends the file first: red as a pending timer, the earlier manifest unchanged', () => {
  const m = manifestFor('bun-pending', true);
  const r = run('Bun', { FAIL_HOW: 'timer', FAIL_IN: 'shown', FAIL_WHEN: 'after', FAIL_DELAY: '5000', MANIFEST: m });
  assert.doesNotMatch(r.out, FIRED, 'the timer never ran');
  assert.deepStrictEqual(outside(r), []);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(pendingTimer(r).length, 1, r.out);
  assert.strictEqual(readManifest(m), EARLIER);
});

// Second read, 2F: without a manifest Bun ends the file before a timer(0) the
// last step leaves runs (it ran only because a manifest is asked for: the
// settle before placing holds the last test open); a rejection due at once
// is Bun's own red. Unit 10: the timer is now red as a pending timer.
// Unit 10 (one moment of judging with or without a manifest): the runner's
// end hook waits the turn the placing waits, so the timer(0) runs without a
// manifest too and fails there: Bun's own red, as with a manifest (below), and
// no pending-timer line (it was red as a pending timer before the turn).
test('Bun gap: without a manifest, a timer(0) the last step leaves runs in the turn the runner waits and fails: Bun\'s own red, no pending-timer line; a rejection due at once is Bun\'s own red', () => {
  const t = run('Bun', { FAIL_HOW: 'timer', FAIL_IN: 'shown', FAIL_WHEN: 'after' });
  assert.match(t.out, FIRED, 'the timer ran');
  assert.notStrictEqual(t.status, 0, t.out);
  assert.strictEqual(pendingTimer(t).length, 0, t.out);
  const rej = run('Bun', { FAIL_HOW: 'reject', FAIL_IN: 'shown', FAIL_WHEN: 'after' });
  assert.match(rej.out, FIRED, 'the failure happened');
  assert.notStrictEqual(rej.status, 0, rej.out);
});

// Unit 11 (D82, D83, D130) closes the gap this row pinned (the manifest of
// a red run placed, its last row passed): without the check the full run is
// red with no-bun-check and places nothing; through the check, Bun's report
// shows the failure the pending file does not hold, and nothing is placed.
test('Bun: a timer(0) of the last scenario fails after it ended: Bun fails that test itself, the runner sees nothing; without the check no-bun-check, through it bun-report-disagrees, and no manifest placed', () => {
  const m = manifestFor('bun-after', true);
  const r = run('Bun', { FAIL_HOW: 'timer', FAIL_IN: 'shown', FAIL_WHEN: 'after', MANIFEST: m });
  assert.match(r.out, FIRED, 'the failure happened');
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /\(fail\) Counter :: the counter is shown/);
  assert.deepStrictEqual(outside(r), [], 'the runner saw nothing on Bun');
  assert.match(r.out, /error\[no-bun-check\]/);
  assert.strictEqual(readManifest(m), EARLIER);
  const c = checkFixture(path.join(ROOT, 'fixtures', 'outside', 'suite.fixture.js'), { FAIL_HOW: 'timer', FAIL_IN: 'shown', FAIL_WHEN: 'after' }, EARLIER);
  assert.match(c.out, FIRED, 'the failure happened');
  assert.notStrictEqual(c.status, 0, c.out);
  // Two outcomes, both red with nothing placed: the timer fails in the turn
  // the runner waits before it writes the pending file, and Bun either lets
  // that turn finish (the report disagrees with the pending file) or ends the
  // file first (no pending file); which one is Bun's timing (seen on the Deno
  // lane under load).
  assert.match(c.out, /error\[bun-report-disagrees\]: the report shows a failure for "Counter :: the counter is shown" in suite\.test\.js, and the pending file run-manifest\.ndjson\.pending records it as passed\.|error\[unplaced-manifest\]: suite\.test\.js asked for the manifest run-manifest\.ndjson and wrote no pending file: /);
  assert.strictEqual(c.manifestText, EARLIER);
});

// The listener swallows nothing the runtime reports itself.
// One row per listener of the runner on Node (second read, 5C): the timer reaches
// uncaughtExceptionMonitor, the rejection reaches unhandledRejection.
for (const [how, what] of [['timer', 'Error: the timer of the step fails'], ['reject', 'Error: the promise of the step fails']]) {
  test(`Node keeps its own report of a failure outside a step (${how})`, () => {
    const r = run('Node', { FAIL_HOW: how, FAIL_IN: 'saved' });
    assert.match(r.out, new RegExp(`\\u2716 Counter :: the counter is saved[^\\n]*\\n\\s+${what}`));
  });
}

// Fix round after the first review (F5): a non-zero code alone cannot tell
// Deno's own report from the runner's red; Deno's report of the module's
// uncaught error is read instead. One row per listener of the runner.
// Unit 10 removed the timer's row here (a timer(0) the last step leaves raced
// the end of the file); second read of unit 10, 7.3: restored. The runner's end
// hook waits one turn (as the placing does), and a timer of 0 ms the last step
// leaves fires inside it, so the global error listener is read again.
for (const [how, what] of [['reject', '(in promise) Error: the promise of the step fails'], ['timer', 'Error: the timer of the step fails']]) {
  test(`Deno keeps its own failure for a ${how === 'reject' ? 'rejection' : 'timer'} after the last test`, () => {
    const r = run('Deno', { FAIL_HOW: how, FAIL_IN: 'shown', FAIL_WHEN: 'after' });
    assert.notStrictEqual(r.status, 0, r.out);
    const plain = r.out.replace(/\x1b\[[0-9;]*m/g, '');
    // Unit 10 (one moment of judging with or without a manifest): the runner's
    // end hook now waits one turn, as the placing does, and the rejection
    // lands inside it: Deno reports it as the module's uncaught error while
    // the hook runs (no longer in its summary of uncaught errors after the
    // last test, which the runner's unload listener cuts short); the error's
    // text is in the runner's line.
    assert.ok(plain.includes('Uncaught error from ./fixtures/outside/suite.fixture.js FAILED'), plain);
    assert.ok(plain.includes(`while no scenario was running: ${what.replace('(in promise) ', '')}.`), plain);
  });
}

// Fix round after the first review (F9): a failure value the runner cannot turn
// into text neither breaks the line nor replaces the runtime's own report.
for (const rt of ['Node', 'Deno']) {
  test(`on ${rt}: a promise rejected with a value that cannot be shown as text: red, one line naming it so, the earlier manifest unchanged`, () => {
    const m = manifestFor(`nullproto-${rt}`, true);
    const r = run(rt, { FAIL_HOW: 'nullproto', FAIL_IN: 'shown', FAIL_WHEN: 'after', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = outside(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.ok(lines[0].includes('while no scenario was running: a value that cannot be shown as text. The run is red'), lines[0]);
    assert.strictEqual(readManifest(m), EARLIER);
    // Node's own report stays the failure of the scenario it landed in, not an error of the runner's listener.
    if (rt === 'Node') assert.match(r.out, /\u2716 Counter :: the counter is shown/);
  });

  test(`on ${rt}: a promise rejected with an Error whose stack getter throws: the line names the error by its name and message`, () => {
    const m = manifestFor(`stack-getter-${rt}`, true);
    const r = run(rt, { FAIL_HOW: 'stack-getter', FAIL_IN: 'shown', FAIL_WHEN: 'after', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = outside(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.ok(lines[0].includes('while no scenario was running: Error: the stack getter fails. The run is red'), lines[0]);
    assert.strictEqual(readManifest(m), EARLIER);
    if (rt === 'Node') assert.match(r.out, /\u2716 Counter :: the counter is shown[^]*\[Error: the stack getter fails\]/);
  });
}

// D30: vitest's retry.
for (const rt of ['vitest', 'vitest+reporter']) {
  test(`D30 on ${rt}: the last scenario fails once and is run again: red, refused, the earlier manifest unchanged`, () => {
    const m = manifestFor(`d30-retry-${rt}`, true);
    const r = run(rt, { OUTSIDE_DIR: 'last-saved', OUTSIDE_RETRY: '1', FLAKY: 'saved', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.match(r.out, /was invoked again after its outcome was recorded/);
    assert.strictEqual(readManifest(m), EARLIER);
  });

  test(`D30 on ${rt}: retry on and nothing needs it: green, the manifest of this run with every row passed`, () => {
    const m = manifestFor(`d30-clean-${rt}`, true);
    const r = run(rt, { OUTSIDE_DIR: 'last-saved', OUTSIDE_RETRY: '1', MANIFEST: m });
    assert.strictEqual(r.status, 0, r.out);
    const text = readManifest(m) ?? '';
    assert.notStrictEqual(text, EARLIER);
    const rows = text.trim().split('\n').slice(1).map((l) => JSON.parse(l));
    assert.deepStrictEqual(rows.map((x) => x.status), ['passed', 'passed']);
  });
}
