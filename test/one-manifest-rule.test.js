// @ts-check
'use strict';
// test/one-manifest-rule.test.js -- one manifest rule on every runtime (unit
// 29, step c; the owner's ruling of 2026-12-06: the runtimes are brought as
// close as they can be, and Bun takes the rule Node and Deno have).
//
// A refusal withholds a call's manifest when a registry of that call raised it,
// or when none did and it was carried from a worker while no scenario was
// alive (D152). A refusal that a registry of no call of the manifest raised (a
// step's own registry, fed what the runner must refuse, its refusal caught and
// shown by a stub run of the step) does not. Each row is a small project made
// from code (fixtures/needs/spawn.js): Bun runs through the check as a full
// run (no path, no filter: fixtures/bun-check/), Node and Deno with their own
// test runners, vitest with and without the reporter. Every project is seeded
// with an earlier manifest, so that "placed" is this run's account and
// "withheld" is the earlier one left byte for byte.
//
// The rows of "what still withholds" are each red when the rule is widened by
// one step (the hand-over of unit 29c gives the edit for each): on Bun the
// check would then get a pending file and judge Bun's report, so each row also
// asserts that the runner withheld (no pending file, no line of the check's
// own about Bun's report).
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { runCase, ROOT } = require('../fixtures/needs/spawn');

const INDEX = JSON.stringify(path.join(ROOT, 'index.js'));
const WORKER = JSON.stringify(path.join(ROOT, 'fixtures', 'pending', 'worker-refuses.js'));
const LIMIT = { timeout: 280000 };
const MANIFEST = 'run-manifest.ndjson';
const EARLIER = '{"run-manifest":1}\n{"file":"features/counter.feature","title":"an earlier account","status":"passed"}\n';
const STEP = 'a step raises and catches a refusal';
const FEATURE = `Feature: counter\n\n  Scenario: the step catches a refusal\n    Given ${STEP}\n`;
const STUB_FEATURE = 'Feature: inner\n\n  Scenario: inner\n    Given nothing\n';
/** This run's own account: its one scenario, passed. */
const THIS_RUN = '{"file":"features/counter.feature","title":"the step catches a refusal","status":"passed"}';

/** The runner, as the test file loads it: the vitest entry imports index.js as a module, and so must the step. @param {string} rt */
const gnt = (rt) => (rt.startsWith('vitest') ? `import gnt from ${INDEX};\n` : `const gnt = require(${INDEX});\n`);
/** A stub runner: it keeps each registered body, and runs none until asked. */
const STUB = 'const stub = () => { const bodies = []; const t = (title, fn) => { bodies.push(fn); }; '
  + 't.skip = () => {}; t.todo = () => {}; return { t, bodies }; };\n';
/** The step of a call: the code given runs in it. @param {string} body */
const call = (body) => `runFeatures('features', { counter: (reg) => {\n  reg.define(/^${STEP}$/, async () => {\n${body}\n  });\n} }, { manifest: ${JSON.stringify(MANIFEST)} });\n`;

/**
 * A step builds a registry of its own (a stub run's), feeds it a pattern the
 * runner refuses, catches the refusal, and lets the stub run's refused test
 * show it, as the contract's own steps do (test/steps/world.js, showRefusal).
 */
const ELSEWHERE = STUB + call(`    const { t, bodies } = stub();
    let refused = null;
    try { gnt.bindRunner(t).runFeatures('stub', { inner: (r) => { r.define(/nothing/, () => {}); } }); } catch (e) { refused = e; }
    if (!/error\\[whole-sentence\\]/.test(String(refused && refused.message))) throw new Error('no refusal: ' + refused);
    let shown = null;
    try { await bodies[0](); } catch (e) { shown = e; }
    if (shown !== refused) throw new Error('the stub run did not show the refusal');`);

/** A step feeds a registry of no call a pattern the runner refuses and catches the refusal; nothing shows it. */
const CAUGHT = call(`    try { new gnt.StepRegistry().define(/nothing/, () => {}); } catch { console.log('gnt-case: the step caught the refusal'); }`);

/** A step defines on its own call's registry, too late, and catches the refusal (D21, D14). */
const LATE = call("    try { reg.define(/^too late$/, () => {}); } catch { console.log('gnt-case: the step caught the refusal'); }");

/** The same, and the step lets a stub run show the refusal, so no guard of the runner prints it (D134's line). */
const LATE_SHOWN = STUB + call(`    let refused = null;
    try { reg.define(/^too late$/, () => {}); } catch (e) { refused = e; }
    const { t, bodies } = stub();
    try { gnt.bindRunner(t).runFeatures('stub', { inner: () => { throw refused; } }); } catch { /* the stub call raised it on */ }
    try { await bodies[0](); } catch { /* shown */ }
    console.log('gnt-case: the stub run showed the refusal');`);

/** The call's registry has its lookup replaced, so that its scenario meets a handler define never read: refused at the step (D11). */
const LOOKUP = `runFeatures('features', { counter: (reg) => {
  reg.define(/^${STEP}$/, () => {});
  const lookup = reg.find.bind(reg);
  reg.find = (text) => { const found = lookup(text); return found && { ...found, fn: Math.max }; };
} }, { manifest: ${JSON.stringify(MANIFEST)} });\n`;

/**
 * A refusal no registry raised: a worker the first scenario's step starts and
 * does not await raises one and catches it (fixtures/pending/worker-refuses.js);
 * it is carried to this process while an end hook of each test (the test
 * file's own `afterEach`) waits for the worker to end, after the first
 * scenario's life and before the second's, when no scenario is alive. The
 * call's manifest is judged at its last scenario, after it.
 */
const UNOWNED_FEATURE = `Feature: counter\n\n  Scenario: the worker is started\n    Given a step starts a worker it does not await\n\n  Scenario: the last scenario\n    Given ${STEP}\n`;
const UNOWNED = `const { Worker } = require('node:worker_threads');
require(process.versions.bun ? 'bun:test' : 'node:test').afterEach(() => new Promise((resolve) => {
  const w = globalThis.refusingWorker;
  globalThis.refusingWorker = undefined;
  if (w) w.on('exit', () => resolve(undefined)); else resolve(undefined);
}));
runFeatures('features', { counter: (reg) => {
  reg.define(/^a step starts a worker it does not await$/, () => {
    process.env.WORKER_CATCH = '1';
    process.env.WORKER_REFUSE_DELAY = '50';
    globalThis.refusingWorker = new Worker(${WORKER});
  });
  reg.define(/^${STEP}$/, () => {});
} }, { manifest: ${JSON.stringify(MANIFEST)} });\n`;

/** @param {string} rt @param {string} body @param {Record<string, any>} [more] */
function run(rt, body, more = {}) {
  return runCase(/** @type {any} */ (rt === 'vitest+reporter' ? 'vitest' : rt), {
    features: { 'counter.feature': FEATURE },
    files: { [MANIFEST]: EARLIER, 'stub/inner.feature': STUB_FEATURE },
    body: gnt(rt) + body, read: [MANIFEST, `${MANIFEST}.pending`], noReporter: rt === 'vitest', ...more,
  });
}

/** The lines of the check's own that judge Bun's report or a missing pending file: none when the runner withheld. @param {string} out */
const checkLines = (out) => out.split('\n').filter((l) => /error\[(bun-[a-z-]+|unplaced-manifest)\]/.test(l));

// --- 1. A refusal of a registry that is not the call's: the manifest is placed on every runtime --------------------

for (const rt of ['Bun', 'Node', 'Deno']) {
  test(`${rt}: a step raises a refusal on a registry of its own, a stub run shows it, the step catches it: green, this run's manifest placed`, LIMIT, () => {
    const r = run(rt, ELSEWHERE);
    assert.strictEqual(r.status, 0, r.out);
    assert.match(String(r.read[MANIFEST]), new RegExp(THIS_RUN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), r.out);
    assert.doesNotMatch(r.out, /gherkin-node-test: /, r.out);
  });
}

// --- 5. vitest: the end-of-file placing asks the same question; the reporter judges the whole run (D152) ------------

test('vitest without the reporter: the same project is green and its manifest is placed at the end of the file, as on Node', LIMIT, () => {
  const r = run('vitest', ELSEWHERE);
  assert.strictEqual(r.status, 0, r.out);
  assert.ok(String(r.read[MANIFEST]).includes(THIS_RUN), r.out);
});

// Unit 29e (the owner's word of 2026-12-07): under the reporter the whole call's recorder is given the call's
// registries, so it asks the same question and hands over its part; the reporter places this run's manifest, as on
// Node. Before, the call kept the older window, handed over no part, and the run ended green, no manifest, no line.
test('vitest with the reporter: the same project is green and this run\'s manifest is placed, as on Node', LIMIT, () => {
  const r = run('vitest+reporter', ELSEWHERE);
  assert.strictEqual(r.status, 0, r.out);
  assert.ok(String(r.read[MANIFEST]).includes(THIS_RUN), r.out);
  assert.strictEqual(r.read[`${MANIFEST}.pending`], null, r.out);
  assert.doesNotMatch(r.out, /gherkin-node-test: /, r.out);
});

/**
 * A late definition on a foreign registry, shown by a stub run (the first review of unit 29c, F1, `foreignLateShown`):
 * a first stub call's registry is kept; a second stub call's definer defines on it after the first call froze it. The
 * refusal is the second stub call's at load (its own `refused:` test, run here, shows it); its owner is the first stub
 * call's registry, which is no registry of the call of the manifest.
 */
const FOREIGN_LATE_SHOWN = STUB + call(`    const first = stub();
    let kept = null;
    gnt.bindRunner(first.t).runFeatures('stub', { inner: (r) => { kept = r; r.define(/^nothing$/, () => {}); } });
    const second = stub();
    let refused = null;
    try { gnt.bindRunner(second.t).runFeatures('stub', { inner: () => { kept.define(/^too late$/, () => {}); } }); } catch (e) { refused = e; }
    if (!/error\\[late-definition\\]/.test(String(refused && refused.message))) throw new Error('no refusal: ' + refused);
    let shown = null;
    try { await second.bodies[0](); } catch (e) { shown = e; }
    if (shown !== refused) throw new Error('the stub run did not show the refusal');`);

for (const rt of ['vitest+reporter', 'Node']) {
  test(`${rt}: a late definition on a frozen registry of another call, shown by a stub run, the step catching it: green, this run's manifest placed`, LIMIT, () => {
    const r = run(rt, FOREIGN_LATE_SHOWN);
    assert.strictEqual(r.status, 0, r.out);
    assert.ok(String(r.read[MANIFEST]).includes(THIS_RUN), r.out);
    assert.doesNotMatch(r.out, /gherkin-node-test: /, r.out);
  });
}

// --- Unit 29e, 3: what still withholds, or still says so, under the reporter ----------------------------------------

// A lookup refusal in a scenario of the call: the call's own registry raised it, so its part is withheld. The
// scenario's test fails (the run is red), and the reporter places nothing: the earlier manifest stays.
test('vitest with the reporter: a scenario of the call meets a lookup refusal of its registry: red, the refusal\'s line, the earlier manifest unchanged', LIMIT, () => {
  const r = run('vitest+reporter', LOOKUP);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /error\[unreadable-handler\]: the handler of /, r.out);
  assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
});

// The call's own registry, a late definition shown by a stub run and caught: withheld, green, no line, exactly as on
// Node and Deno (the case the task of unit 29e leaves as it is; see the rows of section 6).
test('vitest with the reporter, as on Node (a question for the owner): a refusal of the call that a stub run showed, the step catching it: green, no line, the earlier manifest unchanged', LIMIT, () => {
  const r = run('vitest+reporter', LATE_SHOWN);
  assert.strictEqual(r.status, 0, r.out);
  assert.ok(r.out.includes('gnt-case: the stub run showed the refusal'), r.out);
  assert.doesNotMatch(r.out, /gherkin-node-test: /, r.out);
  assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
});

// D134 under the reporter: the part the call now hands over is named by `unplaced-manifest` when something ends the
// process with 0 before the reporter judged the run (as test/outside.test.js does for a call with no refusal). The
// reporter of this project is the runner's, its end replaced by an exit with 0 (exit-zero.reporter.mjs, in one).
const EXIT_ZERO_REPORTER = `import Reporter from ${JSON.stringify(path.join(ROOT, 'vitest-reporter.mjs'))};
export default class ExitZeroFirst extends Reporter { onTestRunEnd() { process.exit(0); } }
`;
test('vitest with the reporter: the same project, the process ended with 0 before the reporter judged the run: red, one unplaced-manifest line, the earlier manifest unchanged', LIMIT, () => {
  const r = run('vitest+reporter', ELSEWHERE, { files: { [MANIFEST]: EARLIER, 'stub/inner.feature': STUB_FEATURE, 'exit-zero.reporter.mjs': EXIT_ZERO_REPORTER }, reporter: 'exit-zero.reporter.mjs' });
  assert.notStrictEqual(r.status, 0, r.out);
  const lines = r.out.split('\n').filter((l) => l.includes('gherkin-node-test: '));
  assert.strictEqual(lines.length, 1, r.out);
  assert.ok(lines[0].includes(`error[unplaced-manifest]: the run ended before its manifest ${MANIFEST} was placed`), lines[0]);
  assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
});

// Shards (two test files, one feature file each): a shard's recorder is not given registries (unit 29e changes only
// the whole call's). A shard whose own call raised a refusal withholds its part, and on a full run the reporter
// places no manifest of the directory and says why. A shard keeps the older window: a refusal a registry of no call
// raised withholds its part too (as it is, a difference from a whole call; a question for the owner).
const OTHER_FEATURE = 'Feature: other\n\n  Scenario: the other passes\n    Given ok\n';
/** @param {string} body the code of the first shard's step */
const shards = (body) => runCase('vitest', {
  features: { 'counter.feature': FEATURE, 'other.feature': OTHER_FEATURE },
  files: { [MANIFEST]: EARLIER, 'stub/inner.feature': STUB_FEATURE },
  entries: {
    counter: gnt('vitest') + body.replace("{ manifest: ", "{ only: ['counter'], manifest: "),
    other: gnt('vitest') + `runFeatures('features', { other: (reg) => { reg.define(/^ok$/, () => {}); } }, { only: ['other'], manifest: ${JSON.stringify(MANIFEST)} });\n`,
  },
  body: '', read: [MANIFEST, `${MANIFEST}.pending`],
});
const NO_PART = /features: no manifest part for "counter" on a full run/;

// The refusal is the shard's own call's (a late definition), shown by a stub run and caught, so no guard of the
// runner turns the run red and the run stays full: the reporter's own line says the part is missing. (A refusal no
// test showed has its guard, an unhandled error under vitest: that run is not full, and its line is the refusal's.)
test('vitest with the reporter, shards: a shard whose step catches a refusal of its own call that a stub run showed: red, the directory\'s manifest unplaced and said why', LIMIT, () => {
  const r = shards(LATE_SHOWN);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.ok(r.out.includes('gnt-case: the stub run showed the refusal'), r.out);
  assert.match(r.out, NO_PART, r.out);
  assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
});

test('vitest with the reporter, shards, as it is (a question for the owner): a shard whose step catches a refusal a stub run showed: red, the directory\'s manifest unplaced and said why', LIMIT, () => {
  const r = shards(ELSEWHERE);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, NO_PART, r.out);
  assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
});

// Unit 29e, 4: the danger under the reporter, a run red before the change and green after. A refusal of a registry
// of no call that nothing showed keeps its guard (an unhandled error under vitest), and a run with an unhandled error
// places no whole call's manifest; one the step does not catch fails its scenario. Both stay red.
const UNCAUGHT = call('    new gnt.StepRegistry().define(/nothing/, () => {});');

test('vitest with the reporter: a step feeds a registry of no call a refused pattern and catches the refusal, nothing showing it: red, the refusal\'s line, the earlier manifest unchanged', LIMIT, () => {
  const r = run('vitest+reporter', CAUGHT);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /gherkin-node-test: run\.entry\.mjs:\d+: error\[whole-sentence\]: the pattern \/nothing\/ /, r.out);
  assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
});

test('vitest with the reporter: the same refusal, not caught: red, the refusal\'s line', LIMIT, () => {
  const r = run('vitest+reporter', UNCAUGHT);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /error\[whole-sentence\]: the pattern \/nothing\/ /, r.out);
});

// --- 3. What still withholds on Bun, and the same fixture on Node -----------------------------------------------------

for (const rt of ['Bun', 'Node']) {
  test(`${rt}: a step of the call defines too late on the call's own registry and catches the refusal: red, the refusal's line, the earlier manifest unchanged`, LIMIT, () => {
    const r = run(rt, LATE);
    assert.notStrictEqual(r.status, 0, r.out);
    assert.match(r.out, /error\[late-definition\]: \/\^too late\$\/ is defined after/, r.out);
    assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
    assert.strictEqual(r.read[`${MANIFEST}.pending`], null, r.out);
    assert.deepStrictEqual(checkLines(r.out), [], r.out);
  });

  test(`${rt}: a scenario of the call meets a lookup refusal of its registry: red, the refusal's line, the earlier manifest unchanged`, LIMIT, () => {
    const r = run(rt, LOOKUP);
    assert.notStrictEqual(r.status, 0, r.out);
    assert.match(r.out, /error\[unreadable-handler\]: the handler of /, r.out);
    assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
    assert.strictEqual(r.read[`${MANIFEST}.pending`], null, r.out);
    assert.deepStrictEqual(checkLines(r.out), [], r.out);
  });

  test(`${rt}: a refusal no registry raised, carried from a worker while no scenario was alive: red, the refusal's line, the earlier manifest unchanged`, LIMIT, () => {
    const r = run(rt, UNOWNED, { features: { 'counter.feature': UNOWNED_FEATURE } });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.match(r.out, /worker-refuses\.js:\d+: error\[stateful-flag\]: /, r.out);
    assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
    assert.strictEqual(r.read[`${MANIFEST}.pending`], null, r.out);
    assert.deepStrictEqual(checkLines(r.out), [], r.out);
  });
}

// --- 4. The danger: a run red on Bun before only because its manifest was withheld. A refusal of a registry of no
// call, caught and shown by nothing: its own guard keeps the run red; on Bun the check then places nothing (Bun's
// code is explained by no pending file), on Node the manifest answers for its call (D152) and is placed on the red run.

test('Bun: a step feeds a registry of no call a refused pattern and catches the refusal, nothing showing it: red, the refusal\'s line; the check places nothing', LIMIT, () => {
  const r = run('Bun', CAUGHT);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /gherkin-node-test: run\.test\.js:\d+: error\[whole-sentence\]: the pattern \/nothing\/ /, r.out);
  assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
  // The runner wrote its pending file (the refusal is not the call's); Bun's code, from the refusal's guard, is
  // explained by no pending file, so the check withholds.
  assert.ok(String(r.read[`${MANIFEST}.pending`]).includes(THIS_RUN), r.out);
  assert.deepStrictEqual(checkLines(r.out).map((l) => (l.match(/error\[([a-z-]+)\]/) || [])[1]), ['bun-exit-disagrees'], r.out);
});

test('Node, as it is (D152): the same project is red with the refusal\'s line, and the manifest, which answers for its own call, is placed', LIMIT, () => {
  const r = run('Node', CAUGHT);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /gherkin-node-test: run\.entry\.js:\d+: error\[whole-sentence\]: the pattern \/nothing\/ /, r.out);
  assert.ok(String(r.read[MANIFEST]).includes(THIS_RUN), r.out);
});

// --- 6. A red run says why (D134): the path that withheld with no line -------------------------------------------------

const WITHHELD_LINE = `gherkin-node-test: the manifest ${MANIFEST} was withheld: a refusal of this runFeatures call was raised during its run, `
  + 'and no failing scenario or check of this call had shown it when the manifest was judged: ';

test('Bun: a refusal of the call that a stub run of its step showed, the step catching it: red, one line says the manifest was withheld and why', LIMIT, () => {
  const r = run('Bun', LATE_SHOWN);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.ok(r.out.includes('gnt-case: the stub run showed the refusal'), r.out);
  const lines = r.out.split('\n').filter((l) => l.includes('gherkin-node-test: '));
  assert.strictEqual(lines.length, 1, r.out);
  assert.ok(lines[0].startsWith(WITHHELD_LINE), lines[0]);
  assert.match(lines[0], /error\[late-definition\]: \/\^too late\$\/ is defined after .* The run is red: let the test that shows the refusal fail\.$/, lines[0]);
  assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
});

// A DIFFERENCE, for the owner (hand-over of unit 29c, "Questions for the owner"): on Node and Deno the same project
// ends green, its manifest withheld and nothing said. Pinned as it is; this unit does not change Node (its task).
for (const rt of ['Node', 'Deno']) {
  test(`${rt}, as it is (a question for the owner): the same project ends green with no line, the earlier manifest unchanged`, LIMIT, () => {
    const r = run(rt, LATE_SHOWN);
    assert.strictEqual(r.status, 0, r.out);
    assert.doesNotMatch(r.out, /gherkin-node-test: /, r.out);
    assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
  });
}

// --- 7. The settle turn (the first review of unit 29c, F2): a refusal of the call that lands after the last outcome,
// in the turn the placing waits for, and is shown by a stub run there. place() judges again after that turn.

const SETTLE_SHOWN = STUB + call(`    setTimeout(() => {
      let refused = null;
      try { reg.define(/^too late$/, () => {}); } catch (e) { refused = e; }
      const { t, bodies } = stub();
      try { gnt.bindRunner(t).runFeatures('stub', { inner: () => { throw refused; } }); } catch { /* raised on */ }
      Promise.resolve().then(() => bodies[0]()).catch(() => { /* shown */ });
    }, 0);`);

test('Bun: a refusal of the call lands in the settle turn and a stub run shows it: red, the earlier manifest unchanged, one line says why', LIMIT, () => {
  const r = run('Bun', SETTLE_SHOWN);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
  const lines = r.out.split('\n').filter((l) => l.includes('gherkin-node-test: '));
  assert.strictEqual(lines.length, 1, r.out);
  assert.ok(lines[0].startsWith(WITHHELD_LINE), lines[0]);
  assert.deepStrictEqual(checkLines(r.out), [], r.out);
});

// The same project on Node: green with the manifest withheld and nothing said (the difference pinned in section 6).
test('Node, as it is (a question for the owner): the same settle-turn project ends green with no line, the earlier manifest unchanged', LIMIT, () => {
  const r = run('Node', SETTLE_SHOWN);
  assert.strictEqual(r.status, 0, r.out);
  assert.doesNotMatch(r.out, /gherkin-node-test: /, r.out);
  assert.strictEqual(r.read[MANIFEST], EARLIER, r.out);
});
