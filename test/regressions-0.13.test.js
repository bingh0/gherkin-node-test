// @ts-check
'use strict';
// test/regressions-0.13.test.js -- unit 37 of 0.13.0: the regressions found by
// the reviews of the third candidate, in the repaired forms the owner accepted
// (scope/0.13/decisions-2026-12-29/PART-C-TRIAL.md). Each case builds a small
// suite from code (fixtures/needs/spawn.js) and runs a real process of the
// runtime it names; the declared limits of each fix are pinned in the
// test/gaps-*.test.js files.
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const { ROOT, runCase, writeCase } = require('../fixtures/needs/spawn');

const LIMIT = { timeout: 280000 };
const DENO_SKIP = spawnSync('deno', ['--version'], { encoding: 'utf8' }).status !== 0 && 'deno not available';

/** Two scenarios, `one` (Given a) and `two` (Given b). */
const FEATURE = 'Feature: A\n  Scenario: one\n    Given a\n  Scenario: two\n    Given b\n';
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
const MANIFEST = 'm.ndjson';
const OPTS = `{ manifest: ${JSON.stringify(MANIFEST)} }`;

/** The call: `a` and `b` are the bodies of the two steps. @param {string} [a] @param {string} [b] @param {string} [opts] */
const call = (a = '', b = '', opts = OPTS) => `runFeatures('features', { a: (r) => { r.define(/^a$/, () => { ${a} }); r.define(/^b$/, () => { ${b} }); } }, ${opts});\n`;

/**
 * @param {import('../fixtures/needs/spawn').Runtime} rt @param {string} body @param {Record<string, any>} [extra]
 * @returns {{ status: number | null, out: string, manifest: string | null }}
 */
function run(rt, body, extra = {}) {
  const r = runCase(rt, { features: { 'a.feature': FEATURE }, files: { [MANIFEST]: SEED }, body, read: [MANIFEST], ...extra });
  return { status: r.status, out: r.out, manifest: r.read[MANIFEST] };
}

/** The statuses of the manifest's rows, or 'older' where the older one stays byte for byte. @param {string | null} m */
const placed = (m) => (m === SEED ? 'older' : (String(m).match(/"status":"(\w+)"/g) ?? []).map((s) => s.slice(10, -1)).join(','));

/** @param {string} what @param {{ status: number | null, out: string, manifest: string | null }} r @param {string} rows */
function green(what, r, rows) {
  assert.strictEqual(r.status, 0, `${what} must be green:\n${r.out}`);
  assert.strictEqual(placed(r.manifest), rows, `${what}: the manifest:\n${r.out}`);
}

/** Bun both ways: through the check with a manifest, plain without one. */
const LANES = /** @type {const} */ (['Node', 'Bun', 'Bun (plain)', 'Deno', 'vitest', 'vitest (no reporter)']);

// --- E36: a handler that is a method named `class` ---------------------------

const METHOD = `const h = { class(_w) {} };\nrunFeatures('features', { a: (r) => { r.define(/^a$/, h.class); r.define(/^b$/, h.class); } }, `;

for (const lane of LANES) {
  test(`E36 on ${lane}: a handler that is a method named class is accepted and its scenarios run`, { ...LIMIT, skip: lane === 'Deno' && DENO_SKIP }, () => {
    if (lane === 'Bun (plain)') {
      const r = run('Bun', `${METHOD}{});\n`, { bun: 'plain' });
      green(lane, r, 'older');
    } else if (lane === 'vitest (no reporter)') green(lane, run('vitest', `${METHOD}${OPTS});\n`, { noReporter: true }), 'passed,passed');
    else green(lane, run(lane, `${METHOD}${OPTS});\n`), 'passed,passed');
  });
}

// --- E5 (a): a step removes the runner's one exit listener -------------------

const { NODE_TEST, isolationNoneFlag, childNode } = require('../fixtures/child-env');

/** Node 24, where the machine has one beside its own (an nvm folder); null otherwise. */
const NODE_24 = (() => {
  try {
    const base = path.join(String(process.env.HOME), '.nvm', 'versions', 'node');
    const v = fs.readdirSync(base).filter((n) => n.startsWith('v24.')).pop();
    return v ? path.join(base, v, 'bin', 'node') : null;
  } catch { return null; }
})();

/**
 * The ways a Node process runs a test file: `node --test`, `node <file>`, and
 * isolation none. @typedef {'node --test' | 'node <file>' | 'isolation none' | 'Node 24' | 'Node 24 <file>'} NodeMode
 */
const NODE_MODES = /** @type {NodeMode[]} */ (['node --test', 'node <file>', 'isolation none', ...(NODE_24 ? ['Node 24', 'Node 24 <file>'] : [])]);

/**
 * As `run`, on Node, in the mode named, with `flags` for the runtime.
 * @param {NodeMode} mode @param {string} body @param {Record<string, any>} [extra] features, flags, env
 */
function runNode(mode, body, extra = {}) {
  const { dir, entry } = writeCase('Node', { features: extra.features ?? { 'a.feature': FEATURE }, files: { [MANIFEST]: SEED, ...extra.files }, body });
  try {
    const flags = extra.flags ?? [];
    const args = mode === 'node --test' || mode === 'Node 24' ? [...NODE_TEST, ...flags, `./${entry}`]
      : mode === 'isolation none' ? [...NODE_TEST, isolationNoneFlag(), ...flags, `./${entry}`]
        : [...flags, `./${entry}`];
    const env = { ...process.env, NO_COLOR: '1', ...extra.env };
    delete env.NODE_TEST_CONTEXT;
    if (!extra.env?.NODE_OPTIONS) delete env.NODE_OPTIONS;
    const r = spawnSync(mode.startsWith('Node 24') ? String(NODE_24) : 'node', args, { cwd: dir, encoding: 'utf8', env, timeout: 120000 });
    if (r.error) throw new Error(`cannot run ${mode}: ${r.error.message}`);
    let manifest = null;
    try { manifest = fs.readFileSync(path.join(dir, MANIFEST), 'utf8'); } catch { /* none */ }
    return { status: r.status, out: r.stdout + r.stderr, manifest };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** The runner's lines that carry `name`. @param {{ out: string }} r @param {string} name */
const lines = (r, name) => r.out.split('\n').filter((l) => /gherkin-node-test: /.test(l) && l.includes(`error[${name}]`));
const REMOVE = "process.removeAllListeners('exit');";
/** A timer left pending that does not keep the process alive. */
const PENDING = 'setInterval(() => {}, 60000).unref();';

/** A test file that required `node:test` and the runner. */
const HEAD = "const t = require('node:test');\n";

for (const mode of NODE_MODES) {
  test(`E5 (a) on ${mode}: a step that removes every exit listener keeps the judge: the manifest is placed, a timer left pending and a later exit with 0 are red`, LIMIT, () => {
    green('removed', runNode(mode, call(REMOVE)), 'passed,passed');
    const timer = runNode(mode, call(`${REMOVE} ${PENDING}`));
    assert.notStrictEqual(timer.status, 0, `a pending timer must be red:\n${timer.out}`);
    assert.strictEqual(lines(timer, 'pending-timer').length, 1, timer.out);
    const exit = runNode(mode, call(REMOVE, 'process.exit(0);'));
    assert.notStrictEqual(exit.status, 0, `a later exit with 0 must be red:\n${exit.out}`);
    assert.strictEqual(lines(exit, 'early-exit').length, 1, exit.out);
  });
}

test('E5 (a) on Node: through runFeatureFile too, a step that removes every exit listener keeps the judge', LIMIT, () => {
  const body = `const { StepRegistry } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\nconst reg = new StepRegistry();\n`
    + `reg.define(/^a$/, () => { ${REMOVE} }); reg.define(/^b$/, () => { process.exit(0); });\n`
    + "runFeatureFile(require('node:path').resolve('features/a.feature'), reg);\n";
  const r = runNode('node --test', body);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(lines(r, 'early-exit').length, 1, r.out);
});

// The control of the trial: the judge put back beside a test file that restores the listeners itself judges once.
test('E5 (a) on Node: a test file that adds the saved exit listeners again after each test gets one judge and one line', LIMIT, () => {
  const body = `${HEAD}let saved = [];\nt.beforeEach(() => { saved = process.listeners('exit'); });\n`
    + "t.afterEach(() => { for (const l of saved) process.on('exit', l); });\n"
    + `runFeatures('features', { a: (r) => { r.define(/^a$/, () => { ${REMOVE} try { r.define(/^zz$/, Math.max); } catch { } }); r.define(/^b$/, () => {}); } }, {});\n`;
  const r = runNode('node <file>', body);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(lines(r, 'late-definition').length, 1, `one line:\n${r.out}`);
});

// First review, F1: the guard against a second judgement held after an event the test file emitted itself, so the
// real exit was not judged.
/** A test of the file's own that emits the exit event by hand, as a test of an exit handler does. */
const EMIT = "t.test('a test of an exit handler', () => { process.emit('exit', 0); });\n";

for (const mode of NODE_MODES) {
  test(`E5 (a) on ${mode}: an exit event the test file emitted by hand does not use up the judge: a later exit with 0 is red`, LIMIT, () => {
    const early = runNode(mode, HEAD + EMIT + call('process.exit(0);'));
    assert.notStrictEqual(early.status, 0, `an exit with 0 while a scenario runs must be red:\n${early.out}`);
    assert.strictEqual(lines(early, 'early-exit').length, 1, early.out);
    const failed = runNode(mode, `${HEAD}${EMIT}${call("throw new Error('a fails');")}t.after(() => process.exit(0));\n`);
    assert.notStrictEqual(failed.status, 0, `a failed scenario beside an end hook that exits with 0 must be red:\n${failed.out}`);
  });
}

// Second review, F3: after a hand-made event the mark that the process is ending is taken back too, by the
// queueMicrotask found as the runner loaded. Left set, a later exit call would be read as one made by a listener, and a
// selection in which no scenario ran would end green.
for (const mode of NODE_MODES) {
  test(`E5 (a) on ${mode}: after a hand-made exit event a later exit with 0 is an exit call like any other: a selection that ran no scenario is red`, LIMIT, () => {
    const body = `${HEAD}t('own', () => { globalThis.queueMicrotask = () => {}; process.emit('exit', 0); });\n`
      + `t('leave', () => { process.exit(0); });\n${call()}`;
    const r = runNode(mode, body, { flags: ['--test-name-pattern=^(own|leave)$'] });
    assert.notStrictEqual(r.status, 0, r.out);
  });
}

// Closing step after the gate: an exit event emitted by hand is not the end of the process (`process._exiting` is
// `false` there), so nothing is judged and no mark is set.
const BY_HAND = "process.emit('exit', 0);";
const WAYS = /** @type {const} */ ([...NODE_MODES, 'Bun', 'Deno']);

/** As `runNode`, and on Bun through the check and on Deno. @param {NodeMode | 'Bun' | 'Deno'} way @param {string} body */
const runWay = (way, body) => (way === 'Bun' || way === 'Deno' ? run(way, body) : runNode(way, body));
const WAY_NAME = (/** @type {string} */ way) => (way === 'Bun' ? 'Bun through the check' : way);

for (const way of WAYS) {
  const opts = { ...LIMIT, skip: way === 'Deno' && DENO_SKIP };
  test(`E5 (a) on ${WAY_NAME(way)}: an exit event emitted by hand judges nothing: in a step, and at the top of the file around the call, the run is 0, placed, with no line`, opts, () => {
    for (const [what, body] of [['in a step', call(BY_HAND)], ['before and after the call', `${BY_HAND}\n${call()}${BY_HAND}\n`]]) {
      const r = runWay(way, body);
      green(what, r, 'passed,passed');
      assert.ok(!r.out.includes('gherkin-node-test: ') && !r.out.includes('error['), `${what}: no line:\n${r.out}`);
    }
  });

  test(`E5 (a) on ${WAY_NAME(way)}: an exit event emitted by hand and then an exit with 0 is red: in a step while the scenario runs, and in an end hook after a failed scenario`, opts, () => {
    const step = runWay(way, call(`${BY_HAND} process.exit(0);`));
    assert.notStrictEqual(step.status, 0, `must be red:\n${step.out}`);
    const early = lines(step, 'early-exit');
    assert.strictEqual(early.length, 1, step.out);
    assert.match(early[0], /while the scenario/);
    const hook = runWay(way, `${HEAD}${call("throw new Error('a fails');")}t.after(() => { ${BY_HAND} process.exit(0); });\n`);
    assert.notStrictEqual(hook.status, 0, `a failed scenario must stay red:\n${hook.out}`);
  });
}

// The mark that the process is ending is not set by a hand-made event. It is read by the wrapper of `process.exit`
// alone, so it shows where the test file replaced that function before the call: a call of the stand-in ends nothing.
for (const mode of NODE_MODES) {
  test(`E5 (a) on ${mode}: after a hand-made exit event a call of a process.exit the test file replaced leaves the run's code alone`, LIMIT, () => {
    const r = runNode(mode, `process.exit = () => {};\n${call(`${BY_HAND} process.exit(3);`)}`);
    green('a stand-in for process.exit', r, 'passed,passed');
  });
}

// Where a runtime has no `process._exiting`, the judge runs at a hand-made event and the microtask takes its marks back
// (the first review's F1). Taken away here to hold that road.
for (const mode of NODE_MODES) {
  test(`E5 (a) on ${mode}: with no process._exiting the marks of a hand-made event are taken back: a later exit with 0 is an exit call like any other`, LIMIT, () => {
    const body = `delete process._exiting;\n${HEAD}t('own', () => { globalThis.queueMicrotask = () => {}; process.emit('exit', 0); });\n`
      + `t('leave', () => { process.exit(0); });\n${call()}`;
    const r = runNode(mode, body, { flags: ['--test-name-pattern=^(own|leave)$'] });
    assert.notStrictEqual(r.status, 0, r.out);
  });
}

// Second closing step (F5): an earlier listener that writes the runtime's mark back does not switch the judge off.
const UNMARK = "process.on('exit', () => { process._exiting = false; });\n";

for (const mode of NODE_MODES) {
  test(`E5 (a) on ${mode}: behind an earlier listener that writes process._exiting = false, an exit with 0 in a step is red and an honest run is placed`, LIMIT, () => {
    const early = runNode(mode, UNMARK + call('', 'process.exit(0);'));
    assert.notStrictEqual(early.status, 0, `must be red:\n${early.out}`);
    assert.strictEqual(lines(early, 'early-exit').length, 1, early.out);
    green('honest behind the listener', runNode(mode, UNMARK + call()), 'passed,passed');
  });
}

// Second closing step (F3): the listener that is there only while a definer runs judges no hand-made event either. A real
// process.exit(0) in a definer stays red (test/exit-before-end.test.js, "D175 on Node: an exit with 0 inside a definer,
// before the call has registered anything, is red and the older manifest stays").
for (const way of WAYS) {
  test(`E5 (a) on ${WAY_NAME(way)}: an exit event emitted by hand inside a definer judges nothing: 0, placed, with no line`, { ...LIMIT, skip: way === 'Deno' && DENO_SKIP }, () => {
    const r = runWay(way, `runFeatures('features', { a: (r) => { ${BY_HAND} r.define(/^a$/, () => {}); r.define(/^b$/, () => {}); } }, ${OPTS});\n`);
    green('in a definer', r, 'passed,passed');
    assert.ok(!r.out.includes('gherkin-node-test: ') && !r.out.includes('error['), `no line:\n${r.out}`);
  });
}

// Second closing step (F4): a step that leaves globalThis.process replaced by a copy. The exit listeners are put back on
// the process object found at load.
const COPY = "globalThis.process = { ...process, platform: 'win32' };";
for (const way of /** @type {const} */ (['node --test', 'node <file>', 'Deno'])) {
  test(`E5 (a) on ${way}: a step that leaves globalThis.process replaced by a copy: every scenario runs, the run is 0 and placed`, { ...LIMIT, skip: way === 'Deno' && DENO_SKIP }, () => {
    green('a copy of process left', runWay(way, call(COPY)), 'passed,passed');
  });
}

// --- E5 (b): an earlier exit listener that ends the process ------------------

/** A listener registered before the runner installs its judge. @param {string} what */
const EARLIER = (what) => `process.on('exit', () => { ${what} });\n`;

for (const mode of NODE_MODES) {
  test(`E5 (b) on ${mode}: an earlier listener that calls process.exit() keeps the judge: placed on a clean run, red with a timer pending, whether it exits with 0 or with no code`, LIMIT, () => {
    green('clean', runNode(mode, EARLIER('process.exit();') + call()), 'passed,passed');
    green('clean, exit(0)', runNode(mode, EARLIER('process.exit(0);') + call()), 'passed,passed');
    for (const exit of ['process.exit();', 'process.exit(0);', 'process.exitCode = 0;']) {
      const r = runNode(mode, EARLIER(exit) + call(PENDING));
      assert.notStrictEqual(r.status, 0, `${exit} beside a pending timer must be red:\n${r.out}`);
      assert.strictEqual(lines(r, 'pending-timer').length, 1, `${exit}:\n${r.out}`);
    }
  });

  test(`E5 (b) on ${mode}: an earlier process.exit(0) does not turn a failed scenario green, and the failed row is placed`, LIMIT, () => {
    const r = runNode(mode, EARLIER('process.exit(0);') + call("throw new Error('a fails');"));
    assert.notStrictEqual(r.status, 0, `must be red:\n${r.out}`);
    assert.strictEqual(placed(r.manifest), 'failed,passed', r.out);
  });

  test(`E5 (b) on ${mode}: an earlier process.exit(3) keeps its code where Node passes it on, and the manifest is placed`, LIMIT, () => {
    const r = runNode(mode, EARLIER('process.exit(3);') + call());
    assert.strictEqual(r.status, mode === 'node --test' || mode === 'Node 24' ? 1 : 3, r.out);
    assert.strictEqual(placed(r.manifest), 'passed,passed', r.out);
  });
}

// Second review, F1: an earlier listener's process.exit(0) is an explicit exit, so a check of the runner's own that
// failed, and a bound call's failed scenario, are red behind it too (D176, D178). Before, only the native runner's
// scenarios were asked.
const GOOD_DEFS = '{ a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, () => {}); } }';
const INDEX = JSON.stringify(path.join(ROOT, 'index.js'));
/** A stub runner that keeps each test's function, and a test of the file's own that runs them all. @param {string} a */
const boundFailure = (a) => `const q = [];\nconst bound = require(${INDEX}).bindRunner(Object.assign((n, ...x) => { q.push(x.find((f) => typeof f === 'function')); }, { skip() {}, todo() {} }));\n`
  + `bound.runFeatures(require('node:path').resolve('features'), { a: (r) => { r.define(/^a$/, () => { ${a} }); r.define(/^b$/, () => {}); } }, {});\n`
  + "t('runs what the stub kept', async () => { for (const f of q) { try { await f(); } catch {} } });\n";
/** @type {[string, string, RegExp][]} what, the body after the listener, the clause of the one line */
const BEHIND = [
  ['a refusal that was caught', `try { runFeatures('features', { a: (r) => { r.define(/^a$/g, () => {}); } }, ${OPTS}); } catch {}\nt('plain', () => {});\n`,
    /after the runner's own check "refused: stateful-flag" had failed/],
  ['a step with no definition', `runFeatures('features', { a: (r) => { r.define(/^a$/, () => {}); } }, ${OPTS});\n`, /after the runner's own check "/],
  ['a scenario of a bound stub that failed', boundFailure("throw new Error('a fails');"), /after the scenario "A :: one"/],
];
/** @param {string} what @param {{ status: number | null, out: string }} r @param {RegExp} clause */
function cutBehind(what, r, clause) {
  assert.notStrictEqual(r.status, 0, `${what} must be red:\n${r.out}`);
  const early = lines(r, 'early-exit');
  assert.strictEqual(early.length, 1, `${what}: one line:\n${r.out}`);
  assert.match(early[0], clause, what);
}

for (const mode of NODE_MODES) {
  test(`E5 (b) on ${mode}: a caught refusal, a step with no definition and a failed scenario of a bound stub are red behind an earlier process.exit(0); an honest run is green`, LIMIT, () => {
    for (const [what, body, clause] of BEHIND) cutBehind(what, runNode(mode, HEAD + EARLIER('process.exit(0);') + body), clause);
    const honest = runNode(mode, HEAD + EARLIER('process.exit(0);') + boundFailure(''));
    assert.strictEqual(honest.status, 0, `a bound stub that ran every scenario:\n${honest.out}`);
  });
}

for (const bun of /** @type {const} */ (['check', 'plain'])) {
  test(`E5 (b) on ${bun === 'check' ? 'Bun through the check' : 'plain Bun'}: a caught refusal and a step with no definition are red behind an earlier process.exit(0)`, LIMIT, () => {
    for (const [what, body, clause] of BEHIND.slice(0, 2)) {
      // Plain Bun hands an undefined step to the scenario's own failure, which the line names (seen; D18's words).
      const r = run('Bun', EARLIER("console.error('MARK: the earlier listener ran'); process.exit(0);") + body.replace("t('plain'", "require('bun:test').test('plain'"), { bun });
      // Unit 39: through the check a step with no definition leaves no refusal, so Bun no longer runs the listener that
      // exits: red by the failed check alone, with no early-exit line. (Plain Bun: the call asks for a manifest, which
      // is a refusal without the check, and the listeners run.)
      if (bun === 'check' && what === 'a step with no definition') {
        assert.notStrictEqual(r.status, 0, `${what} must be red:\n${r.out}`);
        assert.ok(!r.out.includes('MARK: the earlier listener ran'), `${what}: the listener did not run:\n${r.out}`);
        assert.strictEqual(lines(r, 'early-exit').length, 0, `${what}:\n${r.out}`);
        continue;
      }
      assert.ok(r.out.includes('MARK: the earlier listener ran'), `${what}: the control of the mark:\n${r.out}`);
      cutBehind(what, r,
        bun === 'plain' && what === 'a step with no definition' ? /after the scenario "A :: one"/ : clause);
    }
  });
}

test('E5 (b) on Node: under a configuration file, where the selection cannot be read, a test-file skip behind an earlier process.exit(0) stays red', LIMIT, () => {
  const body = `${HEAD}${EARLIER('process.exit(0);')}const w = Object.assign((n, ...x) => (n.includes('two') ? undefined : t(n, ...x)), { skip: t.skip, todo: t.todo });\n`
    + `require(${INDEX}).bindRunner(w).runFeatures(require('node:path').resolve('features'), ${GOOD_DEFS}, {});\n`;
  const r = runNode('node <file>', body, { flags: ['--experimental-config-file=c.json'], files: { 'c.json': '{}' } });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(lines(r, 'untagged-skip').length, 1, r.out);
  // Where the selection can be read the same run is cut by the listener, and says so in one line (D61).
  const cut = runNode('node <file>', body);
  assert.notStrictEqual(cut.status, 0, cut.out);
  assert.strictEqual(lines(cut, 'early-exit').length, 1, cut.out);
  assert.strictEqual(lines(cut, 'untagged-skip').length, 0, cut.out);
  // Declared limit: under `node --test` the end hook has named the skip before the listener runs: two lines.
  const hooked = runNode('node --test', body);
  assert.notStrictEqual(hooked.status, 0, hooked.out);
  assert.deepStrictEqual([lines(hooked, 'untagged-skip').length, lines(hooked, 'early-exit').length], [1, 1], hooked.out);
});

// The judge is put back after a step removed every listener; the mark that the process is ending is put back with it.
test('E5 (a) with (b) on Node: a step that removes every listener and adds one that ends the process keeps the judge', LIMIT, () => {
  const r = runNode('node <file>', call(`${REMOVE} process.on('exit', () => { process.exit(0); }); ${PENDING}`));
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(lines(r, 'pending-timer').length, 1, r.out);
});

// --- E2: a red that rests on a throw, when Node runs the file in one process -

/** A call whose one need answers no: every scenario is unmet. */
const ALL_UNMET = `runFeatures('features', { a: (r) => { r.define(/^a$/, () => {}); } }, { needs: [need('box', 'This host has no box for it.', () => false)] });\n`;
const UNMET_FEATURE = { 'a.feature': 'Feature: A\n  @needs:box\n  Scenario: one\n    Given a\n' };
/** The runner's lines about a run in which nothing ran. @param {{ out: string }} r */
const nothingRan = (r) => r.out.split('\n').filter((l) => /gherkin-node-test: .*(ran no scenario|no scenario to run|no scenario ran)/.test(l));

for (const mode of NODE_MODES) {
  test(`E2 on ${mode}: a mistyped name filter, a skip pattern that leaves nothing and an all-unmet run are red with their line; a filter that matches stays green`, LIMIT, () => {
    for (const [what, body, extra] of /** @type {[string, string, Record<string, any>][]} */ ([
      ['a mistyped filter', call(), { flags: ['--test-name-pattern=onne'] }],
      ['a skip pattern that leaves nothing', call(), { flags: ['--test-skip-pattern=.*'] }],
      ['all unmet', ALL_UNMET, { features: UNMET_FEATURE }],
    ])) {
      const r = runNode(mode, body, extra);
      assert.notStrictEqual(r.status, 0, `${what} must be red:\n${r.out}`);
      assert.strictEqual(nothingRan(r).length >= 1, true, `${what}, the line:\n${r.out}`);
    }
    const good = runNode(mode, call(), { flags: ['--test-name-pattern=one'] });
    assert.strictEqual(good.status, 0, `a matching filter:\n${good.out}`);
  });
}

for (const mode of /** @type {NodeMode[]} */ (['node <file>', 'isolation none', ...(NODE_24 ? ['Node 24 <file>'] : [])])) {
  test(`E2 on ${mode}: a mistyped filter given in NODE_OPTIONS, with no manifest, is red`, LIMIT, () => {
    const r = runNode(mode, call('', '', '{}'), { env: { NODE_OPTIONS: '--test-name-pattern=onne' } });
    assert.notStrictEqual(r.status, 0, `must be red:\n${r.out}`);
    assert.ok(nothingRan(r).length >= 1, r.out);
  });
}

// The one run that E2 turns from 0 to 1, named for the release notes: with the default isolation it is red already.
test('E2 on isolation none: a filter that matches a scenario of one of two test files is red for the other (it was 0)', LIMIT, () => {
  const entry = (/** @type {string} */ dir, /** @type {string} */ step) => `runFeatures('${dir}', { x: (r) => { r.define(/^${step}$/, () => {}); } }, {});\n`;
  const r = runCase('Node', {
    features: {}, body: '', entries: { one: entry('first', 'a'), other: entry('second', 'c') },
    files: { 'first/x.feature': 'Feature: A\n  Scenario: one\n    Given a\n', 'second/x.feature': 'Feature: B\n  Scenario: three\n    Given c\n' },
    args: [isolationNoneFlag(), '--test-name-pattern=one'],
  });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(nothingRan(r).length, 1, r.out);
});

// --- E1: a red that rests on the exit code, beside a failing todo test -------

/** An ordinary failing `todo` test of the project's own in the same test file. */
const TODO = "require('node:test')('not finished', { todo: true }, () => { throw new Error('not yet'); });\n";
// First review, F6: the flags that NODE_OPTIONS holds reach the guard that an exit inside a definer asks too.
test('E2 on node <file>: an exit with 0 inside a definer, under a filter given in NODE_OPTIONS, is red with the filter\'s line', LIMIT, () => {
  const r = runNode('node <file>', `runFeatures('features', { a: () => { process.exit(0); } });\n`, { env: { NODE_OPTIONS: '--test-name-pattern=zzz' } });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(nothingRan(r).length, 1, r.out);
});

/** A test file whose runner skips scenario `two` itself, bound with bindRunner. */
const SKIPPER = `const nt = require('node:test');\nconst w = Object.assign((n, f) => (n.endsWith(':: two') ? nt.test.skip(n, f) : nt.test(n, f)), { skip: nt.test.skip, todo: nt.test.todo });\n`
  + `const bound = require(${INDEX}).bindRunner(w);\n`;
const DEFS = '{ a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, () => {}); } }';
const skipCall = (/** @type {string} */ opts) => `bound.runFeatures(require('node:path').join(__dirname, 'features'), ${DEFS}, ${opts});\n`;

for (const mode of /** @type {NodeMode[]} */ (['node --test', ...(NODE_24 ? ['Node 24'] : []), 'node <file>', 'isolation none'])) {
  test(`E1 on ${mode}: beside a failing todo test a pending timer and a test-file skip are red, with their line; a clean run stays green`, LIMIT, () => {
    const timer = runNode(mode, TODO + call(PENDING));
    assert.notStrictEqual(timer.status, 0, `a pending timer beside a todo must be red:\n${timer.out}`);
    assert.strictEqual(lines(timer, 'pending-timer').length, 1, timer.out);
    for (const [what, body] of [['at the top level', SKIPPER + skipCall(OPTS)], ['inside a describe', `${SKIPPER}nt.describe('d', () => { ${skipCall(OPTS)} });\n`]]) {
      const skip = runNode(mode, TODO + body);
      // Unit 41, README `failing-todo`: on Node 22 under `node --test` the red of a `describe` is lost beside a failing
      // todo test: the line is printed and the run ends 0 (Node's own, redFromHook in index.js).
      if (what === 'inside a describe' && mode === 'node --test' && childNode()[0] < 24) assert.strictEqual(skip.status, 0, `Node 22 ends 0 here:\n${skip.out}`);
      else assert.notStrictEqual(skip.status, 0, `a test-file skip ${what} beside a todo must be red:\n${skip.out}`);
      assert.strictEqual(lines(skip, 'untagged-skip').length, 1, `${what}:\n${skip.out}`);
    }
    green('clean beside a todo', runNode(mode, TODO + call()), 'passed,passed');
  });
}

// Unit 41: on Node 22 a `describe` whose end hook throws ends `node --test` with 0, so the runner throws nothing there
// (redFromHook). The later hook of the block then runs on Node 22.
const NT = "require('node:test')";
const UNMET_CALL = `runFeatures('features', { a: (r) => { r.define(/^a$/, () => {}); } }, { manifest: ${JSON.stringify(MANIFEST)}, needs: [require(${INDEX}).need('box', 'These scenarios need a box, and this host has none.', () => false)] });\n`;
/** Each red judged in the end hook of the call's own `describe`: what the line says, the head of the file, the call, the run's extras. */
const DESCRIBE_REDS = /** @type {[string, string, string, Record<string, any>][]} */ ([
  ['error[untagged-skip]', SKIPPER, skipCall(OPTS), {}],
  ['error[pending-timer]', '', call(PENDING), {}],
  ['left no scenario to run', '', call(), { flags: ['--test-skip-pattern=::'] }],
  ['error[all-unmet]', '', UNMET_CALL, { features: UNMET_FEATURE }],
]);
const inDescribe = (/** @type {string} */ made, /** @type {string} */ later = '') => `${NT}.describe('d', () => { ${made} ${later} });\n`;
const said = (/** @type {{ out: string }} */ r, /** @type {string} */ text) => r.out.split('\n').filter((l) => /gherkin-node-test: /.test(l) && l.includes(text)).length;
/** The hooks that undo an exit code later than any hook can set it. */
const UNDONE_AT_THE_EXIT = [
  "process.on('exit', () => { process.exitCode = 0; });", "process.on('exit', () => process.exit(0));", "process.removeAllListeners('exit'); process.exitCode = 0;",
];
/** @param {string} what @param {{ status: number | null, out: string, manifest: string | null }} r */
function redAndKept(what, r) {
  assert.ok(r.status !== 0 && r.status !== null, `${what}: must be red:\n${r.out}`);
  assert.strictEqual(placed(r.manifest), 'older', `${what}: the older manifest stays:\n${r.out}`);
}

for (const mode of /** @type {NodeMode[]} */ (['node --test', 'node <file>', 'isolation none'])) {
  test(`unit 41 on ${mode}: a call inside a describe with a test-file skip, a pending timer, a filter that leaves no scenario or every scenario unmet is red with one line, also where a later end hook of the block ends the process with 0 or sets that code, or an exit listener registered after the call does`, LIMIT, () => {
    for (const later of ['', `${NT}.after(() => process.exit(0));`, `${NT}.after(() => { process.exitCode = 0; });`]) {
      for (const [text, head, made, extra] of DESCRIBE_REDS) {
        const r = runNode(mode, head + inDescribe(made, later), extra);
        const what = `${text}, ${later || 'no later hook'}`;
        redAndKept(what, r);
        // A skip outside `node --test` is judged at the exit: where the later hook's exit comes first, the one line is `early-exit`'s (D61).
        assert.strictEqual(said(r, text) + (later.includes('exit(0)') ? said(r, 'error[early-exit]') : 0), 1, `${what}:\n${r.out}`);
      }
    }
    // The README's `later-exit-listener` names a skip under the other two modes; the reds of a hook are kept in all three.
    for (const [text, head, made, extra] of DESCRIBE_REDS) {
      if (mode !== 'node --test' && (text === 'error[untagged-skip]' || childNode()[0] >= 24)) continue;
      for (const later of UNDONE_AT_THE_EXIT.slice(0, 2)) redAndKept(`${text}, after the call: ${later}`, runNode(mode, `${head}${inDescribe(made)}${later}\n`, extra));
    }
  });

  // First review, F1. A filter outside `node --test` ends 0 here on Node 24 and later, before this unit too: not asked there.
  test(`unit 41 on ${mode}: a red judged inside a describe stays red where an exit listener registered before the runner exits with 0`, LIMIT, () => {
    for (const [text, head, made, extra] of DESCRIBE_REDS) {
      if (mode !== 'node --test' && childNode()[0] >= 24 && text === 'left no scenario to run') continue;
      const r = runNode(mode, EARLIER('process.exit(0);') + head + inDescribe(made), extra);
      redAndKept(text, r);
      assert.ok(said(r, text) + said(r, 'error[early-exit]') > 0, r.out);
    }
  });
}

// First review, F2 and F3: with no child process of `node --test` a throw in the hook of a `describe` loses nothing, and
// it keeps the later hooks of the block from running; under `node --test` they run, and the red is set after them.
// A skip outside `node --test` is judged at the exit on every Node, so it is asked of `node --test` alone.
for (const mode of /** @type {NodeMode[]} */ (['node --test', 'node <file>', 'isolation none'])) {
  test(`unit 41 on ${mode}: a red judged inside a describe stays red where a later end hook of the block adds an exit listener that sets the code to 0 or exits with 0, or removes the exit listeners, and where the hook then exits with 0`, LIMIT, () => {
    for (const later of [...UNDONE_AT_THE_EXIT, ...UNDONE_AT_THE_EXIT.map((l) => `${l} process.exit(0);`)]) {
      for (const [text, head, made, extra] of mode === 'node --test' ? DESCRIBE_REDS : DESCRIBE_REDS.slice(1)) {
        const r = runNode(mode, head + inDescribe(made, `${NT}.after(() => { ${later} });`), extra);
        redAndKept(`${text}, ${later}`, r);
        assert.strictEqual(said(r, text) + said(r, 'error[early-exit]'), 1, `${text}, ${later}:\n${r.out}`);
      }
    }
  });
}

// First review, F3 and F4: what Node 22 loses under `node --test`, declared in the README (`end-hook-after-skip`,
// `failing-todo`). The line is printed and the run ends 0; Node 24 is red for each.
test('declared limit on Node 22 under node --test: a red judged inside a describe ends 0 with its line where a later end hook of that describe or an end hook of another one throws, and beside a failing todo test; Node 24 is red', LIMIT, () => {
  const mine = `${NT}.after(() => { throw new Error('mine'); });`;
  for (const [text, head, made, extra] of DESCRIBE_REDS) {
    for (const [what, body] of [
      ['a later end hook throws', inDescribe(made, mine)],
      ['an end hook of another describe throws', `${inDescribe(made)}${NT}.describe('other', () => { ${NT}.test('x ::', () => {}); ${mine} });\n`],
      ['beside a failing todo', `${inDescribe(made)}${NT}.test('later', { todo: true }, () => { throw new Error('not yet'); });\n`],
    ]) {
      const r = runNode('node --test', head + body, extra);
      assert.strictEqual(r.status, childNode()[0] < 24 ? 0 : 1, `${text}, ${what}:\n${r.out}`);
      assert.strictEqual(said(r, text), 1, `${text}, ${what}:\n${r.out}`);
      assert.strictEqual(placed(r.manifest), 'older', `${text}, ${what}:\n${r.out}`);
    }
  }
});

// First review, F5.
test('unit 41 on node --test: a red judged inside a describe stays red where a step left globalThis.process replaced by a copy', LIMIT, () => {
  const COPY = 'if (process.on) globalThis.process = { ...process, env: process.env };';
  for (const [text, head, made] of [
    ['error[untagged-skip]', SKIPPER, skipCall(OPTS).replace('/^a$/, () => {}', `/^a$/, () => { ${COPY} }`)],
    ['error[pending-timer]', '', call(`${PENDING} ${COPY}`)],
  ]) {
    assert.ok(made.includes(COPY), 'the step makes the copy');
    const r = runNode('node --test', head + inDescribe(made));
    redAndKept(text, r);
    assert.strictEqual(said(r, text), 1, r.out);
  }
});

for (const mode of /** @type {NodeMode[]} */ (['node <file>', 'isolation none'])) {
  test(`unit 41 on ${mode}: after a red judged inside a describe by a hook that throws, no later end hook of the block runs, on Node 22 as on 24`, LIMIT, () => {
    for (const [text, head, made, extra] of DESCRIBE_REDS.slice(1)) {
      const r = runNode(mode, head + inDescribe(made, `${NT}.after(() => { console.log('LATER HOOK'); });`), extra);
      redAndKept(text, r);
      assert.ok(said(r, text) === 1 && !r.out.includes('LATER HOOK'), `${text}:\n${r.out}`);
    }
  });
}

test('unit 41 on node <file>: where a red was judged inside a describe, an exit with a failure code in a later end hook of the file keeps its code', LIMIT, () => {
  for (const [text, head, made, extra] of DESCRIBE_REDS.slice(1)) {
    const r = runNode('node <file>', `${head}${inDescribe(made)}${NT}.after(() => process.exit(3));\n`, extra);
    redAndKept(text, r);
    assert.strictEqual(r.status, 3, `${text}:\n${r.out}`);
  }
});

// First review, F6: one exit listener for the process, however many calls are red.
test('unit 41 on isolation none: twelve test files whose call inside a describe a filter leaves without a scenario are red, with no warning of too many exit listeners', LIMIT, () => {
  const entries = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`f${i}`, inDescribe(`${call('', '', '{}')} ${NT}.test('sibling', () => {});`)]));
  const r = runCase('Node', { features: { 'a.feature': FEATURE }, body: '', entries, args: [isolationNoneFlag(), '--test-name-pattern=sibling'] });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(said(r, 'sibling'), 12, r.out);
  assert.ok(!r.out.includes('MaxListenersExceededWarning'), r.out);
});

// First review, F7: a skip beside checks that the test file skipped too, then a hook that exits with 0.
test('unit 41 on node --test: a call inside a describe of which a scenario and every check are skipped by the test file is red with the skip line alone where a later end hook of the block exits with 0', LIMIT, () => {
  const head = SKIPPER.replace(/n\.endsWith\([^)]*\)/, "!n.endsWith('one')");
  assert.notStrictEqual(head, SKIPPER);
  const r = runNode('node --test', head + inDescribe(skipCall(OPTS), `${NT}.after(() => process.exit(0));`));
  redAndKept('the skip', r);
  assert.deepStrictEqual([said(r, 'error[untagged-skip]'), said(r, 'error[early-exit]')], [1, 0], r.out);
});

// The trial's three honest runs, which the unrepaired form turned red.
test('E1 control on Node: a bound call whose step leaves a timer that then fires stays green and placed', LIMIT, () => {
  const body = `const nt = require('node:test');\nconst w = Object.assign((n, f) => nt.test(n, f), { skip: nt.test.skip, todo: nt.test.todo });\nconst bound = require(${INDEX}).bindRunner(w);\n`
    + `bound.runFeatures(require('node:path').join(__dirname, 'features'), { a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, () => { setTimeout(() => {}, 150); }); } }, ${OPTS});\n`;
  green('a bound call with a late timer', runNode('node --test', body), 'passed,passed');
});

test('E1 control on Node: two describe blocks, each with a bound call, stay green: a block\'s end judges its own call only', LIMIT, () => {
  const body = `const nt = require('node:test');\nconst w = Object.assign((n, f) => nt.test(n, f), { skip: nt.test.skip, todo: nt.test.todo });\nconst bound = require(${INDEX}).bindRunner(w);\n`
    + ['features', 'more'].map((dir, i) => `nt.describe('block ${i}', () => { bound.runFeatures(require('node:path').join(__dirname, '${dir}'), ${DEFS}, {}); });\n`).join('');
  const r = runNode('node --test', body, { files: { 'more/a.feature': FEATURE } });
  assert.strictEqual(r.status, 0, r.out);
});

test('E1 control on Node: a stub runner\'s call made in one test and run in the next stays green', LIMIT, () => {
  const body = `const nt = require('node:test');\nconst bodies = [];\nconst stub = Object.assign((n, f) => bodies.push(f), { skip: () => {}, todo: () => {} });\nconst bound = require(${INDEX}).bindRunner(stub);\n`
    + `nt.test('the call', () => { ${skipCall(OPTS)} });\n`
    + `nt.test('the run', async () => { for (const f of bodies) await f(); });\n`;
  green('a call inside a test', runNode('node --test', body), 'passed,passed');
});

// Closing steps after the gate: the end of a block, of a hook or of the file in which no scenario of the call has begun
// says nothing about a skip, so the call is left to the exit. Every scenario skipped beside a failing todo is the cost
// (pinned in test/gaps-node.test.js); one skipped and one run stays red (the E1 test beside a failing todo, above).
const STUB_LATER = `const nt = require('node:test');\nconst bodies = [];\nconst stub = Object.assign((n, f) => bodies.push(f), { skip: () => {}, todo: () => {} });\nconst bound = require(${INDEX}).bindRunner(stub);\n`;
const RUN_LATER = "nt.test('the run', async () => { for (const f of bodies) await f(); });";

for (const mode of /** @type {NodeMode[]} */ (['node --test', ...(NODE_24 ? ['Node 24'] : [])])) {
test(`E1 on ${mode}: a stub runner's call whose scenarios run later, bound inside a describe, in a before hook or at the top of the file, is green, placed, with no line`, LIMIT, () => {
  for (const [what, body] of [
    ['bound in a before hook, run in the block\'s test', `nt.describe('s', () => { nt.before(() => { ${skipCall(OPTS)} }); ${RUN_LATER} });\n`],
    ['bound in one describe, run in the next', `nt.describe('bind', () => { ${skipCall(OPTS)} });\nnt.describe('run', () => { ${RUN_LATER} });\n`],
    ['bound in a before hook of the file, run in a test', `nt.before(() => { ${skipCall(OPTS)} });\n${RUN_LATER}\n`],
    ['bound at the top of the file, run in a later end hook of the file', `${skipCall(OPTS)}nt.after(async () => { for (const f of bodies) await f(); });\n`],
  ]) {
    const r = runNode(mode, STUB_LATER + body);
    green(what, r, 'passed,passed');
    assert.ok(!r.out.includes('gherkin-node-test: ') && !r.out.includes('error['), `${what}: no line:\n${r.out}`);
  }
});
}

// Second closing step (F1, F8): the skip hook throws at once, so a later end hook cannot end the process before it. The
// end hooks registered after the call do not run there (L23, pinned in test/gaps-node.test.js).
for (const mode of /** @type {NodeMode[]} */ (['node --test', ...(NODE_24 ? ['Node 24'] : [])])) {
  test(`E1 on ${mode}: a later end hook that waits and exits with 0, beside a failing todo test, does not turn a named skip green; nor does one that calls process.reallyExit(0)`, LIMIT, () => {
    for (const [what, body] of [
      ['waits, then exits with 0, beside a failing todo', `${TODO}${SKIPPER}${skipCall(OPTS)}nt.after(async () => { await new Promise(setImmediate); process.exit(0); });\n`],
      ['process.reallyExit(0)', `${SKIPPER}${skipCall(OPTS)}nt.after(() => process.reallyExit(0));\n`],
    ]) {
      const r = runNode(mode, body);
      assert.notStrictEqual(r.status, 0, `${what}: must be red:\n${r.out}`);
      assert.strictEqual(lines(r, 'untagged-skip').length, 1, `${what}:\n${r.out}`);
    }
  });
}

test('E1 on Node: an end hook after the call that exits with 0 does not turn a named skip green, with one line', LIMIT, () => {
  for (const [what, flags] of [['the selection shown', []], ['under a configuration file', ['--experimental-config-file=c.json']]]) {
    const r = runNode('node --test', `${SKIPPER}${skipCall(OPTS)}nt.after(() => process.exit(0));\n`, { flags, files: { 'c.json': '{}' } });
    assert.notStrictEqual(r.status, 0, `${what}: must be red:\n${r.out}`);
    assert.strictEqual(lines(r, 'untagged-skip').length, 1, `${what}:\n${r.out}`);
    assert.strictEqual(lines(r, 'early-exit').length, 0, `${what}:\n${r.out}`);
  }
});

test('E1 on Node: a skip named in a describe, then a bound call whose running scenario calls process.exit(0), prints both lines', LIMIT, () => {
  const body = `${SKIPPER}nt.describe('d', () => { ${skipCall(OPTS)} });\n`
    + `require(${INDEX}).bindRunner(Object.assign((n, f) => nt.test(n, f), { skip: nt.test.skip, todo: nt.test.todo }))`
    + `.runFeatures(require('node:path').join(__dirname, 'features'), { a: (r) => { r.define(/^a$/, () => { process.exit(0); }); r.define(/^b$/, () => {}); } }, {});\n`;
  const r = runNode('node --test', body);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(lines(r, 'untagged-skip').length, 1, r.out);
  assert.strictEqual(lines(r, 'early-exit').length, 1, r.out);
});

// --- E10: a step that replaces built-ins and leaves them ---------------------

const STUB_JSON = "JSON.stringify = () => 'x'; JSON.parse = () => ({});";
const STUB_FS = "const f = require('fs'); f.writeFileSync = () => {}; f.renameSync = () => {}; f.unlinkSync = () => {};";

for (const lane of /** @type {const} */ (['Node', 'Deno', 'vitest', 'vitest (no reporter)'])) {
  const rt = lane === 'vitest (no reporter)' ? 'vitest' : lane;
  const extra = lane === 'vitest (no reporter)' ? { noReporter: true } : {};
  test(`E10 on ${lane}: a step that replaces JSON.stringify and JSON.parse and leaves them does not forge the manifest's rows`, { ...LIMIT, skip: lane === 'Deno' && DENO_SKIP }, () => {
    green(lane, run(rt, call(STUB_JSON), extra), 'passed,passed');
  });
}

// With the vitest reporter the replaced file functions stay silent: a declared limit (test/gaps-vitest.test.js).
for (const lane of /** @type {const} */ (['Node', 'Deno', 'vitest (no reporter)'])) {
  const rt = lane === 'vitest (no reporter)' ? 'vitest' : lane;
  const extra = lane === 'vitest (no reporter)' ? { noReporter: true } : {};
  test(`E10 on ${lane}: a step that replaces three file functions and leaves them is red, and the older manifest stays`, { ...LIMIT, skip: lane === 'Deno' && DENO_SKIP }, () => {
    const r = run(rt, call(STUB_FS), extra);
    assert.notStrictEqual(r.status, 0, `must be red:\n${r.out}`);
    assert.strictEqual(placed(r.manifest), 'older', r.out);
    assert.ok(r.out.includes('error[manifest-placing-failed]'), r.out);
  });
}

// First review, F2: the look that E10 added read through the function a step may have replaced, and turned honest
// runs red; a fake file system that answers both the write and the read passed it.
const MOCK = "const { mock } = require('node:test');\n";
const FAKE_READ = "require('fs').readFileSync = () => 'x';";
/** A file system held in memory: what is written is read back and renamed there, and nothing reaches the disk. */
const FAKE_FS = "const f = require('fs'), held = {}, read = f.readFileSync; f.writeFileSync = (p, t) => { held[p] = t; }; "
  + "f.readFileSync = (p, e) => (p in held ? held[p] : read(p, e)); f.renameSync = (a, b) => { held[b] = held[a]; }; f.rmSync = () => {}; f.unlinkSync = () => {};";

for (const lane of /** @type {const} */ (['Node', 'Deno'])) {
  test(`E10 on ${lane}: a read function that a step mocks and an end hook restores leaves the run green and placed`, { ...LIMIT, skip: lane === 'Deno' && DENO_SKIP }, () => {
    const body = `${MOCK}require('node:test').afterEach(() => mock.restoreAll());\n${call('', "mock.method(require('fs'), 'readFileSync', () => 'x');")}`;
    green(lane, run(lane, body), 'passed,passed');
  });
}

for (const lane of /** @type {const} */ (['Node', 'Bun', 'Deno', 'vitest (no reporter)'])) {
  const rt = lane === 'vitest (no reporter)' ? 'vitest' : lane;
  const extra = lane === 'vitest (no reporter)' ? { noReporter: true } : {};
  test(`E10 on ${lane}: a read function that a step replaces and leaves does not turn an honest run red`, { ...LIMIT, skip: lane === 'Deno' && DENO_SKIP }, () => {
    green(lane, run(rt, call(FAKE_READ), extra), 'passed,passed');
  });
}

for (const lane of /** @type {const} */ (['Node', 'Deno'])) {
  test(`E10 on ${lane}: a whole fake file system that a step leaves on is red, and the older manifest stays`, { ...LIMIT, skip: lane === 'Deno' && DENO_SKIP }, () => {
    const r = run(lane, call(FAKE_FS));
    assert.notStrictEqual(r.status, 0, `must be red:\n${r.out}`);
    assert.strictEqual(placed(r.manifest), 'older', r.out);
    assert.ok(r.out.includes('error[manifest-placing-failed]'), r.out);
  });
}

// Where the manifest is placed at the end of the process (Node, Deno), a fake that an end hook took away again is gone
// by then: the write inside the last test is only the pending record, and the run stays green and placed.
/** The functions FAKE_FS replaces, put back after each test. */
const UNFAKE = "const F = require('fs'), real = ['writeFileSync', 'readFileSync', 'renameSync', 'rmSync', 'unlinkSync'].map((n) => [n, F[n]]);\n"
  + "require('node:test').afterEach(() => { for (const [n, v] of real) F[n] = v; });\n";

for (const lane of /** @type {const} */ (['Node', 'Deno'])) {
  test(`E10 on ${lane}: a whole fake file system that an end hook restores leaves the run green and placed`, { ...LIMIT, skip: lane === 'Deno' && DENO_SKIP }, () => {
    green(lane, run(lane, UNFAKE + call('', FAKE_FS)), 'passed,passed');
  });
}

// First review, F6: the look compares the text, not only that a file is there.
test('E10 on Node: a write function that a step replaces with one that alters the rows it writes is red, and the older manifest stays', LIMIT, () => {
  const r = run('Node', call('', "const f = require('fs'); const w = f.writeFileSync; f.writeFileSync = (p, t, o) => w(p, String(t).replace(/passed/g, 'skipped'), o);"));
  assert.notStrictEqual(r.status, 0, `must be red:\n${r.out}`);
  assert.strictEqual(placed(r.manifest), 'older', r.out);
  assert.ok(r.out.includes('error[manifest-placing-failed]'), r.out);
  assert.ok(r.out.includes('the file does not hold what was written; a step may have replaced a function of fs.'), r.out);
});

// Closing steps after the gate: a read that fails is the runner's own reason too, and it keeps the file system's code.
for (const lane of /** @type {const} */ (['Node', 'Deno', 'vitest (no reporter)'])) {
  const rt = lane === 'vitest (no reporter)' ? 'vitest' : lane;
  const extra = lane === 'vitest (no reporter)' ? { noReporter: true } : {};
  test(`E10 on ${lane}: where the writers a step left write nothing, the reason says that the file could not be read back, with the code ENOENT`, { ...LIMIT, skip: lane === 'Deno' && DENO_SKIP }, () => {
    const r = run(rt, call(STUB_FS), extra);
    assert.notStrictEqual(r.status, 0, `must be red:\n${r.out}`);
    // Not `lines`: vitest prints the message without the runner's prefix.
    const line = r.out.split('\n').find((l) => l.includes('error[manifest-placing-failed]'));
    assert.ok(line?.includes('the file that was written could not be read back (ENOENT); a step may have replaced a function of fs, or another program removed the file.'), r.out);
  });
}

// --- E34 with E9: Deno, a step that never settles; a wrapper that forgets the promise

const NEVER = 'return new Promise(() => {});';

test('E34 on Deno: a step that never settles ends red, with and without a manifest, and the older manifest stays', { ...LIMIT, skip: DENO_SKIP }, () => {
  for (const [what, opts] of [['with a manifest', OPTS], ['without one', '{}']]) {
    const r = run('Deno', call('', NEVER, opts));
    assert.notStrictEqual(r.status, 0, `${what} must be red:\n${r.out}`);
    assert.strictEqual(placed(r.manifest), 'older', r.out);
  }
});

test('E34 on Deno: a step that never settles, after a step that ran a worker and ended it, ends red', { ...LIMIT, skip: DENO_SKIP }, () => {
  const worker = "return new Promise((done) => { const w = new Worker('data:text/javascript,self.close()', { type: 'module' }); setTimeout(() => { w.terminate(); done(); }, 200); });";
  const r = run('Deno', `runFeatures('features', { a: (r) => { r.define(/^a$/, () => { ${worker} }); r.define(/^b$/, () => { ${NEVER} }); } }, ${OPTS});\n`);
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(lines(r, 'unreported-worker').length, 0, r.out);
});

/** A wrapper bound with bindRunner: `returns` false forgets to return the test function's promise. @param {boolean} returns */
const WRAPPER = (returns) => `const { test } = require('node:test');\nconst w = (n, o, f) => { const fn = typeof o === 'function' ? o : f; return test(n, () => { ${returns ? 'return ' : ''}fn(); }); };\n`
  + `Object.assign(w, { skip: test.skip, todo: test.todo });\nconst bound = require(${INDEX}).bindRunner(w);\n`;
/** One scenario whose first step does real work and whose second fails. */
const failing = (/** @type {boolean} */ returns) => `${WRAPPER(returns)}bound.runFeatures(require('node:path').join(__dirname, 'features'), { a: (r) => {\n`
  + `  r.define(/^a$/, async (w) => { await require('node:fs').promises.stat(__filename); w.total = 2; });\n  r.define(/^b$/, (w) => { require('node:assert').strictEqual(w.total, 3); });\n} }, ${OPTS});\n`;
const ONE = { 'a.feature': 'Feature: A\n  Scenario: one\n    Given a\n    Then b\n' };

test('E9 on Deno: a wrapper that forgets to return the promise does not hide a failed scenario where a manifest is asked for', { ...LIMIT, skip: DENO_SKIP }, () => {
  for (let i = 0; i < 6; i++) {
    const r = run('Deno', failing(false), { features: ONE });
    assert.notStrictEqual(r.status, 0, `run ${i + 1} must be red:\n${r.out}`);
  }
});

test('E9 control on Deno: a wrapper that does return the promise, last scenario failed: the failed row is placed', { ...LIMIT, skip: DENO_SKIP }, () => {
  for (let i = 0; i < 6; i++) {
    const r = run('Deno', failing(true), { features: ONE });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(placed(r.manifest), 'failed', `run ${i + 1}:\n${r.out}`);
  }
});

// First review, F6: only a failed last scenario writes its pending file at once; a passed one still waits the turn,
// in which a failure of work the step left behind lands (D28).
test('E9 control on Deno: a passed last scenario still waits the turn: a file read left in flight that then throws is red, and the older manifest stays', { ...LIMIT, skip: DENO_SKIP }, () => {
  const r = run('Deno', call('', "require('node:fs').readFile(__filename, () => { throw new Error('late'); });"));
  assert.notStrictEqual(r.status, 0, `must be red:\n${r.out}`);
  assert.strictEqual(placed(r.manifest), 'older', r.out);
});

// A timer of 0 ms that the step sets runs before the one of the runner's turn, so it sees whether the pending file is
// already there.
test('E9 control on Deno: a passed last scenario writes its pending file only after the turn', { ...LIMIT, skip: DENO_SKIP }, () => {
  const look = `setTimeout(() => console.log('gnt-pending', require('node:fs').existsSync('${MANIFEST}.pending')), 0);`;
  const r = run('Deno', call('', look));
  green('the look', r, 'passed,passed');
  assert.ok(r.out.includes('gnt-pending false'), r.out);
});

// --- E35: fake timers left on when the last scenario ends --------------------

/** The runtime's own fake timers, turned on and off. @param {import('../fixtures/needs/spawn').Runtime} rt */
const fake = (rt) => (rt === 'vitest' ? { on: "(await import('vitest')).vi.useFakeTimers();", off: "(await import('vitest')).vi.useRealTimers();" }
  : rt === 'Bun' ? { on: "require('bun:test').jest.useFakeTimers();", off: "require('bun:test').jest.useRealTimers();" }
    : { on: "require('node:test').mock.timers.enable();", off: "require('node:test').mock.timers.reset();" });
/** @param {import('../fixtures/needs/spawn').Runtime} rt @param {string} b the last step's body, run as an async function on vitest */
const last = (rt, b, opts = OPTS) => (rt === 'vitest'
  ? `runFeatures('features', { a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, async () => { ${b} }); } }, ${opts});\n`
  : call('', b, opts));
/** An end hook of the test file after each test that restores the timers. @param {import('../fixtures/needs/spawn').Runtime} rt */
const restore = (rt) => (rt === 'vitest' ? "(await import('vitest')).afterEach(async () => { " : `require('${rt === 'Bun' ? 'bun:test' : 'node:test'}').afterEach(() => { `) + `${fake(rt).off} });\n`;

for (const lane of /** @type {const} */ (['Node', 'Bun', 'Bun (plain)', 'Deno', 'vitest', 'vitest (no reporter)'])) {
  const rt = lane.startsWith('Bun') ? 'Bun' : lane.startsWith('vitest') ? 'vitest' : /** @type {'Node' | 'Deno'} */ (lane);
  const plain = lane === 'Bun (plain)';
  const extra = plain ? { bun: 'plain' } : lane === 'vitest (no reporter)' ? { noReporter: true } : {};
  const opts = plain ? '{}' : OPTS;
  const rows = plain ? 'older' : 'passed,passed';
  test(`E35 on ${lane}: fake timers left on by the last step, or restored after each test, end green with the manifest placed`, { ...LIMIT, skip: lane === 'Deno' && DENO_SKIP }, () => {
    green('left on', run(rt, last(rt, fake(rt).on, opts), extra), rows);
    green('restored after each test', run(rt, restore(rt) + last(rt, fake(rt).on, opts), extra), rows);
  });
}

test('E35 on Deno: fake timers for setTimeout alone, or setImmediate alone, do not keep the process', { ...LIMIT, skip: DENO_SKIP }, () => {
  for (const api of ['setTimeout', 'setImmediate']) {
    green(api, run('Deno', last('Deno', `require('node:test').mock.timers.enable({ apis: ['${api}'] });`)), 'passed,passed');
  }
});

// The trial's control runs: honest, green before. They were red on Bun's check under the first form, which raced also
// with real timers: the early end of the turn made a finished timer of 0 ms look pending.
for (const [what, b] of /** @type {[string, string][]} */ ([
  ['the last step leaves a timer of 0 ms', 'setTimeout(() => {}, 0);'],
  ['the last step puts its own pass-through function over setTimeout, then a timer of 0 ms', 'const own = globalThis.setTimeout; globalThis.setTimeout = (...a) => own(...a); setTimeout(() => {}, 0);'],
])) {
  test(`E35 control on Bun through the check and plain Bun: ${what}: green`, LIMIT, () => {
    for (let i = 0; i < 6; i++) {
      green(`check, run ${i + 1}`, run('Bun', call('', b)), 'passed,passed');
      green(`plain, run ${i + 1}`, run('Bun', call('', b, '{}'), { bun: 'plain' }), 'older');
    }
  });
}

// The race that stands in for the turn runs only while the timers are faked: with real timers the code is the turn.
test('E35 control on Node and Bun: with real timers the runner\'s waiting turn reads nothing', LIMIT, () => {
  // The runner keeps the `stat` it found at load: the count is put there first, and a second copy of the runner loaded.
  const count = `const p = require('node:fs').promises; const real = p.stat; const at = require.resolve(${INDEX});\n`
    + "p.stat = (...a) => { if (a[0] === at) console.log('gnt-turn-read'); return real(...a); };\ndelete require.cache[at];\n";
  const body = (/** @type {string} */ opts) => `${count}require(at).${call('', '', opts)}`;
  for (const [lane, r] of [['Node', run('Node', body(OPTS))], ['Bun', run('Bun', body('{}'), { bun: 'plain' })]]) {
    assert.strictEqual(r.status, 0, `${lane}:\n${r.out}`);
    assert.ok(!r.out.includes('gnt-turn-read'), `${lane}:\n${r.out}`);
  }
});

// First review, F3: what stands in for the turn while the timers are faked ran through a function a step may have
// replaced, and read a folder that Deno may not have the right to read; a rejection failed the scenario.
for (const mode of /** @type {NodeMode[]} */ (['node --test', 'node <file>'])) {
  test(`E35 on ${mode}: fake timers beside a mocked fs.promises.stat that rejects, both restored after each test, end green`, LIMIT, () => {
    const body = `${HEAD}const { mock } = t;\nt.afterEach(() => { mock.timers.reset(); mock.restoreAll(); });\n`
      + call('', "mock.timers.enable({ apis: ['setTimeout'] }); mock.method(require('fs').promises, 'stat', async () => { throw new Error('a fake stat'); });");
    green(mode, runNode(mode, body), 'passed,passed');
  });
}

/**
 * A Deno run with the right to read the feature folder, the manifest's folder and the test file, and not the working
 * folder. `installed`: the runner is a package under node_modules, which Deno loads with no read right at all.
 * @param {string} b the last step's body, run as an async function @param {boolean} [installed]
 */
function denoNarrow(b, installed = false) {
  const body = `runFeatures('features', { a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, async () => { ${b} }); } }, { manifest: 'out/m.ndjson' });\n`;
  const { dir, entry } = writeCase('Deno', { features: { 'a.feature': FEATURE }, files: { 'out/m.ndjson': SEED }, body });
  try {
    const read = [`${dir}/features`, `${dir}/out`, `${dir}/${entry}`, path.join(ROOT, 'package.json')];
    if (installed) {
      const pkg = path.join(dir, 'node_modules', 'gherkin-node-test');
      fs.mkdirSync(pkg, { recursive: true });
      for (const f of ['index.js', 'package.json']) fs.copyFileSync(path.join(ROOT, f), path.join(pkg, f));
      fs.writeFileSync(path.join(dir, entry), `const { runFeatures } = require('gherkin-node-test');\n${body}`);
    } else read.push(path.join(ROOT, 'index.js'));
    const env = { ...process.env, NO_COLOR: '1' };
    const r = spawnSync('deno', ['test', '--no-check', `--allow-read=${read.join(',')}`, '--allow-env', `--allow-write=${dir}/out`, `./${entry}`], { cwd: dir, encoding: 'utf8', env, timeout: 120000 });
    return { status: r.status, out: r.stdout + r.stderr, manifest: fs.readFileSync(path.join(dir, 'out', 'm.ndjson'), 'utf8') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const ALL_FAKE = "require('node:test').mock.timers.enable();";

test('E35 on Deno: a replaced setTimeout, with the right to read only the folders the run needs, ends green', { ...LIMIT, skip: DENO_SKIP }, () => {
  green('the runner beside the case', denoNarrow('globalThis.setTimeout = () => 0;'), 'passed,passed');
});

test('E35 on Deno: fake timers left on end green where the working folder may not be read', { ...LIMIT, skip: DENO_SKIP }, () => {
  green('all timers faked', denoNarrow(ALL_FAKE), 'passed,passed');
});

test('E35 on Deno: fake timers beside a replaced fs.promises.stat, both left on, end green', { ...LIMIT, skip: DENO_SKIP }, () => {
  green('all timers faked, stat replaced', run('Deno', last('Deno', `${ALL_FAKE} require('node:fs').promises.stat = async () => { throw new Error('a fake stat'); };`)), 'passed,passed');
});

test('E35 on Deno: a replaced setTimeout, the runner installed under node_modules with no right to read it, ends green', { ...LIMIT, skip: DENO_SKIP }, () => {
  green('installed', denoNarrow('globalThis.setTimeout = () => 0;', true), 'passed,passed');
});

// --- Unit 39: on Bun the runner does not make `bun test` run the file's exit listeners ---
//
// Bun 1.4.5 skips a test file's `process.on('exit')` listeners at a natural end unless the file used an API of
// `node:test` (read in its source; its documentation does not say so). 0.12.1 used none there.

const LISTENS = (/** @type {string} */ what) => `process.on('exit', () => { ${what} });\n`;
const PLAIN_RED = "require('bun:test').test('a plain test that fails', () => { throw new Error('FIXTURE: plain red'); });\n";
const PLAIN_GREEN = "require('bun:test').test('a plain test that passes', () => {});\n";
/** Both steps defined, or `b` left out. @param {boolean} both */
const bunCall = (both) => `runFeatures('features', { a: (r) => { r.define(/^a$/, () => {}); ${both ? 'r.define(/^b$/, () => {}); ' : ''}} }, {});\n`;
/** What must be red, and what its report holds. @type {[string, string, RegExp][]} */
const BUN_REDS = [
  ['a step with no definition', bunCall(false), /unbound steps would register as TODO/],
  ['a failing test of the file\'s own', bunCall(true) + PLAIN_RED, /FIXTURE: plain red/],
];
/** Where the listener stands. `other`: in another test file of the same run. @type {[string, (body: string) => { body: string, entries?: Record<string, string> }][]} */
const BUN_LISTENERS = [
  ['a listener registered before the runner', (b) => ({ body: LISTENS('process.exitCode = 0;') + b })],
  ['a listener registered after the runner', (b) => ({ body: b + LISTENS('process.exitCode = 0;') })],
  ['a listener in another test file', (b) => ({ body: '', entries: { a: LISTENS('process.exitCode = 0;') + PLAIN_GREEN, b } })],
  ['an earlier listener that calls process.exit(0)', (b) => ({ body: LISTENS('process.exit(0);') + b })],
];

for (const bun of /** @type {const} */ (['plain', 'check'])) {
  for (const [where, place] of BUN_LISTENERS) {
    test(`unit 39 on ${bun === 'check' ? 'Bun through the check' : 'plain Bun'}: a step with no definition, and a failing test of the file's own, are red beside ${where}`, LIMIT, () => {
      for (const [what, body, report] of BUN_REDS) {
        const c = place(body);
        const r = run('Bun', c.body, { bun, ...(c.entries ? { entries: c.entries } : {}) });
        assert.notStrictEqual(r.status, 0, `${what} must be red:\n${r.out}`);
        assert.match(r.out, report, what);
      }
    });
  }
}

test('unit 39: a clean run beside a listener that sets process.exitCode = 1 is green on plain Bun (as 0.12.1) and through the check, with a manifest placed where one is asked for, and red on Node (Node\'s own behaviour)', LIMIT, () => {
  const FAILS = LISTENS('process.exitCode = 1;');
  const bun = run('Bun', FAILS + bunCall(true) + PLAIN_GREEN, { bun: 'plain' });
  assert.strictEqual(bun.status, 0, `plain Bun:\n${bun.out}`);
  green('the check, no manifest asked for', run('Bun', FAILS + bunCall(true) + PLAIN_GREEN, { bun: 'check' }), 'older');
  green('the check, the listener before the runner', run('Bun', FAILS + call(), { bun: 'check' }), 'passed,passed');
  green('the check, the listener after the runner', run('Bun', call() + FAILS, { bun: 'check' }), 'passed,passed');
  const node = run('Node', FAILS + bunCall(true));
  assert.notStrictEqual(node.status, 0, `Node:\n${node.out}`);
});

test('unit 39 on plain Bun: a scenario the test file skipped is still red, beside a listener that sets process.exitCode = 0', LIMIT, () => {
  const body = LISTENS('process.exitCode = 0;') + "const { test: t } = require('bun:test');\n"
    + `const bound = require(${INDEX}).bindRunner(Object.assign((n, fn) => (n.includes('one') ? t.skip(n, fn) : t(n, fn)), { skip: t.skip, todo: t.todo }));\n`
    + bunCall(true).replace('runFeatures(', 'bound.runFeatures(').replace("'features'", "require('node:path').resolve('features')");
  const r = run('Bun', body, { bun: 'plain' });
  assert.notStrictEqual(r.status, 0, `must be red:\n${r.out}`);
  assert.match(r.out, /error\[untagged-skip\]/);
});

// Inside a running test of `node:test` the skip hook is `node:test`'s: it belongs to that test, so its failure is that
// test's, and it speaks before an end hook the test registers later. As `bun:test`'s afterAll it ran after those hooks:
// one that exits ended the run with the line lost. `left`: the body leaves scenario "one" out; `tail`: what it does last.
const BOUND_INSIDE = (/** @type {string} */ first, /** @type {boolean} */ left, tail = '') => `${first}require('node:test').test('binds inside a test of node:test', async () => {\n  const q = [];\n`
  + `  const bound = require(${INDEX}).bindRunner(Object.assign((n, ...x) => { if (${left ? "!n.includes('one')" : 'true'}) q.push(x.find((f) => typeof f === 'function')); }, { skip() {}, todo() {} }));\n`
  + `  ${bunCall(true).replace('runFeatures(', 'bound.runFeatures(').replace("'features'", "require('node:path').resolve('features')")}`
  + `  for (const f of q) await f();\n  ${tail}\n});\n`;

test('unit 39 on Bun: a bound call made inside a running test of node:test ends green; where the test left a scenario out, that test fails, and the line is printed before a later end hook of the test exits', LIMIT, () => {
  for (const bun of /** @type {const} */ (['plain', 'check'])) {
    const clean = run('Bun', BOUND_INSIDE('', false), { bun });
    assert.strictEqual(clean.status, 0, `${bun}: a clean call must be green:\n${clean.out}`);
    const left = run('Bun', BOUND_INSIDE('', true), { bun });
    assert.notStrictEqual(left.status, 0, `${bun}: must be red:\n${left.out}`);
    assert.strictEqual(lines(left, 'untagged-skip').length, 1, `${bun}:\n${left.out}`);
    assert.match(left.out, /\b0 pass\n\s*1 fail\b/, `${bun}: the failure is the test's own`);
    const exits = run('Bun', BOUND_INSIDE('', true, "require('node:test').after(() => { process.exit(0); });"), { bun });
    assert.strictEqual(lines(exits, 'untagged-skip').length, 1, `${bun}: the line comes before the exit:\n${exits.out}`);
  }
});

// A Bun whose `node:test` has no getTestContext cannot be asked: `bun:test`'s afterAll is used, which through `done`
// does not hang the running test, and the skip is still judged.
test('unit 39 on plain Bun, where node:test has no getTestContext: a bound call made inside a running test of node:test ends green, and is red where the test left a scenario out', LIMIT, () => {
  const none = "require('node:test').getTestContext = undefined;\n";
  const clean = run('Bun', BOUND_INSIDE(none, false), { bun: 'plain' });
  assert.strictEqual(clean.status, 0, `must be green:\n${clean.out}`);
  const left = run('Bun', BOUND_INSIDE(none, true), { bun: 'plain' });
  assert.notStrictEqual(left.status, 0, `must be red:\n${left.out}`);
  assert.strictEqual(lines(left, 'untagged-skip').length, 1, left.out);
});

const HOOK = (/** @type {string} */ what) => `require('bun:test').afterAll(() => { ${what} });\n`;

test('unit 39 on Bun: in a run red by untagged-skip, an end hook the test file registered after the call still runs', LIMIT, () => {
  const body = "const { test: t } = require('bun:test');\n"
    + `const bound = require(${INDEX}).bindRunner(Object.assign((n, fn) => (n.includes('one') ? t.skip(n, fn) : t(n, fn)), { skip: t.skip, todo: t.todo }));\n`
    + bunCall(true).replace('runFeatures(', 'bound.runFeatures(').replace("'features'", "require('node:path').resolve('features')")
    + HOOK("console.log('MARK: the later end hook ran');");
  for (const bun of /** @type {const} */ (['plain', 'check'])) {
    const r = run('Bun', body, { bun });
    assert.notStrictEqual(r.status, 0, `${bun}: must be red:\n${r.out}`);
    assert.match(r.out, /error\[untagged-skip\]/, bun);
    assert.ok(r.out.includes('MARK: the later end hook ran'), `${bun}: the later end hook runs:\n${r.out}`);
    assert.match(r.out, /Unhandled error between tests/, bun);
  }
});

// With a manifest asked for, the pending-timer judgement turns a Bun run red by `process.exitCode` alone, which a later end
// hook of the file can set back: there the listeners keep running, and the exit judge sets it again. With none the hook fails.
for (const bun of /** @type {const} */ (['plain', 'check'])) {
  // With a manifest the placing judges the timers, inside the last scenario; with none, the runner's end hook does.
  test(`unit 39 on ${bun === 'check' ? 'Bun through the check' : 'plain Bun'}: a pending timer stays red although a later end hook sets process.exitCode = 0, with a manifest asked for and with none`, LIMIT, () => {
    for (const opts of ['{}', OPTS]) {
      const r = run('Bun', call(PENDING, '', opts) + HOOK('process.exitCode = 0;'), { bun });
      assert.notStrictEqual(r.status, 0, `${opts}: must be red:\n${r.out}`);
      assert.strictEqual(lines(r, 'pending-timer').length, 1, `${opts}:\n${r.out}`);
    }
  });
}
