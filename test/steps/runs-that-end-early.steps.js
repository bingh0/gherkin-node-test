// @ts-check
'use strict';
// Steps for scope/0.13/features/runs-that-end-early.feature: the JavaScript
// runner's half (D17, D18, D57). Each scenario spawns a real process of every
// native runtime (Node, Bun, Deno; vitest too where the scenario is about a
// process that ends by itself) over the suite of fixtures/early-exit/, which
// reads what it does from its environment. The Rust runner's scenarios (D18's
// "In the Rust runner ...", D20, D59, D103) are the Rust build's and stay in
// the debt register by title.
//
// "The system receives a code" is read from the status the spawned process
// returns; "the reader of the verdict sees" is read from its output.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { run, ROOT, MANIFEST_DIR } = require('../../fixtures/early-exit/spawn');
const { checkFixture } = require('../../fixtures/bun-check/client');

/** The fixture's scenario keys, by the title the feature writes. */
const KEY = { 'the counter is set': 'set', 'the counter is saved': 'saved', 'the counter is shown': 'shown' };
/** @param {string} title */
function keyOf(title) {
  const key = /** @type {Record<string, string>} */ (KEY)[title];
  assert.ok(key, `the fixture has no scenario "${title}"`);
  return key;
}

/**
 * Run the suite on every runtime the scenario names and keep each result.
 * @param {any} w
 */
function runAll(w) {
  /** @type {string[]} */
  const runtimes = ['Node', 'Bun', 'Deno'];
  // Node's test harness reports a child's code 3 as 1: where the code itself is
  // read, the test file runs directly.
  if (w.exactCode) runtimes[0] = 'Node (direct)';
  if (w.withVitest) runtimes.push('vitest');
  const dir = path.join(ROOT, MANIFEST_DIR, `steps-${process.pid}`);
  try {
    // One manifest file per runtime (second read, 7.2): a runtime that placed none must not
    // be hidden by the file another runtime left.
    w.results = runtimes.map((rt) => {
      /** @type {Record<string, string>} */
      const env = { ...w.env };
      /** @type {string | null} */
      let file = null;
      // DECIDED IN THE BUILD (unit 11, D82, D109): on Bun no manifest is ever
      // in its real place before the check that follows the tests, and an end
      // hook that ends the process stops Bun before it writes the report the
      // check reads (measured), so with a manifest that run is red (D134; see
      // test/early-exit.test.js). The Given "any manifest the project asked
      // for is already in its real place" holds on Bun only for a project that
      // asked for none, which is how the Bun row runs. A question for the owner.
      if (w.manifest && rt !== 'Bun') {
        fs.mkdirSync(dir, { recursive: true });
        file = path.join(dir, `${rt.replace(/\W+/g, '-')}.ndjson`);
        env.MANIFEST = path.relative(ROOT, file);
      }
      const r = run(rt, env);
      return { rt, ...r, manifestText: file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null };
    });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** The lines of the runner about an early exit, per runtime. @param {{ out: string }} r */
const earlyLines = (r) => r.out.split('\n').filter((l) => l.includes('error[early-exit]')).map((l) => l.trim());

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  reg.define(/^a suite of 3 scenarios that all pass$/, (w) => { w.env = {}; });
  reg.define(/^a suite of 3 scenarios of which "([^"]+)" fails$/, (w, title) => { w.env = { FAIL_IN: keyOf(title) }; });
  reg.define(/^a suite of 3 scenarios for the JavaScript runner in which a step of "([^"]+)" ends the process with the success code 0$/,
    (w, title) => { w.env = { EXIT_IN: keyOf(title), EXIT_CODE: '0' }; });
  reg.define(/^a suite in which "([^"]+)" fails and a step of the later scenario "([^"]+)" then ends the process with the success code 0$/,
    (w, failing, later) => { w.env = { FAIL_IN: keyOf(failing), EXIT_IN: keyOf(later), EXIT_CODE: '0' }; });
  reg.define(/^a suite in which a step ends the process with the failure code 3$/, (w) => {
    w.env = { EXIT_IN: 'saved', EXIT_CODE: '3' };
    w.exactCode = true;
  });
  // D175 (unit 33): the exit is made by a hook of the test file that runs after each test, in no scenario's life.
  reg.define(/^a suite of 3 scenarios in which the test file's own code ends the process with the success code 0 after "([^"]+)" has passed and before the others have run$/,
    (w, title) => { w.env = { EXIT_AFTER: keyOf(title), EXIT_CODE: '0' }; });
  reg.define(/^any manifest the project asked for is already in its real place$/, (w) => {
    // The suite asks for a manifest. Where the end hook calls exit, the runner
    // places it from that call (D151, Node and Deno); the Then lines read it in place.
    w.manifest = true;
  });
  // D177 (unit 36): the fixture asks for a manifest only where MANIFEST is set.
  reg.define(/^the project asked for no manifest$/, (w) => { w.manifest = false; delete w.env.MANIFEST; });
  reg.define(/^the reader of the verdict sees the check say that this run wrote no report$/, (w) => {
    for (const r of w.results) {
      assert.match(r.out, /^gherkin-node-test: error\[bun-report-missing\]: this run wrote no report at /m, `${r.rt}: ${r.out}`);
    }
  });
  reg.define(/^the user's own end hook ends the process with the success code 0 after the last scenario$/, (w) => {
    w.env = { ...w.env, END_HOOK: '0' };
  });

  reg.define(/^every scenario reaches its end and the process then ends by itself$/, (w) => {
    w.withVitest = true;
    runAll(w);
  });
  reg.define(/^the suite runs$/, (w) => { runAll(w); });
  reg.define(/^the suite runs in either runner$/, (w) => { runAll(w); });
  // D175: one row for each runtime on which the run is judged (D153): Node (its flags say whether the run was selected)
  // and Bun through the check (its mark says so). Deno and Bun without the check are not judged: their rows are the
  // declared gaps "exit before the end" of test/gaps-deno.test.js and test/gaps-bun.test.js.
  reg.define(/^the suite runs on Node$/, (w) => { w.results = [{ rt: 'Node', ...run('Node', w.env) }]; });
  reg.define(/^the suite runs on Bun and the project runs the check that follows the tests$/, (w) => {
    const viaCheck = checkFixture(path.join(ROOT, 'fixtures', 'early-exit', 'suite.fixture.js'), w.env, null);
    w.results = [{ rt: 'Bun through the check', status: viaCheck.status, out: viaCheck.out }];
  });

  reg.define(/^the system receives a success code from the process$/, (w) => {
    for (const r of w.results) assert.strictEqual(r.status, 0, `${r.rt}: ${r.out}`);
    if (w.manifest) {
      for (const r of w.results.filter((x) => x.rt !== 'Bun')) {
        assert.ok(r.manifestText !== null, `${r.rt}: the manifest the suite asked for is in its real place`);
        assert.strictEqual(r.manifestText.trim().split('\n').length, 4, `${r.rt}: the header and the three rows of the run`);
      }
    }
  });
  reg.define(/^the system receives a failure code from the process$/, (w) => {
    for (const r of w.results) assert.ok(r.status !== 0, `${r.rt} ended with success: ${r.out}`);
  });
  reg.define(/^the system receives code 3 from the process$/, (w) => {
    for (const r of w.results) {
      assert.strictEqual(r.status, 3, `${r.rt}: ${r.out}`);
      assert.deepStrictEqual(earlyLines(r), [], `${r.rt}: a failure code is not an early success exit`); // second read, 7.4
    }
  });
  reg.define(/^the reader of the verdict sees one line saying the process ended early$/, (w) => {
    for (const r of w.results) {
      assert.strictEqual(earlyLines(r).length, 1, `${r.rt}: ${r.out}`);
      // the whole sentence, with its fix (second read, 7.4)
      assert.match(earlyLines(r)[0], /^gherkin-node-test: error\[early-exit\]: the process ended early, with code 0, (while the scenario "[^"\n]+" was running\. The run is red\. Remove the exit call, or let the step fail|after the scenario "[^"\n]+" had failed\. The run is red\. Remove the exit call)\.$/, r.rt);
    }
  });
  reg.define(/^the reader of the verdict sees one line saying the process ended early, before every scenario had run$/, (w) => {
    for (const r of w.results) {
      assert.deepStrictEqual(earlyLines(r), ['gherkin-node-test: error[early-exit]: the process ended early, with code 0, before every scenario had run. '
        + 'The run is red. Remove the exit call.'], `${r.rt}: ${r.out}`);
    }
  });
  reg.define(/^that line names the scenario "([^"]+)"$/, (w, title) => {
    for (const r of w.results) {
      assert.ok(earlyLines(r)[0].includes(`while the scenario "Counter :: ${title}" was running.`), `${r.rt}: ${earlyLines(r)[0]}`);
    }
  });
  reg.define(/^the reader of the verdict sees no line about the exit$/, (w) => {
    for (const r of w.results) assert.deepStrictEqual(earlyLines(r), [], `${r.rt}: ${r.out}`);
  });
};
