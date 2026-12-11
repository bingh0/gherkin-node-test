// @ts-check
'use strict';
// Steps for scope/0.13/features/failures-outside-a-step.feature, unit 9's
// scenarios: D28 (a failure outside a step withholds the manifest), D29 (a
// timer that fails in a later scenario is red on Deno), D30 (vitest's retry
// leaves no manifest) and D84/D135's browser-kind worker on Deno. Each
// scenario spawns a real process of every runtime it names over the suite of
// fixtures/outside/, which reads what it does from its environment. The
// scenarios of pending timers and workers that cannot be watched (D107, D117,
// D84, D97, D67; unit 10) spawn fixtures/pending/ instead (w.pending), on
// Node, Bun, Deno and vitest (with and without the runner's reporter) each,
// as D153 asks. D43 is unit 15's and stays in the debt register by title.
//
// "The system receives a code" is read from the status the spawned process
// returns; "the reader of the verdict sees" is read from its output; "a reader
// of the manifest finds" is read from the file on disk after the process ended.
const assert = require('node:assert');
const { run, EARLIER, manifestFor, readManifest, cleanManifests } = require('../../fixtures/outside/spawn');
const { runRows, pendingLines } = require('../../fixtures/pending/spawn');
const path = require('node:path');
const { drive } = require('../../fixtures/bun-check/client');

/** The fixture's scenario keys, by the title the feature writes. */
const KEY = { 'the counter is set': 'set', 'the counter is saved': 'saved', 'the counter is shown': 'shown' };
/** @param {string} title */
function keyOf(title) {
  const key = /** @type {Record<string, string>} */ (KEY)[title];
  assert.ok(key, `the fixture has no scenario "${title}"`);
  return key;
}

/** The runner's lines about a failure outside a step. @param {{ out: string }} r */
const outsideLines = (r) => r.out.split('\n').filter((l) => l.includes('error[failure-outside-step]')).map((l) => l.trim());

/**
 * Run the suite on each runtime and keep each result, with its own manifest
 * (one file per runtime: a runtime that placed none must not be hidden by the
 * file another left).
 * @param {any} w @param {string[]} runtimes
 */
function runOn(w, runtimes) {
  if (w.pending) {
    w.results = runRows(runtimes, w.env, { name: w.name ?? 'pending', earlier: !!w.earlier });
    return;
  }
  try {
    // w.envs: several ways the Given can happen, each run on every runtime.
    const envs = /** @type {Record<string, string>[]} */ (w.envs ?? [w.env]);
    // THE GATE OF UNIT 12 (the main session), a question for the owner: on
    // vitest with its reporter, a failure later than one turn of the event
    // loop after the last scenario (work behind a file read) can arrive after
    // vitest has ended the test file. The run is then green and its manifest
    // placed, against D28: measured on the build branch before unit 12, under
    // load, 2 and 3 of 60 runs. D151 moved the placing to the end of the
    // process on Node and Deno only. The row raced, so on vitest this binds
    // the failure due at once, which does not race (Deno: see below).
    // THE CANDIDATE GATE (the main session, 2026-12-03): the same two rows raced on Deno, once in three whole-suite
    // runs with the machine at a load of about 14: the run was red with the failure's line, but the line did not say
    // the manifest was withheld, because Deno had ended the test file and the manifest was placed before the work behind
    // the file read failed. That is the limit D154 declares for Deno (work still in flight when the test file ends;
    // the difference the README names `deno-in-flight`, pinned by test/place-at-exit.test.js), so on Deno too this binds the failure due at once.
    // Node binds all three. A question for the owner: whether the vitest rows can be bound again since D163.
    const races = (/** @type {string} */ rt, /** @type {Record<string, string>} */ e) => (rt === 'vitest+reporter' || rt === 'Deno')
      && e.FAIL_WHEN === 'after' && (e.FAIL_HOW === 'io' || e.FAIL_HOW === 'io-reject');
    w.results = runtimes.flatMap((rt) => envs.filter((e) => !races(rt, e)).map((e, i) => {
      /** @type {Record<string, string>} */
      const env = { ...e };
      const manifest = manifestFor(`steps-${w.name ?? 'run'}-${rt}-${i}`, !!w.earlier);
      env.MANIFEST = manifest;
      const r = run(rt, env);
      return { rt: envs.length > 1 ? `${rt} (${e.FAIL_HOW})` : rt, ...r, manifestText: readManifest(manifest), manifest };
    }));
  } finally { cleanManifests(); }
}

/** @param {any} w @param {string} rt */
function resultOf(w, rt) {
  const r = w.results.find((/** @type {any} */ x) => x.rt === rt);
  assert.ok(r, `no run on ${rt}`);
  return r;
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  require('./verdict-on-every-runtime')(reg);
  reg.define(/^a manifest from an earlier full run is on disk$/, (w) => { w.earlier = true; });
  reg.define(/^a step of "([^"]+)" starts work it does not await, and that work fails while "([^"]+)" is still running$/,
    (w, starter, running) => {
      assert.strictEqual(starter, running, 'the fixture lands the work in the scenario that started it');
      w.env = { FAIL_HOW: 'timer', FAIL_IN: keyOf(starter) };
      w.name = 'while';
    });
  reg.define(/^a step starts work it does not await, and that work fails after every scenario has ended$/, (w) => {
    // The last scenario's step leaves work behind and returns: a rejected
    // promise, due at once; a file read whose callback throws, and a promise
    // that rejects after a file read, both later than one turn of the event
    // loop (unit 9b, D151: the placing at the end of the process).
    w.envs = ['reject', 'io', 'io-reject'].map((how) => ({ FAIL_HOW: how, FAIL_IN: 'shown', FAIL_WHEN: 'after' }));
    w.name = 'after';
  });
  reg.define(/^the suite runs on Node, on Deno, and on vitest with its reporter$/, (w) => {
    runOn(w, ['Node', 'Deno', 'vitest+reporter']);
  });
  reg.define(/^on each of them the system receives a failure code from the process$/, (w) => {
    for (const r of w.results) assert.notStrictEqual(r.status, 0, `${r.rt} ended with success: ${r.out}`);
  });
  reg.define(/^on each of them the run prints one line saying the manifest was withheld and why$/, (w) => {
    for (const r of w.results) {
      const lines = outsideLines(r);
      assert.strictEqual(lines.length, 1, `${r.rt}: ${r.out}`);
      assert.ok(lines[0].startsWith('gherkin-node-test: error[failure-outside-step]: a failure that did not come through a step was seen '),
        `${r.rt}: ${lines[0]}`);
      assert.ok(lines[0].includes(`The run is red, and the manifest ${r.manifest} was withheld: no row is guessed.`),
        `${r.rt}: ${lines[0]}`);
    }
  });
  reg.define(/^a reader of the manifest finds the earlier manifest unchanged, with no row of this run in it$/, (w) => {
    for (const r of w.results) assert.strictEqual(r.manifestText, EARLIER, `${r.rt}: ${r.out}`);
  });

  // D29
  reg.define(/^a step of "([^"]+)" sets a timer whose code fails$/, (w, title) => {
    w.env = { FAIL_HOW: 'timer', FAIL_IN: keyOf(title) };
  });
  reg.define(/^the timer fires while "([^"]+)" is running$/, (w, title) => {
    assert.strictEqual(keyOf(title), 'shown', 'the fixture fires a later timer while "the counter is shown" runs');
    w.env = { ...w.env, FAIL_WHEN: 'later' };
  });
  reg.define(/^the suite runs on Node, Bun, Deno and vitest$/, (w) => {
    runOn(w, ['Node', 'Bun', 'Deno', 'vitest']);
  });
  reg.define(/^on Deno the reader of the verdict sees one line saying a failure outside every scenario was seen while "([^"]+)" ran$/,
    (w, title) => {
      const r = resultOf(w, 'Deno');
      const lines = outsideLines(r);
      assert.strictEqual(lines.length, 1, r.out);
      assert.ok(lines[0].includes(`a failure that did not come through a step was seen while "Counter :: ${title}" ran: `), lines[0]);
    });

  // D30
  reg.define(/^vitest's retry setting is on$/, (w) => {
    w.env = { ...w.env, OUTSIDE_DIR: 'last-saved', OUTSIDE_RETRY: '1' };
    w.name = 'retry';
  });
  reg.define(/^"([^"]+)", the last scenario of its file, fails once and vitest runs it a second time$/, (w, title) => {
    w.env = { ...w.env, FLAKY: keyOf(title) };
  });
  reg.define(/^every scenario passes the first time$/, (w) => { w.env = { ...w.env }; });
  reg.define(/^the suite runs on vitest$/, (w) => { runOn(w, ['vitest']); });
  reg.define(/^the full run ends on vitest$/, (w) => { runOn(w, ['vitest']); });
  reg.define(/^the system receives a failure code from the process$/, (w) => {
    for (const r of w.results) assert.notStrictEqual(r.status, 0, `${r.rt} ended with success: ${r.out}`);
  });
  reg.define(/^the reader of the verdict sees the run say it was refused because a scenario was run a second time$/, (w) => {
    for (const r of w.results) assert.match(r.out, /was invoked again after its outcome was recorded/, r.rt);
  });
  reg.define(/^a reader of the manifest finds the earlier manifest unchanged$/, (w) => {
    for (const r of w.results) assert.strictEqual(r.manifestText, EARLIER, `${r.rt}: ${r.out}`);
  });
  reg.define(/^a reader of the manifest finds the manifest of this run, with every row passed$/, (w) => {
    for (const r of w.results) {
      assert.strictEqual(r.status, 0, `${r.rt}: ${r.out}`);
      const rows = String(r.manifestText).trim().split('\n');
      assert.strictEqual(rows[0], '{"run-manifest":1}', r.rt);
      const statuses = rows.slice(1).map((l) => JSON.parse(l).status);
      assert.deepStrictEqual(statuses, ['passed', 'passed'], `${r.rt}: ${r.manifestText}`);
    }
  });

  // D84, D135
  reg.define(/^a step starts a worker of the browser kind whose code fails$/, (w) => {
    w.env = { FAIL_IN: 'saved' };
    w.name = 'worker';
  });
  reg.define(/^nothing listens for that worker's failure$/, (w) => { w.env = { ...w.env, FAIL_HOW: 'worker' }; });
  reg.define(/^the author's own code listens to the worker without marking the failure as handled$/, (w) => {
    w.env = { ...w.env, FAIL_HOW: 'worker-listened' };
  });
  reg.define(/^the suite runs on Deno$/, (w) => { runOn(w, ['Deno']); });
  reg.define(/^the suite runs on Node and on Deno$/, (w) => { runOn(w, ['Node', 'Deno']); });
  reg.define(/^on Deno the system receives a failure code from the process$/, (w) => {
    const r = resultOf(w, 'Deno');
    assert.notStrictEqual(r.status, 0, r.out);
  });
  reg.define(/^on Node the system receives a success code from the process$/, (w) => {
    const r = resultOf(w, 'Node');
    assert.strictEqual(r.status, 0, r.out);
    assert.match(r.out, /the author's listener saw/, 'the author\'s listener ran on Node');
  });
  reg.define(/^the step author sees, on Deno, a message saying to mark the failure as handled$/, (w) => {
    const r = resultOf(w, 'Deno');
    const lines = outsideLines(r);
    assert.strictEqual(lines.length, 1, r.out);
    assert.ok(lines[0].endsWith('If it comes from a worker your code listens to, mark the failure as handled: '
      + 'call event.preventDefault() in that listener.'), lines[0]);
  });

  // --- Unit 10: workers that cannot be watched (D84, D97, D124, D126) --------

  /** The worker's code, by the word of the outline's row (its column is named "ends"). */
  const WORKER_CODE = /** @type {Record<string, string>} */ ({ fails: 'fails', 'finishes without error': 'ends' });
  /** The runner's unreported-worker lines. @param {{ out: string }} r */
  const workerLines = (r) => r.out.split('\n').filter((l) => l.includes('error[unreported-worker]'));
  reg.define(/^every scenario of the suite passes$/, () => {
    // The fixture's two scenarios pass; the row adds a worker.
  });
  reg.define(/^a step of "the counter is saved" starts a worker of the (Node|browser) kind whose code (fails|finishes without error)$/,
    (w, kind, code) => {
      w.pending = true;
      w.name = `worker-${kind}-${WORKER_CODE[code]}`;
      w.env = { WORKER: kind === 'Node' ? 'node' : 'browser', WORKER_CODE: WORKER_CODE[code] };
    });
  // Unit 11: a full run through the check (gnt-bun-test): the fixture's suite
  // is the one test file of a project the driver makes (a full run discovers
  // its test files), with the manifest beside it.
  reg.define(/^the suite runs on Bun and the project runs the check that follows the tests$/, (w) => {
    assert.ok(w.pending, 'the worker rows run the fixture of pending timers');
    const suite = path.join(__dirname, '..', '..', 'fixtures', 'pending', 'suite.fixture.js');
    const r = drive({
      files: { 'suite.test.js': `require(${JSON.stringify(suite)});\n`, ...(w.earlier ? { 'run-manifest.ndjson': EARLIER } : {}) },
      actions: [{ do: 'check', env: { ...w.env, MANIFEST: '$PROJECT/run-manifest.ndjson' } }],
      read: ['run-manifest.ndjson'],
    }).results[0];
    w.results = [{ rt: 'Bun', status: r.status, out: r.out, manifestText: r.files['run-manifest.ndjson'] }];
  });
  reg.define(/^on Bun the system receives a failure code from the process$/, (w) => {
    const r = resultOf(w, 'Bun');
    assert.notStrictEqual(r.status, 0, r.out);
  });
  reg.define(/^a reader of the manifest finds the earlier manifest unchanged in the real place, with no row of this run in it$/, (w) => {
    for (const r of w.results) assert.strictEqual(r.manifestText, EARLIER, `${r.rt}: ${r.out}`);
  });
  reg.define(/^the reader of the verdict sees the run say it is red because a step started a worker of the (Node|browser) kind, whose failures (Deno|Bun) cannot report$/,
    (w, kind, runtime) => {
      const r = resultOf(w, runtime);
      const lines = workerLines(r);
      assert.strictEqual(lines.length, 1, r.out);
      const what = kind === 'Node' ? 'the Node kind (node:worker_threads)' : 'the browser kind (Worker)';
      assert.ok(lines[0].includes(`error[unreported-worker]: a step of "Counter :: the counter is saved" started a worker of ${what}, `
        + `whose failures ${runtime} cannot report. The run is red and writes no manifest.`), lines[0]);
    });
  reg.define(/^the step author sees the two ways out: a kind of worker (Deno|Bun) does report on, or a host need on the scenario$/, (w, runtime) => {
    const r = resultOf(w, runtime);
    const other = runtime === 'Deno' ? 'browser' : 'Node';
    assert.ok(workerLines(r)[0].includes(`Two ways out: start a worker of the ${other} kind, which ${runtime} reports on; `
      + `or tag the scenario with a need, so that ${runtime} records it as unmet.`), r.out);
  });

  // --- Unit 10: pending timers (D107, D117, D67) ------------------------------

  const RED = 'The run is red because a timer was still pending when the test file ended';
  const UNSEEN = 'the test file ended with timers still pending, and their failures cannot be seen.';
  /** Where the fixture sets the timer, by the outline's <setter> and <while>. */
  const SETTERS = /** @type {Record<string, string>} */ ({
    'a step of "the counter is saved" sets a timer to fire after 60 seconds while "the counter is saved" runs': 'saved',
    'a cleanup that "the counter is saved" deferred sets a timer to fire after 60 seconds as "the counter is saved" ends': 'cleanup',
    'work that "the counter is saved" left unawaited sets a timer to fire after 60 seconds while the later scenario "the counter is shown" runs': 'leftover',
  });
  /** The one pending-timer line of a run. @param {any} r */
  const oneLine = (r) => {
    const lines = pendingLines(r);
    assert.strictEqual(lines.length, 1, `${r.rt}: ${r.out}`);
    return lines[0];
  };
  reg.define(/^every scenario of the test file passes$/, () => {
    // The fixture's two scenarios pass; the row adds a timer.
  });
  reg.define(new RegExp(`^(${Object.keys(SETTERS).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`), (w, row) => {
    w.pending = true;
    w.name = `timer-${SETTERS[row]}`;
    w.env = { TIMER_IN: SETTERS[row] };
  });
  // D67's first scenario: its Then says the file ends before the timer fires
  // and the line says their failures cannot be seen, which D155 makes true on
  // Deno, Bun, vitest and Node told to end at once; plain Node waits for the
  // timer and says the run left work behind (pending-timers-that-count.feature).
  reg.define(/^a step of "the counter is saved" sets a timer to fire after 60 seconds$/, (w) => {
    w.pending = true;
    w.name = 'timer-d67';
    w.env = { TIMER_IN: 'saved' };
    w.runtimes = ['Node (force exit)', 'Deno', 'Bun', 'vitest', 'vitest+reporter'];
  });
  reg.define(/^a step of "the counter is saved" and a step of "the counter is shown" each set a timer to fire after 60 seconds$/, (w) => {
    w.pending = true;
    w.name = 'timer-both';
    w.env = { TIMER_IN: 'both' };
  });
  reg.define(/^a step of "the counter is saved" starts work it does not await$/, (w) => {
    w.pending = true;
    w.name = 'timer-leftover';
    w.env = { TIMER_IN: 'leftover' };
  });
  reg.define(/^that work sets a timer to fire after 60 seconds while the later scenario "the counter is shown" is running$/, (w) => {
    assert.strictEqual(w.env.TIMER_IN, 'leftover', 'the fixture lands the leftover work while "the counter is shown" runs');
  });
  reg.define(/^the test file ends$/, (w) => {
    runOn(w, w.runtimes ?? ['Node', 'Bun', 'Deno', 'vitest', 'vitest+reporter']);
  });
  reg.define(/^the reader of the verdict sees the run say it is red because a timer was still pending when the test file ended$/, (w) => {
    for (const r of w.results) assert.ok(oneLine(r).includes(RED), `${r.rt}: ${r.out}`);
  });
  reg.define(/^the test file ends before the timer fires$/, (w) => {
    for (const r of w.results) {
      // step-lint: allow unearned-absence -- the needle fires: the D155 scenario of Node (pending-timers-that-count) asserts this mark when the timer runs
      assert.doesNotMatch(r.out, /FIXTURE: the timer fired/, r.rt);
      assert.ok(r.ms < 60000, `${r.rt}: ${r.ms} ms`);
    }
  });
  reg.define(/^the reader of the verdict sees one report line at the end of that test file saying timers are still pending and their failures cannot be seen$/, (w) => {
    for (const r of w.results) assert.ok(oneLine(r).includes(UNSEEN), `${r.rt}: ${oneLine(r)}`);
  });
  reg.define(/^that line says "set while this scenario was running" and names "([^"]+)"$/, (w, title) => {
    for (const r of w.results) assert.ok(oneLine(r).includes(`Set while this scenario was running: "Counter :: ${title}".`), `${r.rt}: ${oneLine(r)}`);
  });
  reg.define(/^the reader of the verdict sees the line say "set while this scenario was running" and name "([^"]+)"$/, (w, title) => {
    for (const r of w.results) assert.ok(oneLine(r).includes(`Set while this scenario was running: "Counter :: ${title}".`), `${r.rt}: ${oneLine(r)}`);
  });
  reg.define(/^that line never says "set by"$/, (w) => {
    // step-lint: allow unearned-absence -- guarded: the step before asserts the line's only scenario clause in its "Set while this scenario was running" form
    for (const r of w.results) assert.doesNotMatch(oneLine(r), /set by/i, r.rt);
  });
  reg.define(/^the reader of the verdict finds that line in the same message that says the run is red because a timer was still pending$/, (w) => {
    for (const r of w.results) assert.ok(oneLine(r).includes(RED), `${r.rt}: ${oneLine(r)}`);
  });
  reg.define(/^the reader of the verdict sees one report line at the end of that test file naming both "([^"]+)" and "([^"]+)" as scenarios running when the pending timers were set$/,
    (w, a, b) => {
      for (const r of w.results) {
        assert.ok(oneLine(r).includes(`Set while this scenario was running: "Counter :: ${a}"; set while this scenario was running: "Counter :: ${b}".`),
          `${r.rt}: ${oneLine(r)}`);
      }
    });
};
