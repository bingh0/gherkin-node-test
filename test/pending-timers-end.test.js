// @ts-check
'use strict';
// test/pending-timers-end.test.js -- a timer still pending when a test file
// ends turns the run red and leaves no manifest (unit 10: D107, D117, D155,
// D156, D21, D61). Each row spawns a real process of the runtime it names over
// fixtures/pending/ (its environment says which timer is set, where and how),
// whatever runtime runs this file. The rows of the table of
// scope/0.13/briefs/unit-10-pending-table.md are named by their numbers.
// vitest runs with and without the runner's reporter (vitest+reporter).
const test = require('node:test');
const assert = require('node:assert');
const { refusalFrame } = require('../index');
const { run, pendingLines, placedRun } = require('../fixtures/pending/spawn');
const { EARLIER, manifestFor, readManifest, cleanManifests } = require('../fixtures/outside/spawn');

const SAVED = 'Counter :: the counter is saved';
const SHOWN = 'Counter :: the counter is shown';
const UNSEEN = 'the test file ended with timers still pending, and their failures cannot be seen.';
const LEFT = 'timers were still pending when the scenarios ended, and the run left work behind.';
const RED = 'The run is red because a timer was still pending when the test file ended';
const FIX = 'Await the work, or clear every timer before the scenario ends, its deferred cleanups included.';

test.after(cleanManifests);

/** The wording a runtime gets (D155). @param {string} rt */
const wording = (rt) => (rt === 'Node' || rt === 'Node (direct)' || rt === 'Node (one process)' ? LEFT : UNSEEN);
/**
 * The environment of a row on a runtime: on Node, which waits for a timer
 * that keeps the process alive, a short timer, and an interval marked not to
 * be waited for (it would keep Node alive for ever). @param {string} rt
 * @param {Record<string, string>} env
 */
const on = (rt, env) => (rt.startsWith('Node') && rt !== 'Node (force exit)'
  ? { TIMER_MS: '300', ...(/interval/.test(env.TIMER_HOW ?? '') ? { TIMER_UNREF: '1' } : {}), ...env }
  : env);

test('the pending-timer message is built in both wordings, and names every scenario once', () => {
  const { refusalText } = refusalFrame;
  assert.strictEqual(refusalText('pending-timer', null, { how: 'unseen', scenarios: [SAVED, SHOWN], unknown: false, withheld: true }),
    `error[pending-timer]: ${UNSEEN} Set while this scenario was running: "${SAVED}"; `
    + `set while this scenario was running: "${SHOWN}". ${RED}, and writes no manifest: a run with pending work is not done. ${FIX}`);
  assert.strictEqual(refusalText('pending-timer', null, { how: 'left', scenarios: [SAVED], unknown: false, withheld: false }),
    `error[pending-timer]: ${LEFT} Set while this scenario was running: "${SAVED}". ${RED}: a run with pending work is not done. ${FIX}`);
});

const RUNTIMES = ['Node', 'Node (direct)', 'Node (force exit)', 'Node (one process)', 'Deno', 'Bun', 'vitest', 'vitest+reporter'];
const MAIN = ['Node', 'Deno', 'Bun', 'vitest', 'vitest+reporter'];

// Rows 1, 4 (both halves) and 5: where the timer is set.
for (const rt of RUNTIMES) {
  test(`row 1 on ${rt}: a timer set in a step and pending at the end: red, one line in the runtime's wording, the earlier manifest unchanged`, () => {
    const m = manifestFor(`row1-${rt}`, true);
    const r = run(rt, on(rt, { TIMER_IN: 'saved', MANIFEST: m }));
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = pendingLines(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.ok(lines[0].startsWith(`gherkin-node-test: error[pending-timer]: ${wording(rt)} Set while this scenario was running: "${SAVED}". ${RED}, and writes no manifest`), lines[0]);
    assert.doesNotMatch(lines[0], /set by/);
    if (wording(rt) === LEFT) assert.doesNotMatch(lines[0], /cannot be seen/);
    assert.strictEqual(readManifest(m), EARLIER);
  });
}

for (const rt of MAIN) {
  for (const [where, named] of /** @type {const} */ ([['cleanup', SAVED], ['cleanup-work', SAVED], ['leftover', SHOWN]])) {
    test(`row ${where === 'leftover' ? 5 : 4} on ${rt}: a timer set ${where === 'cleanup' ? 'in a deferred cleanup' : where === 'cleanup-work' ? 'by work landing while a cleanup runs' : 'by work an earlier scenario left'}: red, named by "${named}"`, () => {
      const m = manifestFor(`row-${where}-${rt}`, true);
      const r = run(rt, on(rt, { TIMER_IN: where, MANIFEST: m }));
      assert.notStrictEqual(r.status, 0, r.out);
      const lines = pendingLines(r);
      assert.strictEqual(lines.length, 1, r.out);
      assert.match(lines[0], new RegExp(`Set while this scenario was running: "${named}"\\. `));
      assert.doesNotMatch(lines[0], /set by/);
      assert.strictEqual(readManifest(m), EARLIER);
    });
  }
  // Rows 2, 7 and 8: how the timer is made.
  for (const how of ['interval', 'timers', 'promise', 'promise-interval']) {
    test(`row ${how === 'interval' ? 2 : how === 'promise-interval' ? 8 : 7} on ${rt}: a timer made by ${how}, pending at the end: red, one line`, () => {
      const r = run(rt, on(rt, { TIMER_IN: 'saved', TIMER_HOW: how }));
      assert.notStrictEqual(r.status, 0, r.out);
      assert.strictEqual(pendingLines(r).length, 1, r.out);
    });
  }
  // D67: every scenario once.
  test(`D67 on ${rt}: timers of two scenarios: one line naming both, each once`, () => {
    const r = run(rt, on(rt, { TIMER_IN: 'both' }));
    const lines = pendingLines(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.match(lines[0], new RegExp(`Set while this scenario was running: "${SAVED}"; set while this scenario was running: "${SHOWN}"\\. `));
  });
  // D156: a timer the runtime is told not to wait for counts.
  test(`D156 on ${rt}: a pending timer marked not to be waited for: red, the earlier manifest unchanged`, () => {
    const m = manifestFor(`d156-${rt}`, true);
    const r = run(rt, { TIMER_IN: 'saved', TIMER_UNREF: '1', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(pendingLines(r).length, 1, r.out);
    assert.strictEqual(readManifest(m), EARLIER);
  });
  // Rows 10, 12, 13 and no timer: green, no line, this run's manifest placed.
  for (const [row, env] of /** @type {const} */ ([
    ['no timer', {}],
    ['row 10 (set when the file loads)', { TIMER_IN: 'load', TIMER_UNREF: '1' }],
    ['row 12 (fired before the end)', { TIMER_IN: 'saved', TIMER_MS: '0' }],
    ['row 13 (an immediate)', { TIMER_IN: 'saved', TIMER_HOW: 'immediate' }],
  ])) {
    test(`${row} on ${rt}: green, no line, this run's manifest placed`, () => {
      const r = placedRun(rt, env, `green-${row}-${rt}`);
      assert.strictEqual(r.status, 0, r.out);
      assert.deepStrictEqual(pendingLines(r), []);
      assert.match(r.manifest ?? '', /"title":"the counter is shown","status":"passed"/);
    });
  }
  // One moment of judging with or without a manifest: the judgement waits the
  // turn the placing waits, so row 12 has the same verdict when no manifest is
  // asked for (red on Deno, Bun and vitest before the turn was added).
  test(`row 12 without a manifest on ${rt}: a timer of 0 ms the first scenario set has fired: green, no line, as with a manifest`, () => {
    const r = run(rt, { TIMER_IN: 'saved', TIMER_MS: '0' });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(pendingLines(r), []);
  });
}

// Row 11: a timer the host clears in its own end hook, registered after the call.
for (const rt of ['Node', 'Node (direct)', 'Node (force exit)', 'Deno', 'vitest', 'vitest+reporter']) {
  test(`row 11 on ${rt}: a timer the host's own end hook clears: green, no line, this run's manifest placed`, () => {
    const m = manifestFor(`row11-${rt}`, true);
    const r = run(rt, { TIMER_IN: 'saved', HOST_CLEARS: '1', MANIFEST: m });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(pendingLines(r), []);
    assert.match(readManifest(m) ?? '', /"title":"the counter is shown","status":"passed"/);
  });
}
test('row 11 on Bun, a declared limit: the judgement comes before an end hook registered after the call, which clears the timer too late', () => {
  const r = run('Bun', { TIMER_IN: 'saved', HOST_CLEARS: '1' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(pendingLines(r).length, 1, r.out);
});

// Two test files in one process, the timer left by the second (review F1 of
// unit 10): every test file is judged, with a manifest and without one. Bun
// loads the runner once for every test file of a `bun test` process (red
// without a manifest only on the first file before the fix).
for (const rt of ['Bun', 'Deno', 'Node (one process)']) {
  for (const withManifest of [false, true]) {
    test(`two test files in one process on ${rt}, ${withManifest ? 'with' : 'without'} a manifest: a timer the second file's step leaves: red, one line`, () => {
      const m = withManifest ? manifestFor(`two-files-${rt}`, true) : null;
      const r = run(`${rt} (two files)`, on(rt, { TIMER_IN: 'saved', TIMER_UNREF: '1', ...(m ? { MANIFEST: m } : {}) }));
      assert.notStrictEqual(r.status, 0, r.out);
      const lines = pendingLines(r);
      assert.strictEqual(lines.length, 1, r.out);
      assert.match(lines[0], new RegExp(`Set while this scenario was running: "${SAVED}"\\. `));
      if (m) assert.strictEqual(readManifest(m), EARLIER);
    });
  }
}
test('two test files in one process on Bun, no timer: green, no line (the control of the rows above)', () => {
  const r = run('Bun (two files)', {});
  assert.strictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(pendingLines(r), []);
  assert.match(r.out, /Quiet :: nothing is left|across 2 files/);
});

// vitest, two calls in one test file, each inside a describe of its own (review
// F5 of unit 10): a hook registered inside a describe runs at the end of that
// describe, so each call's judging hook is its own. Green before the fix: the
// one hook of the file was the first describe's, run before the second's
// scenarios.
for (const rt of ['vitest', 'vitest+reporter']) {
  test(`${rt}, two calls each inside a describe of its own: a timer the second call's step leaves: red, one line`, () => {
    const r = run(rt, { PENDING_DESCRIBE: '1', TIMER_IN: 'saved' });
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = pendingLines(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.match(lines[0], new RegExp(`Set while this scenario was running: "${SAVED}"\\. `));
  });
}
// Second read of unit 10, 3.1: with the reporter and a manifest, the judgement
// at the end of the FIRST describe emptied the withdrawals of the second
// describe's part, which the worker had handed over already: the reporter
// placed this run's manifest over the earlier one on a red run.
test('vitest+reporter, two calls each inside a describe of its own, the second asks for a manifest: a timer its step leaves: red, the earlier manifest unchanged, the line says so', () => {
  const m = manifestFor('describe-reporter', true);
  const r = run('vitest+reporter', { PENDING_DESCRIBE: '1', TIMER_IN: 'saved', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  const lines = pendingLines(r);
  assert.strictEqual(lines.length, 1, r.out);
  assert.ok(lines[0].includes(`${RED}, and writes no manifest`), lines[0]);
  assert.strictEqual(readManifest(m), EARLIER);
});
test('vitest, two calls each inside a describe of its own, no timer: green, no line (the control of the rows above)', () => {
  const r = run('vitest', { PENDING_DESCRIBE: '1' });
  assert.strictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(pendingLines(r), []);
});

// D155 on Node: the runner neither waits nor cuts short; Node does its own waiting.
test('D155 on Node: the process ends when Node\'s own waiting ends, the timer ran without failing, and the run is red', () => {
  const r = run('Node', { TIMER_IN: 'saved', TIMER_MS: '1500' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /FIXTURE: the timer fired/);
  assert.ok(r.ms >= 1500, `${r.ms} ms`);
  assert.ok(pendingLines(r)[0].includes(LEFT), r.out);
});
test('D155 on Node told to end at once: the timer never runs, the wording says its failures cannot be seen', () => {
  const r = run('Node (force exit)', { TIMER_IN: 'saved' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.doesNotMatch(r.out, /FIXTURE: the timer fired/);
  assert.ok(r.ms < 30000, `${r.ms} ms`);
  assert.ok(pendingLines(r)[0].includes(UNSEEN), r.out);
});

// vitest: a folder split over two test files (aa, bb), each its own call of
// the folder's manifest, with the reporter; and one worker reused for both.
// The timer is left by a step of aa: aa's test file is red, bb's scenarios
// are never named, and no manifest is placed.
const AA = 'Counter aa :: the counter is saved';
for (const [name, extra, more] of /** @type {const} */ ([
  ['two shards of a full run', {}, []],
  ['one worker reused for both files', { PENDING_ONE_WORKER: '1' }, []],
  ['--shard=2/2 (the shard that holds aa)', {}, ['--shard=2/2']],
])) {
  test(`vitest+reporter, a split folder, ${name}: a timer aa's step leaves is charged to aa's file, the earlier manifest unchanged`, () => {
    const m = manifestFor(`split-${name}`, true);
    const r = run('vitest+reporter', { PENDING_SHARDED: '1', TIMER_FILE: 'aa', TIMER_IN: 'saved', MANIFEST: m, ...extra }, [...more]);
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = pendingLines(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.match(lines[0], new RegExp(`Set while this scenario was running: "${AA}"\\. `));
    assert.match(r.out, /FAIL {1,2}fixtures\/pending\/sharded\/aa\.vitest-spec\.mjs/);
    assert.doesNotMatch(r.out, /FAIL {1,2}fixtures\/pending\/sharded\/bb\.vitest-spec\.mjs/);
    assert.strictEqual(readManifest(m), EARLIER);
  });
}
test('vitest+reporter, a split folder in one worker, no timer: green, the manifest placed (the control of the rows above)', () => {
  const m = manifestFor('split-control', true);
  const r = run('vitest+reporter', { PENDING_SHARDED: '1', PENDING_ONE_WORKER: '1', MANIFEST: m });
  assert.strictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(pendingLines(r), []);
  assert.match(readManifest(m) ?? '', /"title":"the counter is shown","status":"passed"/);
});

// D157: a time limit the runtime keeps for the author, set on work that
// finishes at once and still pending at the end, does not count. On Bun a
// socket's limit is made through the wrapped setTimeout (measured): the row
// "socket on Bun" is the one that proves the runner leaves it out.
for (const rt of ['Node', 'Deno', 'Bun', 'vitest']) {
  for (const [how, kind] of [['abort', 'an abort signal'], ['socket', 'a socket'], ['child', 'a child process']]) {
    test(`D157 on ${rt}: the time limit of ${kind}, pending at the end: green, no line, this run's manifest placed`, () => {
      const r = placedRun(rt, { TIMER_IN: 'saved', TIMER_HOW: how }, `d157-${how}-${rt}`);
      assert.strictEqual(r.status, 0, r.out);
      assert.deepStrictEqual(pendingLines(r), []);
      assert.match(r.manifest ?? '', /"title":"the counter is shown","status":"passed"/);
    });
  }
}

// D158, NOT kept (see the hand-over of unit 10): vitest's own list holds one
// timer at the moment of judging in every run, a timer of no test's, which the
// kinds of the list cannot tell apart; by the ruling the second witness is then
// a declared limit on every runtime. These rows pin the limit: a timer made
// through a copy of setTimeout taken before the runner loaded is not seen.
for (const rt of ['Node', 'Deno', 'Bun', 'vitest']) {
  test(`D158, a declared limit on ${rt}: a timer through a copy taken before the runner loaded is not seen: green, no line`, () => {
    const r = run(rt, on(rt, { TIMER_IN: 'saved', TIMER_HOW: 'copy', TIMER_UNREF: '1' }));
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(pendingLines(r), []);
  });
}

// Review F2 of unit 10, a declared limit and a question for the owner: a timer
// set by the callback of a timer the scenario set, when that callback runs
// after the scenario's life (here the last scenario's, in the turn the
// judgement waits), is set
// outside every scenario's life and not noted (the task: "a timer set outside
// every scenario's life is not noted"). Pinned green; the owner may rule it
// counts as work the scenario left behind.
for (const rt of ['Node (force exit)', 'Deno', 'Bun', 'vitest']) {
  test(`a declared limit on ${rt}: a timer set by a timer's callback after the scenario's life is not counted: green, no line`, () => {
    const r = run(rt, { TIMER_IN: 'shown', TIMER_HOW: 'chain' });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(pendingLines(r), []);
  });
}
// Review F3 of unit 10, pinned as built and a question for the owner: Node's
// own fetch (undici) arms an unref'd timer of its own through the global
// setTimeout, which D156 counts when the fetch ends shortly before the file
// does (here in the first scenario's step); Deno and Bun make none the wrapper sees.
for (const [rt, red] of /** @type {const} */ ([['Node (force exit)', true], ['vitest', true], ['Deno', false], ['Bun', false]])) {
  test(`the global fetch on ${rt}, awaited by a step shortly before the file ends: ${red ? 'red, one line (the runtime\'s own timer counts: pinned)' : 'green, no line'}`, () => {
    const r = run(rt, { TIMER_IN: 'saved', TIMER_HOW: 'fetch' });
    if (red) {
      assert.notStrictEqual(r.status, 0, r.out);
      assert.strictEqual(pendingLines(r).length, 1, r.out);
    } else {
      assert.strictEqual(r.status, 0, r.out);
      assert.deepStrictEqual(pendingLines(r), []);
    }
  });
}

// Item 10, the lower-level entry points (fixtures/pending/entry.fixture.js).
// runFeatureFile and runFeature with the runtime's own runner arm the
// judgement as runFeatures does. Declared limits, pinned green: executeSteps
// runs no scenario's life (no timer is noted), and bindRunner with another
// runner notes the timers but judges nothing (its end of file is not the
// runner's to know). The vitest entry is the vitest rows above.
for (const rt of ['Node', 'Deno', 'Bun']) {
  for (const entry of ['runFeatureFile', 'runFeature']) {
    test(`${entry} on ${rt}: a timer a step leaves pending: red, one line`, () => {
      const r = run(rt, { ENTRY: entry, TIMER_IN: 'saved', TIMER_UNREF: '1' });
      assert.notStrictEqual(r.status, 0, r.out);
      assert.strictEqual(pendingLines(r).length, 1, r.out);
    });
  }
  for (const entry of ['executeSteps', 'bindRunner']) {
    test(`${entry} on ${rt}, a declared limit: a timer a step leaves pending is not judged: green, no line`, () => {
      const r = run(rt, { ENTRY: entry, TIMER_IN: 'saved', TIMER_UNREF: '1' });
      assert.strictEqual(r.status, 0, r.out);
      assert.deepStrictEqual(pendingLines(r), []);
    });
  }
}

// Second read of unit 10, 3.2 and 3.3: the host's own end hook ends the process
// with 0 after the last scenario. The runner's judging moment (a `t.after` on
// Node, the unload event on Deno) is never reached, or comes after the exit
// listener has placed the manifest: the run was green with this run's manifest
// (Node) or red with the manifest placed (Deno). The exit listener now judges
// what is still pending, when no scenario is running.
for (const rt of ['Node', 'Deno']) {
  test(`${rt}: the host's end hook calls process.exit(0) with a timer pending: red, one line, the earlier manifest unchanged`, () => {
    const m = manifestFor(`host-exits-${rt}`, true);
    const r = run(rt, on(rt, { TIMER_IN: 'saved', TIMER_UNREF: '1', HOST_EXITS: '1', MANIFEST: m }));
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = pendingLines(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.ok(lines[0].includes(`${RED}, and writes no manifest`), lines[0]);
    assert.strictEqual(readManifest(m), EARLIER);
  });
  test(`${rt}: the host's end hook calls process.exit(0), nothing pending: green, this run's manifest placed (the control)`, () => {
    const m = manifestFor(`host-exits-control-${rt}`, true);
    const r = run(rt, { HOST_EXITS: '1', MANIFEST: m });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(pendingLines(r), []);
    assert.notStrictEqual(readManifest(m), EARLIER);
  });
}
// 3.6: a step that sets a timer and ends the process itself is the early exit
// (or the code it chose), not a test file that ended with a timer pending.
for (const code of ['0', '3']) {
  for (const rt of ['Node', 'Deno']) {
    test(`${rt}: a step sets a timer and calls process.exit(${code}): no pending-timer line`, () => {
      const r = run(rt, on(rt, { TIMER_IN: 'saved', TIMER_UNREF: '1', EXIT_IN_STEP: code }));
      assert.notStrictEqual(r.status, 0, r.out);
      assert.deepStrictEqual(pendingLines(r), [], r.out);
    });
  }
}

// Second read of unit 10, 3.4: calls inside a describe, on the runtimes that run
// the file's own runner (the vitest rows above are review F5). A hook registered
// inside a describe runs at the end of that describe: one judging hook per
// process (Node) or per file (Bun) left the second describe unjudged (Bun:
// green, no line), and on Node the hook of a describe has no `t.after` (a
// TypeError at the end of the describe, with or without a timer). runFeatures
// refuses a second call in one file, so the two-describe rows use runFeatureFile.
for (const rt of ['Node', 'Bun', 'Deno']) {
  test(`${rt}, runFeatureFile twice, each inside a describe of its own: a timer the second call's step leaves: red, one line`, () => {
    const r = run(rt, on(rt, { ENTRY: 'describe-two', TIMER_IN: 'saved', TIMER_UNREF: '1' }));
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = pendingLines(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.match(lines[0], new RegExp(`Set while this scenario was running: "${SAVED}"\\. `));
    assert.doesNotMatch(r.out, /t\.after is not a function/);
  });
  test(`${rt}, runFeatureFile twice, each inside a describe of its own, no timer: green, no line (the control of the row above)`, () => {
    const r = run(rt, { ENTRY: 'describe-two' });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(pendingLines(r), []);
  });
  test(`${rt}, runFeatures inside one describe: a timer its step leaves: red, one line, the earlier manifest unchanged; none left: green`, () => {
    const m = manifestFor(`describe-one-${rt}`, true);
    const r = run(rt, on(rt, { ENTRY: 'describe-one', TIMER_IN: 'saved', TIMER_UNREF: '1', MANIFEST: m }));
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(pendingLines(r).length, 1, r.out);
    assert.doesNotMatch(r.out, /t\.after is not a function/);
    assert.strictEqual(readManifest(m), EARLIER);
    const g = run(rt, { ENTRY: 'describe-one' });
    assert.strictEqual(g.status, 0, g.out);
    assert.deepStrictEqual(pendingLines(g), []);
  });
}
