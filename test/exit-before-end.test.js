// @ts-check
'use strict';
// test/exit-before-end.test.js -- a success exit before the run has ended (D175, D176; unit 33).
//
// Something ends the process with the success code while no scenario is running and none has failed, and a scenario
// of the run has no outcome yet, or a check of the runner's own has not run. Where the runner can tell a whole run
// from a selected one (Node by its flags; Bun through the check) the run is red with one `early-exit` line; where it
// cannot (Deno, plain Bun) the run is not judged: those rows are pinned in test/gaps-deno.test.js and
// test/gaps-bun.test.js. Each row builds a small suite from code in a folder of its own (fixtures/needs/spawn.js) and
// starts a real process of the runtime it names.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { refusalFrame } = require('../index');
const { runCase, writeCase } = require('../fixtures/needs/spawn');
const { skipBody, MANIFEST, SEED } = require('../fixtures/needs/skipcase');
const { isolationNoneFlag, childNode, childBunIs } = require('../fixtures/child-env');

const LIMIT = { timeout: 280000 };
const DENO_SKIP = spawnSync('deno', ['--version'], { encoding: 'utf8' }).status !== 0 && 'deno not available';
const TAIL = 'The run is red. Remove the exit call.';
/** D187: the ending of the first clause only. */
const TAIL_RUNNING = 'The run is red. Remove the exit call, or let the step fail.';
const UNRUN = `gherkin-node-test: error[early-exit]: the process ended early, with code 0, before every scenario had run. ${TAIL}`;
const UNCHECKED = `gherkin-node-test: error[early-exit]: the process ended early, with code 0, before every check of the runner had run. ${TAIL}`;
const THREE = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n  Scenario: the counter is shown\n    Given a thing\n';
const WITH = `{ manifest: ${JSON.stringify(MANIFEST)} }`;
/** Step code that counts the scenarios that ran, for the hook below. */
const COUNT = '{ sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; }); } }';

/** The same, and it says so itself: Node's report is lost when the process is ended. */
const SAID = COUNT.replace('; });', "; console.log('step ' + globalThis.ran); });");
/** An end hook of the test file that ends the process with 0, and says that it did. */
const LEAVE = "require('node:test').after(() => { console.log('leaving'); process.exit(0); });\n";
/** How many scenarios ran (SAID). @param {{ out: string }} r */
const steps = (r) => (r.out.match(/step \d/g) ?? []).length;

/** A call with no manifest bound to a runner that never runs a body. */
const STUB = `const stub = Object.assign(() => {}, { skip() {}, todo() {} });\nrequire(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(stub).runFeatures('features', ${COUNT}, {});\n`;

/** The lines of the runner about an early exit. @param {{ out: string }} r */
const early = (r) => r.out.split('\n').filter((l) => l.includes('error[early-exit]')).map((l) => l.trim());

/**
 * A test file that calls runFeatures on the runtime's own runner, and whose own hook after each test ends the process
 * once `at` scenarios have run: an exit between two scenarios, in no scenario's life.
 * @param {'Node' | 'Bun'} rt @param {{ at: number, code: number, opts: string, call?: string }} how
 */
const hookBody = (rt, how) => `const { afterEach } = require(${rt === 'Bun' ? "'bun:test'" : "'node:test'"});\n`
  + `afterEach(() => { if (globalThis.ran === ${how.at} && !globalThis.left) { globalThis.left = true; console.log('leaving'); process.exit(${how.code}); } });\n`
  + (how.call ?? `runFeatures('features', ${COUNT}, ${how.opts});\n`);
/** The same exit from a wrapper bound with bindRunner, right after the body of the first scenario. @param {'Node' | 'Bun' | 'Deno' | 'vitest'} rt @param {number} code @param {string} opts */
const wrapperBody = (rt, code, opts) => skipBody(rt, { shape: 'wrapper', match: ['no such title'], opts, exitAfter: { match: 'confined', code } });

/** @param {import('../fixtures/needs/spawn').Runtime} rt @param {string} body @param {Record<string, any>} [extra] */
const run = (rt, body, extra = {}) => runCase(rt, { features: { 'sandbox.feature': THREE }, files: { [MANIFEST]: SEED }, body, read: [MANIFEST, `${MANIFEST}.pending`], ...extra });
/** @param {any} r */
const pendingOf = (r) => (r.pending ? r.pending[MANIFEST] : r.read[`${MANIFEST}.pending`]);

/** D18's two clauses, for a scenario of the suite above. @param {'running' | 'failed'} when @param {string} title */
const d18 = (when, title) => `gherkin-node-test: error[early-exit]: the process ended early, with code 0, ${when === 'running'
  ? `while the scenario "Sandboxed :: ${title}" was running` : `after the scenario "Sandboxed :: ${title}" had failed`}. ${when === 'running' ? TAIL_RUNNING : TAIL}`;
/** D176, D187: the clause of a failed check of the runner's own. @param {string} title */
const failedCheck = (title) => `gherkin-node-test: error[early-exit]: the process ended early, with code 0, after the runner's own check "${title}" had failed. ${TAIL}`;

/** Red, the one line, the older manifest byte for byte, no pending file. @param {string} what @param {any} r @param {string} line */
function redWithLine(what, r, line) {
  assert.ok(r.status !== 0 && r.status !== null, `${what} must be red:\n${r.out}`);
  assert.deepStrictEqual(early(r), [line], `${what}: one early-exit line:\n${r.out}`);
  assert.ok(!r.out.includes('untagged-skip'), `${what}: the unrun scenarios are not named as skipped by the test file:\n${r.out}`);
  assert.strictEqual(r.read[MANIFEST], SEED, `${what}: the older manifest stays byte for byte`);
  assert.ok(!pendingOf(r), `${what}: no pending file is left: ${pendingOf(r)}`);
}

/** D185: red, the one line, the older manifest stays, the pending file is left and the notice says why. @param {string} what @param {any} r @param {string} line */
function redWithheld(what, r, line) {
  assert.ok(r.status !== 0 && r.status !== null, `${what} must be red:\n${r.out}`);
  assert.deepStrictEqual(early(r), [line], `${what}: one early-exit line:\n${r.out}`);
  assert.strictEqual(r.read[MANIFEST], SEED, `${what}: the older manifest stays byte for byte`);
  assert.ok(pendingOf(r), `${what}: the pending file stays (D132)`);
  assert.ok(r.out.includes('was withheld: the run is red and no row of it reads failed.'), `${what}:\n${r.out}`);
}

/** Red, and the runner's only named line is this one. @param {string} what @param {{ status: number | null, out: string }} r @param {string} line */
function redOnce(what, r, line) {
  assert.ok(r.status !== 0 && r.status !== null, `${what} must be red:\n${r.out}`);
  assert.deepStrictEqual(named(r), [line], `${what}: one line:\n${r.out}`);
}
/** Every line of the runner's that carries a refusal's name. @param {{ out: string }} r */
const named = (r) => r.out.split('\n').filter((l) => /gherkin-node-test: .*error\[/.test(l)).map((l) => l.trim().replace(/^# /, ''));

test('the two clauses of the early-exit message, in the words of D175 and D176', () => {
  const { refusalText } = refusalFrame;
  assert.strictEqual(`gherkin-node-test: ${refusalText('early-exit', null, { scenario: null, when: 'unrun' })}`, UNRUN);
  assert.strictEqual(`gherkin-node-test: ${refusalText('early-exit', null, { scenario: null, when: 'unchecked' })}`, UNCHECKED);
  // D187: five middle parts, two endings.
  assert.strictEqual(`gherkin-node-test: ${refusalText('early-exit', null, { scenario: 'Sandboxed :: a', when: 'running' })}`, d18('running', 'a'));
  assert.strictEqual(`gherkin-node-test: ${refusalText('early-exit', null, { scenario: 'Sandboxed :: a', when: 'failed' })}`, d18('failed', 'a'));
  assert.strictEqual(`gherkin-node-test: ${refusalText('early-exit', null, { check: 'a check', when: 'failed-check' })}`, failedCheck('a check'));
});

for (const [shape, body] of /** @type {[string, (opts: string) => string][]} */ ([
  ['a hook of the test file beside the runtime\'s own runner', (opts) => hookBody('Node', { at: 1, code: 0, opts })],
  ['a wrapper bound with bindRunner', (opts) => wrapperBody('Node', 0, opts)],
  ['the test file\'s top level, after the call', (opts) => `runFeatures('features', ${COUNT}, ${opts});\nprocess.exit(0);\n`],
])) {
  test(`D175 on Node: an exit with 0 before every scenario has run (${shape}) is red with one line, with and without a manifest; an older manifest stays`, LIMIT, () => {
    redWithLine('with a manifest', run('Node', body(WITH)), UNRUN);
    redWithLine('without a manifest', run('Node', body('{}')), UNRUN);
  });
}

for (const [shape, body] of /** @type {[string, (opts: string) => string][]} */ ([
  ['a hook of the test file beside Bun\'s own runner', (opts) => hookBody('Bun', { at: 1, code: 0, opts })],
  ['a wrapper bound with bindRunner', (opts) => wrapperBody('Bun', 0, opts)],
])) {
  test(`D175 on Bun through the check: an exit with 0 after the first of three scenarios (${shape}) is red with one line, with and without a manifest; an older manifest stays`, LIMIT, () => {
    redWithLine('with a manifest', run('Bun', body(WITH), { bun: 'check' }), UNRUN);
    redWithLine('without a manifest', run('Bun', body('{}'), { bun: 'check' }), UNRUN);
  });
}

// D18 keeps its clauses and its precedence over D175's. The exit judge's own marker watches only scenarios the runtime's
// own runner runs, and on Bun through the check not those of a call with a manifest either (older than unit 33: the call's
// registration is wrapped once more there); what the recorder of a call that was cut knows chooses the words.
for (const rt of /** @type {const} */ (['Node', 'Bun'])) {
  const where = rt === 'Bun' ? 'Bun through the check' : 'Node';
  const extra = rt === 'Bun' ? { bun: 'check' } : {};
  /** @type {[string, (definers: string, opts: string) => string][]} */
  const calls = [
    ['a wrapper bound with bindRunner', (definers, opts) => skipBody(rt, { shape: 'wrapper', match: ['no such title'], definers, opts })],
    ['the runtime\'s own runner', (definers, opts) => `runFeatures('features', ${definers}, ${opts});\n`],
  ];
  for (const [shape, call] of calls) {
    test(`D18 and D175 on ${where}: an exit with 0 INSIDE a step (${shape}) is red by the clause that names the running scenario, with and without a manifest`, LIMIT, () => {
      const definers = '{ sandbox: (reg) => { reg.define(/^a thing$/, () => { process.exit(0); }); } }';
      for (const opts of [WITH, '{}']) redWithLine(opts, run(rt, call(definers, opts), extra), d18('running', 'a sandboxed run is confined'));
    });
    test(`D18 and D175 on ${where}: a scenario fails, then an exit with 0 before the others have run (${shape}): red by the clause that names the failed scenario, with and without a manifest`, LIMIT, () => {
      const definers = "{ sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; throw new Error('broken on purpose'); }); } }";
      for (const opts of [WITH, '{}']) redWithLine(opts, run(rt, hookBody(rt, { at: 1, code: 0, opts, call: call(definers, opts) }), extra), d18('failed', 'a sandboxed run is confined'));
    });
  }
}

test('D18 and D176 on Node: the call\'s one scenario fails and the exit comes before the call\'s own checks ran: the clause of the failed scenario, not the second clause', LIMIT, () => {
  // The scenarios are registered first here: a wrapper holds the call's own checks back until the call has returned.
  const body = `const { test } = require('node:test');\nconst held = [];\n`
    + "const later = Object.assign((name, fn) => { if (name.startsWith('Sandboxed :: ')) test(name, fn); else held.push(() => test(name, fn)); }, { skip: test.skip, todo: test.todo });\n"
    + "require('node:test').afterEach(() => { if (globalThis.ran === 1) process.exit(0); });\n"
    + `require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(later).runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = 1; BREAK }); } }, OPTS);\nfor (const h of held) h();\n`;
  const one = { features: { 'sandbox.feature': 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n' } };
  const failing = body.replace('BREAK', "throw new Error('broken on purpose');");
  // D179, D185 (unit 36): every scenario has run, so the manifest is placed during the exit: a row reads failed.
  const placed = run('Node', failing.replace('OPTS', WITH), one);
  redOnce('failed, with a manifest', placed, d18('failed', 'a sandboxed run is confined'));
  assert.ok(String(placed.read[MANIFEST]).includes('"status":"failed"'), `${placed.read[MANIFEST]}`);
  redWithLine('failed, without', run('Node', failing.replace('OPTS', '{}'), one), d18('failed', 'a sandboxed run is confined'));
  // The same file with the scenario passing: every scenario passed, no check ran: the second clause (D176).
  redWithheld('passed, with a manifest', run('Node', body.replace('BREAK', '').replace('OPTS', WITH), one), UNCHECKED);
  redWithLine('passed, without', run('Node', body.replace('BREAK', '').replace('OPTS', '{}'), one), UNCHECKED);
});

test('Bun through the check: the exit judge a bound call installs judges the exit alone: a timer a scenario of such a call leaves pending stays unjudged with no manifest, as before (unit 10), at a natural end and at a user\'s exit after every scenario; the same exit before the end is red', LIMIT, () => {
  const definers = '{ sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; setTimeout(() => {}, 60000); }); } }';
  const call = skipBody('Bun', { shape: 'wrapper', match: ['no such title'], definers, opts: '{}' });
  for (const [what, body] of [['a natural end', call], ['an end hook that exits with 0', `require('bun:test').afterAll(() => { console.log('leaving'); process.exit(0); });\n${call}`]]) {
    const r = run('Bun', body, { bun: 'check' });
    // D177 (unit 36): with the exit Bun writes no report, so the check is red; the timer is not judged either way.
    if (what === 'a natural end') assert.ok(r.status === 0 && !r.out.includes('error['), `${what}: green, no line:\n${r.out}`);
    else assert.ok(r.status !== 0 && named(r).length === 1 && r.out.includes(NO_REPORT), `${what}: red by the report alone:\n${r.out}`);
    assert.ok(!r.out.includes('pending-timer'), r.out);
    assert.strictEqual(r.out.includes('leaving'), what !== 'a natural end', `${what}: the exit call was reached where there is one:\n${r.out}`);
  }
  redWithLine('the exit after the first scenario', run('Bun', hookBody('Bun', { at: 1, code: 0, opts: '{}', call }), { bun: 'check' }), UNRUN);
});

test('D175 on Bun through the check: an explicit exit in a user end hook after a test-file skip is red by early-exit, the skip not named, with and without a manifest (as on Node, test/untagged-skip.test.js)', LIMIT, () => {
  for (const opts of [WITH, '{}']) {
    const body = `require('bun:test').afterAll(() => process.exit(0));\n${skipBody('Bun', { shape: 'wrapper', match: ['a sandboxed run is confined'], opts })}`;
    redWithLine(opts, run('Bun', body, { bun: 'check' }), UNRUN);
  }
});

test('D175 on Bun through the check: a run the check was given a name filter for is a selected run: not judged (green, no line)', LIMIT, () => {
  // Bun's own runner: its scenarios install the exit judge whatever the check's mark says, so only the reading of the
  // mark keeps this run from being judged (a bound wrapper in a partial run installs no judge at all).
  for (const body of [hookBody('Bun', { at: 1, code: 0, opts: '{}' }), wrapperBody('Bun', 0, '{}')]) {
    const r = run('Bun', body, { bun: 'check', args: ['-t', 'definers|definitions|confined|saved'] });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(early(r), []);
    assert.ok(r.out.includes('leaving'), `the exit call was reached:\n${r.out}`);
  }
});

test('D175 on Node: a run a name pattern or a skip pattern selected is not judged: the same exit stays green, with no line', LIMIT, () => {
  for (const flag of ['--test-name-pattern=definers|definitions|confined|saved', '--test-skip-pattern=the counter is shown']) {
    const r = run('Node', wrapperBody('Node', 0, WITH), { args: [flag] });
    assert.strictEqual(r.status, 0, `${flag}:\n${r.out}`);
    assert.deepStrictEqual(early(r), [], flag);
    assert.ok(r.out.includes('leaving'), `${flag}: the exit call was reached:\n${r.out}`);
    assert.strictEqual(r.read[MANIFEST], SEED, `${flag}: the older manifest stays`);
  }
});

/**
 * The unit's suite run directly (`node file`), as the runtime's own process. `files`: more files of the folder; `start`: what
 * `node` is given in the test file's place, one array for each run in the same folder (the last run's result is returned).
 * @param {string} body @param {string[]} flags @param {Record<string, string>} [more] @param {Record<string, string>} [files] @param {string[][]} [start]
 */
function direct(body, flags, more = {}, files = {}, start = undefined) {
  const { dir, entry } = writeCase('Node', { features: { 'sandbox.feature': THREE }, files: { [MANIFEST]: SEED, ...files }, body });
  try {
    /** @type {Record<string, string | undefined>} */
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const runs = (start ?? [[entry]]).map((what) => spawnSync('node', [...flags, ...what], { cwd: dir, encoding: 'utf8', env: { ...env, ...more }, timeout: 120000 }));
    const r = runs[runs.length - 1];
    return { status: r.status, out: r.stdout + r.stderr, manifest: fs.readFileSync(path.join(dir, MANIFEST), 'utf8'), before: runs.slice(0, -1).map((x) => ({ status: x.status, out: x.stdout + x.stderr })) };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// Fix round after the first review (F1): Node applies the flags of NODE_OPTIONS to a test file run directly and puts them in no
// command line; the runner reads them there. `node --test` hands them on to the test file's process as flags.
test('D175 on Node: a filter given in NODE_OPTIONS to a test file run directly is read as a selection: an exit with 0 after every selected scenario is green with no line, and with a manifest the scenarios left out are not named as skipped by the test file; the same file without it, cut, is red (the control)', LIMIT, (t) => {
  redOnce('the control', direct(hookBody('Node', { at: 1, code: 0, opts: '{}' }), []), UNRUN);
  for (const given of ['--test-name-pattern=confined', '--test-name-pattern "is confined"', '"--test-name-pattern=is confined"', '--test-skip-pattern="counter is"', '--no-warnings --test-name-pattern=confined']) {
    const r = direct(`${LEAVE}runFeatures('features', ${SAID}, {});\n`, [], { NODE_OPTIONS: given });
    // A Node that takes no such flag in NODE_OPTIONS: no such run exists. Said as a skip, never a silent pass.
    if (r.status === 9 && /--test-(name|skip)-pattern\S* is not allowed in NODE_OPTIONS/.test(r.out)) return t.skip('this Node takes no test filter in NODE_OPTIONS');
    assert.ok(steps(r) === 1 && r.out.includes('leaving'), `${given}: the selected scenario alone ran, then the exit:\n${r.out}`);
    assert.ok(r.status === 0 && named(r).length === 0, `${given}:\n${r.out}`);
    const natural = direct(`runFeatures('features', ${SAID}, ${WITH});\n`, [], { NODE_OPTIONS: given });
    assert.ok(steps(natural) === 1 && natural.status === 0 && named(natural).length === 0 && natural.manifest === SEED, `${given}, a natural end:\n${natural.out}`);
  }
});

test('D175 on Node: an exit with the failure code 3 between scenarios keeps its code, with no line of the runner', LIMIT, () => {
  // Run directly: under `node --test` the parent reports any failing child as 1.
  const r = direct(hookBody('Node', { at: 1, code: 3, opts: WITH }), []);
  assert.strictEqual(r.status, 3, r.out);
  assert.deepStrictEqual(early(r), []);
  assert.strictEqual(r.manifest, SEED);
});

test('D57 and D176 on Node: every scenario passed and every check ran, then the user\'s end hook ends the process with 0: green, no line, the manifest placed (the control)', LIMIT, () => {
  const r = run('Node', `${LEAVE}runFeatures('features', ${COUNT}, ${WITH});\n`);
  assert.ok(r.out.includes('leaving'), r.out);
  assert.strictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(early(r), []);
  assert.strictEqual((String(r.read[MANIFEST]).match(/"status":"passed"/g) ?? []).length, 3, `the three rows of this run are placed:\n${r.read[MANIFEST]}`);
});

test('D175 on Node: two runFeatures calls in one test file and an exit after the first call\'s scenarios: red by the first clause; the second call\'s older manifest stays, the first call\'s own is placed (D152)', LIMIT, () => {
  const a = 'Feature: A\n  Scenario: a first\n    Given a thing\n  Scenario: a second\n    Given a thing\n';
  const b = 'Feature: B\n  Scenario: b first\n    Given a thing\n';
  const def = (/** @type {string} */ k) => COUNT.replace('sandbox', k);
  // Through bindRunner: the runtime's own runner refuses a second call in one test file ("one call per test file").
  const call = `const bound = require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(require('node:test').test);\n`
    + `bound.runFeatures('fa', ${def('a')}, { manifest: 'fa/m.ndjson' });\nbound.runFeatures('fb', ${def('b')}, { manifest: 'fb/m.ndjson' });\n`;
  const r = runCase('Node', { files: { 'fa/a.feature': a, 'fb/b.feature': b, 'fa/m.ndjson': SEED, 'fb/m.ndjson': SEED },
    body: hookBody('Node', { at: 2, code: 0, opts: '', call }), read: ['fa/m.ndjson', 'fb/m.ndjson', 'fb/m.ndjson.pending'] });
  assert.ok(r.status !== 0 && r.status !== null, r.out);
  assert.deepStrictEqual(early(r), [UNRUN], r.out);
  assert.strictEqual(r.read['fb/m.ndjson'], SEED, 'the call that did not run places nothing');
  assert.ok(!r.read['fb/m.ndjson.pending'], 'and writes no pending file');
  // DECIDED IN THE BUILD (unit 33), a question for the owner: a manifest answers for its own call (D152), so the call
  // whose scenarios and checks all ran places its own on this red run.
  assert.strictEqual((String(r.read['fa/m.ndjson']).match(/"status":"passed"/g) ?? []).length, 2, `the first call's manifest:\n${r.read['fa/m.ndjson']}`);
});

test('D176 on Node: every scenario has its outcome from registration and the exit comes before the call\'s own checks ran: red by the second clause; an older manifest stays', LIMIT, () => {
  const skipped = 'Feature: Sandboxed\n  @skip\n  Scenario: a sandboxed run is confined\n    Given a thing\n';
  const body = (/** @type {string} */ opts) => `require('node:test').test('the test file ends the process itself', () => { process.exit(0); });\nrunFeatures('features', ${COUNT}, ${opts});\n`;
  redWithheld('with a manifest', run('Node', body(WITH), { features: { 'sandbox.feature': skipped } }), UNCHECKED);
  redWithLine('without a manifest', run('Node', body('{}'), { features: { 'sandbox.feature': skipped } }), UNCHECKED);
  // The control: the same file without the exit is green and places its manifest.
  const control = run('Node', `runFeatures('features', ${COUNT}, ${WITH});\n`, { features: { 'sandbox.feature': skipped } });
  assert.strictEqual(control.status, 0, control.out);
  assert.ok(String(control.read[MANIFEST]).includes('"status":"skipped"'), `the control places its manifest:\n${control.read[MANIFEST]}`);
});

test('Node\'s own --test-force-exit is the run ending, not a cut: a clean run stays green with no line and places its manifest, and a call whose stub ran nothing is judged as at a natural end', LIMIT, () => {
  const r = run('Node', `runFeatures('features', ${COUNT}, ${WITH});\n`, { args: ['--test-force-exit'] });
  assert.strictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(early(r), []);
  assert.strictEqual((String(r.read[MANIFEST]).match(/"status":"passed"/g) ?? []).length, 3, String(r.read[MANIFEST]));
  // Node ends the process by calling process.exit from its own test runner. Read as an exit call, this run would be red.
  const stub = run('Node', `${STUB}require('node:test').test('a test of the file', () => {});\n`, { args: ['--test-force-exit'] });
  assert.strictEqual(stub.status, 0, stub.out);
  assert.deepStrictEqual(early(stub), []);
});

/** The spelling of the flag the Node on the PATH takes (22.17, the floor, has only the experimental one). */
const ISOLATION_NONE = isolationNoneFlag();

test('D175 on Node with --test-isolation=none: two test files in one process, the first ends it after its first scenario: red, one line for the process', LIMIT, () => {
  const b = 'Feature: B\n  Scenario: b first\n    Given a thing\n';
  const r = runCase('Node', { features: { 'sandbox.feature': THREE }, files: { 'fb/b.feature': b }, body: '',
    entries: { a: hookBody('Node', { at: 1, code: 0, opts: '{}' }), b: `runFeatures('fb', ${COUNT.replace('sandbox', 'b')}, {});\n` },
    args: [ISOLATION_NONE] });
  assert.ok(r.status !== 0 && r.status !== null, r.out);
  assert.deepStrictEqual(early(r), [UNRUN], r.out);
  // The first file's call is whole, the second file's has not run: a call of a file that is not the program's first argument is judged too.
  const later = runCase('Node', { features: { 'sandbox.feature': THREE }, files: { 'fb/b.feature': b }, body: '',
    entries: { a: hookBody('Node', { at: 3, code: 0, opts: '{}' }), b: `runFeatures('fb', ${COUNT.replace('sandbox', 'b')}, {});\n` },
    args: [ISOLATION_NONE] });
  assert.ok(later.status !== 0 && later.status !== null, later.out);
  assert.deepStrictEqual(early(later), [UNRUN], later.out);
});

// How the exit function is reached. An ES module's named import of it is a live view of the function, so the runner's
// wrapper is seen through it; a reference the test file saved before the first call is not.
const esm = (/** @type {string} */ opts, /** @type {string} */ exit) => runCase('Node', { features: { 'sandbox.feature': THREE }, files: { [MANIFEST]: SEED, 'esm.mjs': `import gnt from ${JSON.stringify(require('node:url').pathToFileURL(path.join(__dirname, '..', 'index.js')).href)};\n`
  + `import { exit } from 'node:process';\nimport { afterEach } from 'node:test';\n${exit === 'hook' ? 'afterEach(() => { if (globalThis.ran === 1) exit(0); });\n' : ''}`
  + `gnt.runFeatures('features', ${COUNT}, ${opts});\n${exit === 'top' ? 'exit(0);\n' : ''}` }, body: '', entries: {}, args: ['./esm.mjs'], read: [MANIFEST, `${MANIFEST}.pending`] });
test('D175 on Node: an exit through `import { exit } from \'node:process\'` is an explicit exit like process.exit: red with the one line, from a hook and from the top level, with and without a manifest', LIMIT, () => {
  for (const opts of [WITH, '{}']) for (const at of ['hook', 'top']) redWithLine(`${at} ${opts}`, esm(opts, at), UNRUN);
});

test('declared limit: on Node an exit through a reference to process.exit saved before the runFeatures call is not seen as an explicit exit: no early-exit line; the unrun scenarios are named as skipped by the test file where the call asked for a manifest, and the run without one is green', LIMIT, () => {
  const body = (/** @type {string} */ opts) => `const { exit } = process;\nrunFeatures('features', ${COUNT}, ${opts});\nexit.call(process, 0);\n`;
  const asked = run('Node', body(WITH));
  assert.ok(asked.status !== 0 && asked.out.includes('error[untagged-skip]'), asked.out);
  assert.deepStrictEqual(early(asked), []);
  assert.strictEqual(asked.read[MANIFEST], SEED);
  const none = run('Node', body('{}'));
  assert.strictEqual(none.status, 0, none.out);
  assert.deepStrictEqual(early(none), []);
  // The same through a function the test file put in its place, which ends the process after it returned.
  const later = run('Node', `const { exit } = process;\nprocess.exit = (c) => { setImmediate(() => { console.log('leaving'); exit.call(process, c); }); };\nrequire('node:test').afterEach(() => { if (globalThis.ran === 1) { process.exit(0); return new Promise((r) => setTimeout(r, 5000)); } });\nrunFeatures('features', ${COUNT}, ${WITH});\n`);
  assert.ok(later.out.includes('leaving') && later.status !== 0 && later.out.includes('error[untagged-skip]'), later.out);
  assert.deepStrictEqual(early(later), []);
});

// The recorder of a call cannot tell a runner that never runs a body (a stub a test binds) from a run that was cut: with an
// explicit exit the process is red, without one it is not judged for a call with no manifest (D162's older rule).
test('declared consequence on Node: a call bound to a stub that never runs its scenarios counts as a call whose scenarios have not run: an exit with 0 is red, the natural end is not', LIMIT, () => {
  redWithLine('with the exit', run('Node', `${STUB}process.exit(0);\n`), UNRUN);
  const natural = run('Node', STUB);
  assert.strictEqual(natural.status, 0, natural.out);
  assert.deepStrictEqual(early(natural), []);
});

test('D178 on Node: every scenario of a bound runner ran, one failed, then the end hook exits with 0: red by D18 (before unit 36: green, unit 8\'s limit)', LIMIT, () => {
  const definers = "{ sandbox: (reg) => { reg.define(/^a thing$/, () => { throw new Error('broken on purpose'); }); } }";
  const r = run('Node', `${LEAVE}${skipBody('Node', { shape: 'wrapper', match: ['no such title'], definers, opts: '{}' })}`);
  assert.ok(r.out.includes('role: Given') && r.out.includes('leaving'), `the scenarios ran and failed, and the exit call was reached:\n${r.out}`);
  redOnce('a failed stub scenario', r, d18('failed', 'a sandboxed run is confined'));
});

test('declared limit (lower-level-entry): runFeatureFile takes no recorder, so an exit with 0 between its scenarios is not judged: green, no line', LIMIT, () => {
  const index = JSON.stringify(path.join(__dirname, '..', 'index.js'));
  const body = `const reg = new (require(${index}).StepRegistry)();\nreg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; });\n`
    + hookBody('Node', { at: 1, code: 0, opts: '', call: "runFeatureFile('features/sandbox.feature', reg);\n" });
  const r = run('Node', body);
  assert.ok(r.out.includes('leaving'), `the exit call was reached:\n${r.out}`);
  assert.strictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(early(r), []);
});

// vitest turns the exit call into an error of the calling test and goes on: the run is not cut short at all (the other
// scenarios run, and where the calling test is not a scenario of the runner's, the manifest of the red run is placed).
test('vitest: an exit with 0 after the first of three scenarios is red by vitest\'s own message, with no line of the runner', LIMIT, () => {
  const r = run('vitest', wrapperBody('vitest', 0, WITH));
  assert.ok(r.status !== 0 && r.status !== null, r.out);
  assert.deepStrictEqual(early(r), [], r.out);
  assert.match(r.out, /process\.exit unexpectedly called/);
});

// --- The fix round after the first review (scope/0.13/reviews/unit-33-ladder.md) ---------------------------------------

const NODE_HELP = spawnSync('node', ['--help'], { encoding: 'utf8' }).stdout;
/** The options of `node --help` that speak of the test runner or of a configuration file, by name. */
const NODE_FLAGS = new Set([...NODE_HELP.matchAll(/^ {2,}(--[a-z][^ ]*(?:, --[^ ]+)*)/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim().replace(/=.*$/, ''))).filter((x) => /test|config-file/.test(x)));

// F2: which of Node's flags leave a scenario of a test file out. The list is Node's, not this build's: the first test
// compares it with `node --help`, so that a flag Node adds is met here first.
/** Each flag that selects, with the value and the test file that show it. */
const SELECTS = /** @type {Record<string, { value: string, body?: string, own?: boolean }>} */ ({
  '--test-name-pattern': { value: '=confined' },
  '--test-skip-pattern': { value: '=the counter' },
  '--test-only': { value: '' },
  '--test-shard': { value: '=1/2', body: hookBody('Node', { at: 1, code: 0, opts: '{}', call: `runFeatures('features', ${SAID}, {});\n` }).replace('process.exit', "console.log('leaving'); process.exit") },
  '--experimental-test-tag-filter': { value: '=x' },
  '--test-rerun-failures': { value: '=attempts.json', own: true }, // two runs: a test of its own below
});
const DO_NOT_SELECT = ['--test', '--test-concurrency', '--test-coverage-branches', '--test-coverage-exclude', '--test-coverage-functions', '--test-coverage-include',
  '--test-coverage-include-all', '--test-coverage-lines', '--experimental-test-coverage', '--experimental-test-module-mocks', '--test-force-exit', '--test-forbid-only', '--test-global-setup',
  '--test-isolation', '--experimental-test-isolation', '--test-random-seed', '--test-randomize', '--test-reporter', '--test-reporter-destination', '--test-timeout',
  '--test-update-snapshots', '--experimental-test-snapshots', '--experimental-default-config-file', '--experimental-config-file', '--config-file'];
test('Node\'s own list of test flags (node --help) holds none that this file has not judged: a new flag that leaves a scenario out must be read by runIsSelected in index.js and get a row in SELECTS', () => {
  assert.ok(NODE_FLAGS.has('--test-name-pattern') && NODE_FLAGS.has('--test'), `the list was read: ${[...NODE_FLAGS].join(' ')}`);
  assert.deepStrictEqual([...NODE_FLAGS].filter((x) => !(x in SELECTS) && !DO_NOT_SELECT.includes(x)), []);
});

for (const [flag, { value, body, own }] of Object.entries(SELECTS)) {
  if (own) continue;
  test(`D175 on Node: a run that ${flag} selected is not judged: an exit with 0 with scenarios left out is green with no line`, { ...LIMIT, skip: NODE_FLAGS.has(flag) ? false : 'this Node has no such flag' }, () => {
    const text = body ?? `${LEAVE}runFeatures('features', ${SAID}, {});\nrequire('node:test').test('mine', { tags: ['x'], only: true }, () => {});\n`;
    // One of the two shards holds the one test file.
    const results = (flag === '--test-shard' ? ['=1/2', '=2/2'] : [value]).map((v) => run('Node', text, { args: [`${flag}${v}`] }));
    const r = /** @type {any} */ (results.find((x) => x.out.includes('leaving')));
    assert.ok(r && steps(r) < 3, `the exit came with scenarios left out:\n${results.map((x) => x.out).join('\n')}`);
    assert.ok(r.status === 0 && named(r).length === 0, r.out);
  });
}

test('D175 and D39 on Node: a later attempt under --test-rerun-failures leaves out what passed before: it is a selected run, not judged for an exit with 0, and with a manifest and a natural end the scenarios left out are not named as skipped by the test file; the first attempt is a whole run and is judged (the control)', { ...LIMIT, skip: NODE_FLAGS.has('--test-rerun-failures') ? false : 'this Node has no such flag' }, () => {
  const flags = ['--test', '--test-rerun-failures=attempts.json'];
  redOnce('a first attempt that is cut', direct(hookBody('Node', { at: 1, code: 0, opts: '{}' }), flags), UNRUN);
  // The first attempt fails in its second scenario and ends by itself; the file it writes there makes the later attempt pass.
  const definers = SAID.replace("console.log(", "if (globalThis.ran === 2 && !later) { fs.writeFileSync('later', ''); throw new Error('broken on purpose'); } console.log(");
  const head = "const fs = require('node:fs');\nconst later = fs.existsSync('later');\n";
  for (const [what, end, opts] of [['an exit with 0', `if (later) ${LEAVE}`, '{}'], ['a natural end', '', WITH]]) {
    const r = direct(`${head}${end}runFeatures('features', ${definers}, ${opts});\n`, flags, {}, {}, [['./run.entry.js'], ['./run.entry.js']]);
    assert.ok(r.before[0].status !== 0 && r.before[0].out.includes('broken on purpose'), `${what}: the first attempt fails:\n${r.before[0].out}`);
    assert.ok(steps(r) === 1 && r.out.includes('leaving') === (end !== ''), `${what}: the later attempt ran the failed scenario alone:\n${r.out}`);
    assert.ok(r.status === 0 && named(r).length === 0, `${what}:\n${r.out}`);
  }
});

// F1: where a Node process shows in no way what was selected, it is not judged (D175: "no judgement on a run the runner
// cannot tell from a selected one"). `run()` with isolation none is pinned in test/gaps-node.test.js.
test('D175 on Node: with a configuration file and isolation none the selection is in no flag, so the run is not judged (green, no line); with a configuration file and the default isolation Node hands the selection on, and a cut whole run is red (the control)', { ...LIMIT, skip: childNode()[0] < 24 ? 'Node 22.17\'s configuration file has no test section (its filter goes under nodeOptions, README `run-isolation-none`): the case cannot be set up'
  : NODE_FLAGS.has('--experimental-config-file') || NODE_FLAGS.has('--experimental-default-config-file') ? false : 'this Node has no configuration file' }, () => {
  const go = (/** @type {string} */ body, /** @type {object} */ config) => direct(body, ['--experimental-config-file=c.json', '--test'], {}, { 'c.json': JSON.stringify(config) });
  for (const key of ['test', 'testRunner']) { // the section's name differs between Nodes
    const none = go(`${LEAVE}runFeatures('features', ${SAID}, {});\n`, { [key]: { 'test-isolation': 'none', 'test-name-pattern': ['confined'] } });
    if (!none.out.includes('leaving')) continue;
    assert.ok(steps(none) === 1, `the selected scenario alone ran:\n${none.out}`);
    assert.ok(none.status === 0 && named(none).length === 0, none.out);
    redOnce('the control', go(hookBody('Node', { at: 1, code: 0, opts: '{}' }), { [key]: {} }), UNRUN);
    return;
  }
  assert.fail('no configuration file was read');
});

// Unit 41, README `run-isolation-none`: Node 22.17 puts a name filter of its configuration file in no flag the runner
// reads, and later Nodes hand it on to the child of `node --test` alone, so the run is judged as a whole run: the
// scenarios the filter left out are named as skipped by the test file.
test('declared limit: a name filter written in a configuration file under nodeOptions is not read by the runner on Node 22.17, and on Node 24 and later with isolation none and under node <file>: with a manifest the scenarios it left out are named as skipped, red; under node --test Node 24 reads it, green', { ...LIMIT, skip: NODE_FLAGS.has('--experimental-config-file') || NODE_FLAGS.has('--experimental-default-config-file') ? false : 'this Node has no configuration file' }, () => {
  for (const [what, flags] of /** @type {[string, string[]][]} */ ([['node --test', ['--test']], ['isolation none', ['--test', ISOLATION_NONE]], ['node <file>', []]])) {
    const r = direct(`runFeatures('features', ${SAID}, ${WITH});\n`, ['--experimental-config-file=c.json', ...flags], {}, { 'c.json': JSON.stringify({ nodeOptions: { 'test-name-pattern': ['confined'] } }) });
    assert.strictEqual(steps(r), 1, `${what}:\n${r.out}`);
    if (childNode()[0] < 24 || what !== 'node --test') assert.ok(r.status === 1 && r.out.split('error[untagged-skip]').length === 3, `${what}:\n${r.out}`);
    else assert.ok(r.status === 0 && named(r).length === 0, `${what}:\n${r.out}`);
    assert.strictEqual(r.manifest, SEED, `${what}:\n${r.out}`);
  }
});

test('D175 on Node: a whole run started without `node --test` is judged however the call is reached: from an entry that requires the test file, from an ES module, after a top-level await, and with `node -e`', LIMIT, () => {
  const index = JSON.stringify(require('node:url').pathToFileURL(path.join(__dirname, '..', 'index.js')).href);
  const esm = (/** @type {string} */ first) => `import gnt from ${index};\nimport { afterEach } from 'node:test';\n${first}afterEach(() => { if (globalThis.ran === 1) process.exit(0); });\ngnt.runFeatures('features', ${COUNT}, {});\n`;
  const files = { 'entry.js': "require('./run.entry.js');\n", 'a.mjs': esm(''), 'b.mjs': esm('await new Promise((r) => setTimeout(r, 5));\n'), 'c.mjs': "import './a.mjs';\n" };
  const body = hookBody('Node', { at: 1, code: 0, opts: '{}' });
  for (const what of [['entry.js'], ['a.mjs'], ['b.mjs'], ['c.mjs'], ['-e', "require('./run.entry.js')"]]) redOnce(what.join(' '), direct(body, [], {}, files, [what]), UNRUN);
  // Declared limit (exit-before-end): another module makes the call after an await: nothing on the stack says who loaded it.
  const lost = direct(body, [], {}, { 'd.mjs': "import './b.mjs';\n", 'b.mjs': files['b.mjs'].replace('process.exit', "console.log('leaving'); process.exit").replace('=== 1) ', '=== 1) { ').replace('(0); });', '(0); } });') }, [['d.mjs']]);
  assert.ok(lost.out.includes('leaving') && lost.status === 0 && named(lost).length === 0, lost.out);
});

test('D61 on Node: a run cut short prints one line: not a second one for a timer a scenario left pending (its manifest stays withheld), nor an early-exit line beside a caught refusal\'s or a failure outside a step\'s', LIMIT, () => {
  const cut = (/** @type {string} */ step, /** @type {string} */ hook) => `let reg;\nrequire('node:test').afterEach(() => { if (globalThis.ran === 1 && !globalThis.left) { globalThis.left = true; ${hook} } });\n`
    + `runFeatures('features', { sandbox: (r) => { reg = r; r.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; ${step} }); } }, {});\n`;
  redOnce('a pending timer', run('Node', cut('setInterval(() => {}, 1000);', 'process.exit(0);')), UNRUN);
  const late = run('Node', cut('', 'try { reg.define(/^late$/, () => {}); } catch { /* caught */ } process.exit(0);'));
  assert.ok(late.status !== 0 && named(late).length === 1 && named(late)[0].includes('error[late-definition]'), late.out);
  const outside = run('Node', `process.on('uncaughtException', () => process.exit(0));\n${cut('', "setImmediate(() => { throw new Error('boom'); }); return new Promise((r) => setTimeout(r, 2000));")}`);
  assert.ok(outside.status !== 0 && named(outside).length === 1 && named(outside)[0].includes('error[failure-outside-step]'), outside.out);
  // Two calls: the first is whole and left a timer pending, the second is cut. The first's manifest is still withheld (D117).
  const two = `const bound = require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(require('node:test').test);\n`
    + "require('node:test').afterEach(() => { if (globalThis.ran === 1) process.exit(0); });\n"
    + "require('node:test').test('a second file\\'s own', () => {});\n";
  const r = runCase('Node', { files: { 'fa/a.feature': 'Feature: A\n  Scenario: a first\n    Given a thing\n', 'fb/b.feature': 'Feature: B\n  Scenario: b first\n    Given a thing\n', 'fa/m.ndjson': SEED },
    body: two.replace("if (globalThis.ran === 1) process.exit(0);", "if (globalThis.ran === 1 && globalThis.after) process.exit(0); if (globalThis.ran === 1) globalThis.after = true;")
      + "runFeatures('fa', { a: (reg) => reg.define(/^a thing$/, () => { globalThis.ran = 1; setInterval(() => {}, 1000); }) }, { manifest: 'fa/m.ndjson' });\n"
      + `bound.runFeatures('fb', ${COUNT.replace('sandbox', 'b')}, {});\n`, read: ['fa/m.ndjson'] });
  redOnce('two calls', r, UNRUN);
  assert.strictEqual(r.read['fa/m.ndjson'], SEED, 'the first call left a timer pending: its manifest is withheld');
});

test('a call of process.exit that returned (the test file replaced the function before the runner\'s first call) ended nothing: a scenario the test file skipped is named by its own line at the natural end, with no early-exit line, and a clean run beside a stub stays green', LIMIT, () => {
  const definers = '{ sandbox: (reg) => { reg.define(/^a thing$/, () => { process.exit(0); }); } }';
  const r = run('Node', `process.exit = () => {};\n${skipBody('Node', { shape: 'wrapper', match: ['the counter is shown'], definers, opts: '{}' })}`);
  assert.ok(r.status !== 0 && named(r).length === 1 && named(r)[0].includes('error[untagged-skip]') && named(r)[0].includes('the counter is shown'), r.out);
  const clean = run('Node', `process.exit = () => {};\n${STUB}runFeatures('features', ${definers}, {});\n`);
  assert.ok(clean.status === 0 && named(clean).length === 0, clean.out);
});

test('Node: a copy of the runner inside a worker thread does not judge the worker\'s own exit: the worker\'s code stays 0, no line, the run is green', LIMIT, () => {
  const inside = `const stub = Object.assign(() => {}, { skip() {}, todo() {} }); require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(stub).runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }, {}); process.exit(0);`;
  const r = run('Node', `runFeatures('features', ${COUNT}, {});\nrequire('node:test').test('a worker ends itself', async () => { const w = new (require('node:worker_threads').Worker)(${JSON.stringify(inside)}, { eval: true }); const code = await new Promise((done) => w.on('exit', done)); console.log('the worker ended with ' + code); });\n`);
  assert.ok(r.out.includes('the worker ended with 0'), r.out);
  assert.ok(r.status === 0 && named(r).length === 0, r.out);
});

// F10: which call, which clause and which failure are read.
const TWO_CALLS = (/** @type {string} */ a, /** @type {string} */ b, /** @type {string} */ body) => runCase('Node', { files: { 'fa/a.feature': a, 'fb/b.feature': b }, body: `const gnt = require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))});\nconst t = require('node:test');\n${body}` });
test('D175 and D176 on Node: every call of the process is read, and a scenario left unrun in any of them chooses the first clause', LIMIT, () => {
  const a = 'Feature: A\n  Scenario: a first\n    Given a thing\n  Scenario: a second\n    Given a thing\n';
  const b = 'Feature: B\n  Scenario: b first\n    Given a thing\n';
  const def = (/** @type {string} */ k) => COUNT.replace('sandbox', k);
  // The FIRST call has a scenario left (its test file skipped it), the last one is whole.
  redOnce('the first call is cut', TWO_CALLS(a, b, "t.after(() => process.exit(0));\nconst w = Object.assign((n, f) => (n.includes('a second') ? t.skip(n, f) : t.test(n, f)), { skip: t.skip, todo: t.todo });\n"
    + `gnt.bindRunner(w).runFeatures('fa', ${def('a')}, {});\nrunFeatures('fb', ${def('b')}, {});\n`), UNRUN);
  // The first call lacks checks only (its scenario is skipped by its tag), the second lacks a scenario.
  redOnce('the second call lacks a scenario', TWO_CALLS('Feature: A\n  @skip\n  Scenario: a first\n    Given a thing\n', b, "t.test('the test file ends the process itself', () => { process.exit(0); });\n"
    + `gnt.bindRunner(Object.assign((n, f) => t.test(n, f), { skip: t.skip, todo: t.todo })).runFeatures('fa', ${def('a')}, {});\nrunFeatures('fb', ${def('b')}, {});\n`), UNRUN);
});

test('D176 on Node: one check of the runner left is enough for the second clause', LIMIT, () => {
  const skipped = { features: { 'sandbox.feature': 'Feature: Sandboxed\n  @skip\n  Scenario: a sandboxed run is confined\n    Given a thing\n' } };
  const body = (/** @type {number} */ n) => `let done = 0;\nrequire('node:test').afterEach((t) => { if (t.name !== 'mine' && (done += 1) === ${n}) { console.log('left after ' + done); process.exit(0); } });\nrunFeatures('features', ${COUNT}, {});\nrequire('node:test').test('mine', () => {});\n`;
  // The call has two checks (the definers, the feature's step definitions): after the first one is left, after both none.
  redOnce('one check left', run('Node', body(1), skipped), UNCHECKED);
  const none = run('Node', body(2), skipped);
  assert.ok(none.out.includes('left after 2') && none.status === 0 && named(none).length === 0, `no check left (the control):\n${none.out}`);
});

test('D18 and D175 on Node: in a cut call the line names the FIRST scenario that failed, and of two bodies begun and not ended the one that began last', LIMIT, () => {
  const fails = "{ sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; throw new Error('broken on purpose'); }); } }";
  redOnce('two failures', run('Node', hookBody('Node', { at: 2, code: 0, opts: '{}', call: skipBody('Node', { shape: 'wrapper', match: ['no such title'], definers: fails, opts: '{}' }) })), d18('failed', 'a sandboxed run is confined'));
  const both = "const held = [];\nconst hold = Object.assign((n, f) => { held.push([n, f]); }, { skip() {}, todo() {} });\n"
    + `require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(hold).runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; if (globalThis.ran === 2) process.exit(0); return new Promise((r) => setTimeout(r, 5000)); }); } }, {});\n`
    + "for (const [n, f] of held.filter(([n]) => n.startsWith('Sandboxed :: ')).slice(0, 2)) f();\n";
  redOnce('two bodies at once', run('Node', both), d18('running', 'the counter is saved'));
});

// F3: what a call bound with bindRunner to something other than the runtime's runner means for D175 is a question for the
// owner (the hand-over). Pinned as it is; the README's line `bound-runner-exit`.
test('declared limit (bound-runner-exit), a question for the owner: a runner of the host\'s own with a filter of its own is judged as a whole run: red after its selection has passed; without its filter the same program is green (the control)', LIMIT, () => {
  const harness = "const held = [];\nconst hold = Object.assign((n, f) => { held.push([n, f]); }, { skip() {}, todo() {} });\n"
    + `require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(hold).runFeatures('features', ${COUNT}, {});\n`
    + "(async () => { for (const [n, f] of held.filter(([n]) => n.includes(process.env.ONLY ?? ''))) { await f(); console.log('ok ' + n); } process.exit(0); })();\n";
  const whole = direct(harness, []);
  assert.ok(whole.status === 0 && named(whole).length === 0 && whole.out.includes('the counter is shown'), whole.out);
  const some = direct(harness, [], { ONLY: 'confined' });
  assert.ok(some.out.includes('ok Sandboxed :: a sandboxed run is confined'), some.out);
  redOnce('the host\'s own filter', some, UNRUN);
});
for (const rt of /** @type {const} */ (['Node', 'Bun'])) {
  test(`declared limit (bound-runner-exit), a question for the owner, on ${rt === 'Bun' ? 'Bun through the check' : rt}: a stub in which a test makes one scenario fail on purpose counts as a cut call: an end hook that exits with 0 is red by the line that names the stub's scenario; a natural end is green (the control)`, LIMIT, () => {
    const lib = rt === 'Bun' ? "require('bun:test')" : "require('node:test')";
    const body = (/** @type {string} */ end) => `${end}${lib}.test('a failing step fails', async () => {\n  const b = [];\n  const stub = Object.assign((n, f) => { b.push([n, f]); }, { skip() {}, todo() {} });\n`
      + `  require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(stub).runFeatures('features', { sandbox: (r) => { r.define(/^a thing$/, () => { throw new Error('on purpose'); }); } }, {});\n`
      + "  await require('node:assert').rejects(b.find(([n]) => n.includes('confined'))[1]);\n});\n";
    const extra = rt === 'Bun' ? { bun: 'check' } : {};
    const natural = run(rt, body(''), extra);
    assert.ok(natural.status === 0 && named(natural).length === 0, natural.out);
    redOnce('the end hook', run(rt, body(rt === 'Bun' ? LEAVE.replace("require('node:test').after", "require('bun:test').afterAll") : LEAVE), extra), d18('failed', 'a sandboxed run is confined'));
  });
}

// D179 (unit 36) and D176: what were pinned questions of unit 33.
test('D179 on Node: an exit with 0 in the turn after the last scenario, before the pending file is written, places the manifest during the exit: green, no line (before unit 36: the older manifest stayed)', LIMIT, () => {
  const body = "{ sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; console.log('step ' + globalThis.ran); if (globalThis.ran === 3) setImmediate(() => { console.log('leaving'); process.exit(0); }); }); } }";
  const r = run('Node', `runFeatures('features', ${body}, ${WITH});\n`);
  assert.ok(r.out.includes('step 3') && r.out.includes('leaving'), r.out);
  assert.ok(r.status === 0 && named(r).length === 0, r.out);
  // The manifest of this run is in its place; the checks had run when the exit came or it says so by being red.
  assert.strictEqual(String(r.read[MANIFEST]).split('"status":"passed"').length - 1, 3, `${r.read[MANIFEST]}`);
  assert.ok(!pendingOf(r), `${pendingOf(r)}`);
});
test('D176 on Node: a check of the runner FAILED, then an end hook exits with 0: red with the clause that names it (before unit 36: green); without the exit the run is red too (the control)', LIMIT, () => {
  const features = { features: { 'sandbox.feature': `${THREE}  Scenario: nothing binds this one\n    Given nothing binds this\n` } };
  const call = `runFeatures('features', ${COUNT}, {});\n`;
  const control = run('Node', call, features);
  assert.ok(control.status !== 0 && control.out.includes('step definitions are complete'), control.out);
  const left = run('Node', LEAVE + call, features);
  assert.ok(left.out.includes('leaving'), left.out);
  redOnce('an end hook', left, failedCheck('sandbox :: step definitions are complete and unambiguous'));
});

// The second read (scope/0.13/reviews/unit-33-second-read.md), each claim run before it was taken.

// Its 1.1. A call whose every scenario is unmet leaves nothing unrun, and its own checks all pass; what says
// `all-unmet` is a check of the runner's at the end of the test file, and an exit before it ended the run green (D176).
test('D176: every scenario of a call is unmet on this host and something exits with 0 before the runner\'s all-unmet check ran: red by the second clause, with and without a manifest, on Node and on Bun through the check; without the exit the run is red by all-unmet (the control)', LIMIT, () => {
  const unmet = { features: { 'sandbox.feature': 'Feature: Sandboxed\n  @needs:sandbox\n  Scenario: a sandboxed run is confined\n    Given a thing\n' } };
  for (const rt of /** @type {const} */ (['Node', 'Bun'])) {
    const extra = { ...unmet, ...(rt === 'Bun' ? { bun: 'check' } : {}) };
    const lib = rt === 'Bun' ? "const { afterAll: after } = require('bun:test');\n" : "const { after } = require('node:test');\n";
    for (const [what, opts] of [['with a manifest', `manifest: ${JSON.stringify(MANIFEST)}, `], ['without a manifest', '']]) {
      const call = `runFeatures('features', ${COUNT}, { ${opts}needs: [need('sandbox', 'Needs a sandbox.', () => false)] });\n`;
      const control = run(rt, call, extra);
      assert.ok(control.status !== 0 && control.out.includes('error[all-unmet]'), `${rt} ${what}:\n${control.out}`);
      const left = run(rt, `${lib}after(() => process.exit(0));\n${call}`, extra);
      assert.ok(left.status !== 0 && left.status !== null, `${rt} ${what}:\n${left.out}`);
      assert.deepStrictEqual(early(left), [UNCHECKED], `${rt} ${what}:\n${left.out}`);
      assert.strictEqual(left.read[MANIFEST], SEED, `${rt} ${what}: the older manifest stays`);
    }
  }
});

test('D176 on Node: the same exit AFTER the all-unmet check has failed is red, with the clause of the failed check, run directly (before unit 36: pinned green)', LIMIT, () => {
  const unmet = { features: { 'sandbox.feature': 'Feature: Sandboxed\n  @needs:sandbox\n  Scenario: a sandboxed run is confined\n    Given a thing\n' } };
  const body = `runFeatures('features', ${COUNT}, { needs: [need('sandbox', 'Needs a sandbox.', () => false)] });\nprocess.on('beforeExit', () => { console.log('leaving'); process.exit(0); });\n`;
  const { dir } = writeCase('Node', { ...unmet, body });
  try {
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const r = spawnSync('node', ['run.entry.js'], { cwd: dir, encoding: 'utf8', env, timeout: 120000 });
    const out = r.stdout + r.stderr;
    assert.ok(out.includes('error[all-unmet]') && out.includes('leaving'), out);
    assert.deepStrictEqual(early({ out }), [failedCheck('host needs: some scenario ran')], out);
    assert.strictEqual(r.status, 1, out);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// Its 5.3 and 5.2: which program loaded the test file.
test('D175 on Node: a whole run whose program is named without its extension, or is a folder, and makes the call after a timer, is judged', LIMIT, () => {
  const body = hookBody('Node', { at: 1, code: 0, opts: '{}' });
  const later = "setTimeout(() => require('../run.entry.js'), 5);\n";
  const files = { 'entry.js': "setTimeout(() => require('./run.entry.js'), 5);\n", 'sub/index.js': `process.chdir(__dirname + '/..');\n${later}` };
  for (const what of ['entry', './sub']) {
    // The call stays in the program's own stack: the program requires the test file from its timer.
    redOnce(what, direct(body, [], {}, files, [[what]]), UNRUN);
  }
});

test('D175 on Node: run() with isolation none, whose own program holds the helper that makes the call, is not judged: nothing shows its name patterns', { ...LIMIT, skip: childNode()[0] < 24 && 'Node 22.17\'s run() does not apply testNamePatterns with isolation none (every scenario runs): there is no selected run to judge' }, () => {
  const index = JSON.stringify(path.join(__dirname, '..', 'index.js'));
  const files = {
    'runner.js': `const path = require('node:path');\nexports.suite = (dir, defs) => require(${index}).runFeatures(dir, defs, {});\n`
      + "if (require.main === module) {\n  const s = require('node:test').run({ files: [path.resolve('a.js')], isolation: 'none', testNamePatterns: ['definers|definitions|confined'] });\n"
      + "  s.on('test:stdout', (d) => process.stdout.write(d.message));\n  s.on('test:fail', () => { process.exitCode = 1; });\n  s.resume(); s.on('end', () => { console.log('leaving'); process.exit(0); });\n}\n",
    'a.js': `require('./runner.js').suite('features', ${SAID});\n`,
  };
  const r = direct('', [], {}, files, [['runner.js']]);
  assert.ok(steps(r) === 1 && r.out.includes('leaving'), `the selected scenario alone ran:\n${r.out}`);
  assert.ok(r.status === 0 && named(r).length === 0, r.out);
});

// Its 5.5: a rerun file in which no attempt passed anything leaves nothing out.
test('D175 and D39 on Node: --test-rerun-failures with a file that holds no passed test (an empty list, or an attempt that passed nothing) runs every scenario: it is a whole run and is judged', { ...LIMIT, skip: NODE_FLAGS.has('--test-rerun-failures') ? false : 'this Node has no such flag' }, () => {
  for (const text of ['[]', '[{}]']) {
    redOnce(text, direct(hookBody('Node', { at: 1, code: 0, opts: '{}' }), ['--test', '--test-rerun-failures=attempts.json'], {}, { 'attempts.json': text }), UNRUN);
  }
});

// Its 2.1: the definers run before the call has a record of its scenarios. Declared (exit-before-end), pinned.
test('D175 on Node: an exit with 0 inside a definer, before the call has registered anything, is red and the older manifest stays (before unit 36: green)', LIMIT, () => {
  const r = run('Node', `runFeatures('features', { sandbox: () => { console.log('leaving'); process.exit(0); } }, ${WITH});\n`);
  assert.ok(r.out.includes('leaving'), r.out);
  redWithLine('a definer', r, UNRUN);
});

// Its 2.2: under one Bun process the calls of every test file are read together; a part of question 6.
test('declared limit (bound-runner-exit), a question for the owner, on Bun through the check: a stub that ran nothing in one test file counts as cut when an end hook of ANOTHER test file exits with 0: red by early-exit; without the stub\'s file no early-exit line (the control; red by D177 since unit 36)', LIMIT, () => {
  const entries = {
    a: `${STUB}require('bun:test').test('mine', () => {});\n`,
    b: "const { test, afterAll } = require('bun:test');\ntest('clean', () => {});\nafterAll(() => process.exit(0));\n",
  };
  const c = { features: { 'sandbox.feature': THREE }, entries, bun: 'check' };
  const control = runCase('Bun', { ...c, entries: { b: entries.b } });
  assert.ok(control.status !== 0 && early(control).length === 0 && control.out.includes(NO_REPORT), control.out);
  redOnce('both files', runCase('Bun', c), UNRUN);
});

// --- Unit 36: parts 1, 2, 4 and 8 ------------------------------------------

/** A definer that no feature file has: the call's own check of the definers fails. */
const GHOST = COUNT.replace(' }); } }', ' }); }, ghost: () => {} }');
const GHOST_CHECK = 'step definers and wip entries map only to existing feature files';
/** An end hook that ends the process with 0 after the runner's own checks. */
const AFTER = (/** @type {string} */ rt, /** @type {string} */ how = 'process.exit(0)') => `require(${rt === 'Bun' ? "'bun:test'" : "'node:test'"}).${rt === 'Bun' ? 'afterAll' : 'after'}(() => { console.log('leaving'); ${how}; });\n`;
/** @param {string} rt @param {string} [how] */
const ghost = (rt, how) => `runFeatures('features', ${GHOST}, {});\n${AFTER(rt, how)}`;

test('D176 on Node: a success exit after a failed check of the runner\'s own is red with the clause that names the check, under node --test, under a name filter that runs the check, and with the file run directly', LIMIT, () => {
  redOnce('node --test', run('Node', ghost('Node')), failedCheck(GHOST_CHECK));
  redOnce('a selected run', run('Node', ghost('Node'), { args: ['--test-name-pattern=Sandboxed|step definers'] }), failedCheck(GHOST_CHECK));
  const { dir } = writeCase('Node', { features: { 'sandbox.feature': THREE }, body: ghost('Node') });
  try {
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const r = spawnSync('node', ['run.entry.js'], { cwd: dir, encoding: 'utf8', env, timeout: 120000 });
    redOnce('node <file>', { status: r.status, out: r.stdout + r.stderr }, failedCheck(GHOST_CHECK));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D176 on Bun through the check and on plain Bun: a success exit after a failed check of the runner\'s own is red with that clause', LIMIT, () => {
  for (const bun of /** @type {const} */ (['check', 'plain'])) redOnce(bun, run('Bun', ghost('Bun'), { bun }), failedCheck(GHOST_CHECK));
});

test('D176 on Deno: a success exit after a failed check of the runner\'s own is red with that clause, by process.exit and by Deno.exit', { ...LIMIT, skip: DENO_SKIP }, () => {
  for (const how of ['process.exit(0)', 'Deno.exit(0)']) redOnce(how, run('Deno', ghost('Node', how)), failedCheck(GHOST_CHECK));
});

// Closing step, part 1 (D178 with D176): a failed check of a bound call is judged as any other call's.
/** A definer with a definition that no scenario step uses: the call's check of the consumers fails. */
const UNUSED = "{ sandbox: (reg) => { reg.define(/^a thing$/, () => {}); reg.define(/^never used$/, () => {}); } }";
const UNUSED_CHECK = 'sandbox :: every definition has a consumer';
/** A wrapper that only passes on to the runtime's test function, with the unused definition. @param {'Node' | 'Bun' | 'Deno'} rt @param {string} opts */
const unused = (rt, opts) => skipBody(rt, { shape: 'wrapper', match: ['no such title'], definers: UNUSED, opts });
/** A stub that runs every body and swallows what it throws. */
const SWALLOW = `const swallow = Object.assign((n, o, f) => { const g = typeof o === 'function' ? o : f; try { g?.()?.catch?.(() => {}); } catch {} }, { skip() {}, todo() {} });\n`
  + `const bound = require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(swallow);\n`;
/** A green run that says "the run is red" is never right (D185). @param {string} what @param {{ status: number | null, out: string }} r */
const noFalseRed = (what, r) => assert.ok(!(r.status === 0 && r.out.includes('the run is red')), `${what}: ends with 0 and says the run is red:\n${r.out}`);

test('D178 and D176 on Node: a check of a bound call failed, then an exit with 0: red with the clause that names it, with and without a manifest, under node --test, node <file> and isolation none', LIMIT, () => {
  for (const opts of [WITH, '{}']) {
    for (const how of ['test', 'file', 'none']) {
      const r = nodeRun(how, THREE, AFTER('Node') + unused('Node', opts), []);
      noFalseRed(`${how}, ${opts}`, r);
      redOnce(`${how}, ${opts}`, r, failedCheck(UNUSED_CHECK));
    }
  }
});

test('D178 and D176 on Deno: the same, with and without a manifest', { ...LIMIT, skip: DENO_SKIP }, () => {
  for (const opts of [WITH, '{}']) {
    const r = run('Deno', AFTER('Deno') + unused('Deno', opts));
    noFalseRed(opts, r);
    redOnce(opts, r, failedCheck(UNUSED_CHECK));
  }
});

test('D178 and D176 on Bun: through the check the same case is red with that clause; plain Bun judges no bound call (declared): green, no line', LIMIT, () => {
  for (const opts of [WITH, '{}']) {
    const checked = run('Bun', AFTER('Bun') + unused('Bun', opts), { bun: 'check' });
    noFalseRed(`check, ${opts}`, checked);
    assert.ok(checked.status !== 0 && checked.out.includes(failedCheck(UNUSED_CHECK)), checked.out);
    assert.strictEqual(early(checked).length, 1, checked.out);
  }
  const plain = run('Bun', AFTER('Bun') + unused('Bun', '{}'), { bun: 'plain' });
  noFalseRed('plain', plain);
  assert.ok(plain.status === 0 && plain.out.includes('leaving') && early(plain).length === 0, plain.out);
  // The same for a check no recorder holds: the folder's failing test, run and swallowed by a stub, then an exit.
  const loose = `${SWALLOW}bound.runFeatures('nowhere', {}, {});\nprocess.exit(0);\n`;
  const off = run('Bun', loose, { bun: 'plain' });
  assert.ok(off.status === 0 && named(off).length === 0, off.out);
  const on = run('Bun', loose, { bun: 'check' });
  assert.ok(on.status !== 0 && on.out.includes(failedCheck('runFeatures: the feature directory is missing')), on.out);
});

test('D178 and D176 on Node: a stub that fails a check on purpose and then exits with 0 is red; the same stub ending by itself stays green (D178: a natural end is not judged)', LIMIT, () => {
  const body = `${SWALLOW}bound.runFeatures('features', ${GHOST}, {});\n`;
  redOnce('an exit', run('Node', `${body}setTimeout(() => process.exit(0), 50);\n`), failedCheck(GHOST_CHECK));
  const natural = run('Node', body);
  assert.ok(natural.status === 0 && early(natural).length === 0, natural.out);
});

// The checks that no recorder holds, on a bound runner. (The one-call-per-file check is the runtime's own runner's only.)
for (const [what, calls, title] of /** @type {[string, string, string][]} */ ([
  ['a missing feature folder', "bound.runFeatures('nowhere', {}, {});\n", 'runFeatures: the feature directory is missing'],
  ['`only` without the reporter', `bound.runFeatures('features', ${COUNT}, { only: ['sandbox'] });\n`, 'runFeatures: only needs the gherkin-node-test reporter'],
  ['one manifest path for two calls', `bound.runFeatures('features', ${COUNT}, ${WITH});\nbound.runFeatures('other', ${COUNT}, ${WITH});\n`, 'run manifest: one path per runFeatures call'],
])) {
  test(`D178 and D176 on Node: a bound call's check of the runner's own that no recorder holds (${what}), failed, then an exit with 0: red with that clause; green where the run ends by itself`, LIMIT, () => {
    const extra = { files: { [MANIFEST]: SEED, 'other/sandbox.feature': THREE } };
    redOnce('an exit', run('Node', `${SWALLOW}${calls}setTimeout(() => process.exit(0), 50);\n`, extra), failedCheck(title));
    const natural = run('Node', SWALLOW + calls, extra);
    assert.strictEqual(early(natural).length, 0, natural.out);
    assert.strictEqual(natural.status, 0, natural.out);
  });
}

test('D176 on Node: a stub that never runs the failing check counts as a check that has not run: an exit with 0 is red, the natural end is not', LIMIT, () => {
  const body = `const stub = Object.assign(() => {}, { skip() {}, todo() {} });\nrequire(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(stub).runFeatures('nowhere', {}, {});\n`;
  redOnce('an exit', run('Node', `${body}process.exit(0);\n`), UNCHECKED);
  const natural = run('Node', body);
  assert.ok(natural.status === 0 && named(natural).length === 0, natural.out);
});

test('D187: where several scenarios have failed the line names the first that failed', LIMIT, () => {
  const definers = "{ sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; throw new Error('broken on purpose'); }); } }";
  redOnce('Node', run('Node', hookBody('Node', { at: 2, code: 0, opts: '{}', call: `runFeatures('features', ${definers}, {});\n` })), d18('failed', 'a sandboxed run is confined'));
  redOnce('a wrapper', run('Node', hookBody('Node', { at: 2, code: 0, opts: '{}', call: skipBody('Node', { shape: 'wrapper', match: ['no such title'], definers, opts: '{}' }) })), d18('failed', 'a sandboxed run is confined'));
});

// Part 2 (D178): a bound call's failed scenario, in a selected run too.
const WRAPPED_FAIL = "{ sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; throw new Error('broken on purpose'); }); } }";
/** @param {'Node' | 'Bun' | 'Deno'} rt */
const wrappedFail = (rt) => `${skipBody(rt, { shape: 'wrapper', match: ['no such title'], definers: WRAPPED_FAIL, opts: '{}' })}${AFTER(rt)}`;

test('D178 on Node: a scenario run through a wrapper fails and the process then ends with 0: red by D18, in a selected run too', LIMIT, () => {
  redOnce('whole', run('Node', wrappedFail('Node')), d18('failed', 'a sandboxed run is confined'));
  redOnce('selected', run('Node', wrappedFail('Node'), { args: ['--test-name-pattern=confined'] }), d18('failed', 'a sandboxed run is confined'));
});

test('D178 on Bun through the check: the same, in a whole and in a selected run', LIMIT, () => {
  redOnce('whole', run('Bun', wrappedFail('Bun'), { bun: 'check' }), d18('failed', 'a sandboxed run is confined'));
  redOnce('selected', run('Bun', wrappedFail('Bun'), { bun: 'check', args: ['-t', 'confined'] }), d18('failed', 'a sandboxed run is confined'));
});

test('D178 on Deno: a scenario run through a wrapper fails and the process then ends with 0: red by D18', { ...LIMIT, skip: DENO_SKIP }, () => {
  redOnce('Deno', run('Deno', wrappedFail('Deno')), d18('failed', 'a sandboxed run is confined'));
});

test('D178 on plain Bun: not seen (a declared limit: no exit judge is installed for a bound call without the check)', LIMIT, () => {
  const r = run('Bun', wrappedFail('Bun'), { bun: 'plain' });
  assert.ok(r.out.includes('leaving'), r.out);
  assert.strictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(early(r), [], r.out);
});

// Part 4 (D175): an exit while the steps are being defined.
const DEFINING = `{ sandbox: (reg) => { console.log('leaving'); process.exit(0); } }`;
for (const [what, extra] of /** @type {[string, Record<string, any>][]} */ ([['node --test', {}], ['isolation none', { args: [ISOLATION_NONE] }]])) {
  test(`D175 on Node: an exit with 0 while the steps are being defined, in a whole run (${what}), is red with the clause "before every scenario had run"; an older manifest stays`, LIMIT, () => {
    redWithLine('with a manifest', run('Node', `runFeatures('features', ${DEFINING}, ${WITH});\n`, extra), UNRUN);
    redWithLine('without', run('Node', `runFeatures('features', ${DEFINING}, {});\n`, extra), UNRUN);
  });
}

test('D175 on Node: the same exit through a reference to process.exit taken before the runner loaded is seen too; under a name filter no scenario ran, so the guard\'s line says it (D184); above the runFeatures call it is not seen (declared)', LIMIT, () => {
  const saved = `const leave = process.exit.bind(process);\n`;
  redWithLine('saved', run('Node', `${saved}runFeatures('features', { sandbox: () => leave(0) }, {});\n`), UNRUN);
  // First review, F2: this test had pinned the filtered run as green; D184 rules it red.
  const filtered = run('Node', `runFeatures('features', ${DEFINING}, {});\n`, { args: ['--test-name-pattern=confined'] });
  assert.ok(filtered.status === 1 && guardLines(filtered).length === 1 && early(filtered).length === 0, filtered.out);
  const above = run('Node', `console.log('leaving'); process.exit(0);\nrunFeatures('features', ${COUNT}, {});\n`);
  assert.strictEqual(above.status, 0, above.out);
  assert.deepStrictEqual(early(above), [], above.out);
});

test('D175 on Deno and plain Bun: an exit while the steps are being defined is not judged (declared)', { ...LIMIT, skip: DENO_SKIP }, () => {
  for (const [rt, r] of [['Deno', run('Deno', `runFeatures('features', ${DEFINING}, {});\n`)], ['Bun', run('Bun', `runFeatures('features', ${DEFINING}, {});\n`, { bun: 'plain' })]]) {
    assert.strictEqual(r.status, 0, `${rt}:\n${r.out}`);
    assert.deepStrictEqual(early(r), [], `${rt}:\n${r.out}`);
  }
});

// Part 5 (D179): where the exit itself places.
const LAST_TURN = (/** @type {string} */ fail) => `{ sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; if (globalThis.ran === 3) { setImmediate(() => { console.log('leaving'); process.exit(0); }); } ${fail} }); } }`;

test('D179 on Deno: the same exit, by process.exit and by Deno.exit, places the manifest and stays green', { ...LIMIT, skip: DENO_SKIP }, () => {
  for (const how of ['process.exit(0)', 'Deno.exit(0)']) {
    const r = run('Deno', `runFeatures('features', ${LAST_TURN('').replace('process.exit(0)', how)}, ${WITH});\n`);
    assert.ok(r.status === 0 && r.out.includes('leaving') && named(r).length === 0, `${how}:\n${r.out}`);
    assert.strictEqual(String(r.read[MANIFEST]).split('"status":"passed"').length - 1, 3, `${how}: ${r.read[MANIFEST]}`);
  }
});

test('D179 on Node: a run with a failed scenario that is ended so stays red and its manifest is placed, a row reading failed', LIMIT, () => {
  const r = run('Node', `runFeatures('features', ${LAST_TURN("if (globalThis.ran === 1) throw new Error('broken on purpose');")}, ${WITH});\n`);
  redOnce('failed', r, d18('failed', 'a sandboxed run is confined'));
  assert.ok(String(r.read[MANIFEST]).includes('"status":"failed"'), `${r.read[MANIFEST]}`);
});

test('D179 on Node: under a name filter that runs every scenario and no check, nothing is placed (a selected run places nothing), green', LIMIT, () => {
  const r = run('Node', `runFeatures('features', ${LAST_TURN('')}, ${WITH});\n`, { args: ['--test-name-pattern=Sandboxed ::'] });
  assert.ok(r.out.includes('leaving') && r.status === 0, r.out);
  assert.strictEqual(r.read[MANIFEST], SEED);
  assert.ok(!pendingOf(r), `${pendingOf(r)}`);
});

test('D179 and D170 on Node: a refusal that a step caught withholds the manifest during the exit too', LIMIT, () => {
  const caught = LAST_TURN("try { reg.define(/^late$/, () => {}); } catch {}");
  const r = run('Node', `runFeatures('features', ${caught}, ${WITH});\n`);
  assert.ok(r.out.includes('leaving'), r.out);
  assert.strictEqual(r.read[MANIFEST], SEED, r.out);
});

/** The head of the check's line. */
const NO_REPORT = 'gherkin-node-test: error[bun-report-missing]: this run wrote no report at ';

// Part 3 (D177, unit 36): the two gaps of unit 33 that the report closes on Bun through the check. The runner still does
// not see an exit through a reference taken before the call (before Bun 1.5.0 an ES module's named import of a runtime
// module is one: Bun did not renew it as Node does; measured, Bun 1.4.5; 1.5.0 does, unit 40), and a test file not yet loaded has no call on record: the check sees that
// Bun wrote no report.
test('D177: through the check, with no manifest, an exit with 0 between scenarios through `import { exit } from \'node:process\'` or a reference taken before the call is red by bun-report-missing (before unit 36: green); through process.exit, and from Bun 1.5.0 through that import, it is red by early-exit', { timeout: 240000 }, () => {
  const { drive } = require('../fixtures/bun-check/client');
  const go = (/** @type {string} */ head, /** @type {string} */ exit) => drive({ files: { 'features/sandbox.feature': THREE, 'run.test.mjs': `import gnt from ${JSON.stringify(require('node:url').pathToFileURL(path.join(__dirname, '..', 'index.js')).href)};\n`
    + `import { afterEach } from 'bun:test';\n${head}\nafterEach(() => { if (globalThis.ran === 1) ${exit}; });\n`
    + "gnt.runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; console.log('step ' + globalThis.ran); }); } }, {});\n" },
  actions: [{ do: 'check', args: [], env: { NO_COLOR: '1' } }], read: [] }).results[0];
  const control = go('', 'process.exit(0)');
  assert.ok(control.status !== 0 && control.out.includes('error[early-exit]'), `the control:\n${control.out}`);
  for (const [head, exit] of [["import { exit } from 'node:process';", 'exit(0)'], ['const { exit } = process;', 'exit.call(process, 0)']]) {
    const r = go(head, exit);
    assert.ok(r.out.includes('step 1') && !r.out.includes('step 2'), `${head}: the run was cut after the first scenario:\n${r.out}`);
    const seen = head.startsWith('import') && childBunIs(1, 5);
    assert.ok(r.status !== 0 && r.out.includes('error[early-exit]') === seen && r.out.includes(seen ? 'error[early-exit]' : NO_REPORT), `${head}:\n${r.out}`);
  }
});

// Measured (unit 33): Bun runs every test file in one process and loads a test file only when the one before
// it has ended. An end hook of the first file that ends the process with 0, after every scenario and check of that file,
// leaves the second file unloaded: the runner knows no call of it, and with no manifest asked for the check has nothing
// to miss: the second file's scenario never ran (D177: red, since Bun wrote no report). With the exit one scenario
// earlier the run is red by early-exit as well.
test('D177: through the check, with no manifest, an end hook of the first test file that ends the process with 0 before the second file is loaded is red by bun-report-missing (before unit 36: green)', { timeout: 240000 }, () => {
  const def = (/** @type {string} */ k) => `{ ${k}: (r) => r.define(/^ok$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; console.log('a step of ${k} ran'); }) }`;
  const go = (/** @type {string} */ exit) => runCase('Bun', { bun: 'check', body: '',
    features: { 'a/a.feature': 'Feature: A\n  Scenario: a first\n    Given ok\n  Scenario: a second\n    Given ok\n', 'b/b.feature': 'Feature: B\n  Scenario: b first\n    Given ok\n' },
    entries: { a: `${exit}runFeatures('features/a', ${def('a')}, {});\n`, b: `runFeatures('features/b', ${def('b')}, {});\n` } });
  const control = go("require('bun:test').afterEach(() => { if (globalThis.ran === 1) process.exit(0); });\n");
  assert.ok(control.status !== 0 && control.out.includes('error[early-exit]'), `the control:\n${control.out}`);
  const hidden = go("require('bun:test').afterAll(() => process.exit(0));\n");
  assert.ok(hidden.out.includes('a step of a ran'), `the first file ran:\n${hidden.out}`);
  assert.ok(hidden.status !== 0 && !hidden.out.includes('early-exit') && !hidden.out.includes('a step of b ran') && hidden.out.includes(NO_REPORT), hidden.out);
});

test('D177: through the check, a clean run ended with 0 by its own end hook is red with no manifest and places nothing with one; the same suite without the hook is green; plain Bun is not touched', LIMIT, () => {
  const clean = (/** @type {string} */ opts) => `runFeatures('features', ${COUNT}, ${opts});\n`;
  const end = "require('bun:test').afterAll(() => { console.log('leaving'); process.exit(0); });\n";
  for (const opts of ['{}', WITH]) {
    const r = run('Bun', clean(opts) + end, { bun: 'check' });
    assert.ok(r.status !== 0 && r.out.includes('leaving') && r.out.includes(NO_REPORT), `${opts}:\n${r.out}`);
    assert.strictEqual(r.read[MANIFEST], SEED, `${opts}: nothing placed`);
  }
  assert.strictEqual(run('Bun', clean('{}'), { bun: 'check' }).status, 0);
  assert.strictEqual(run('Bun', clean('{}') + end, { bun: 'plain' }).status, 0);
});

test('D177: a report at a path the project names that this run did not write is no report: red, with no manifest asked for', LIMIT, () => {
  const stale = '<?xml version="1.0"?><testsuites></testsuites>\n';
  const r = run('Bun', `runFeatures('features', ${COUNT}, {});\nrequire('bun:test').afterAll(() => process.exit(0));\n`,
    { bun: 'check', files: { [MANIFEST]: SEED, 'bunfig.toml': '[test.reporter]\njunit = "report.xml"\n', 'report.xml': stale } });
  assert.ok(r.status !== 0 && r.out.includes(`${NO_REPORT}report.xml, the path bunfig.toml names`), r.out);
});

test('D177: a run given a name filter is not judged for the report', LIMIT, () => {
  const r = run('Bun', `runFeatures('features', ${COUNT}, {});\nrequire('bun:test').afterAll(() => process.exit(0));\n`, { bun: 'check', args: ['-t', 'confined'] });
  assert.strictEqual(r.status, 0, r.out);
});

/** A run of the check over `files`. @param {Record<string, string>} files @param {string[]} args */
const checked = (files, args) => require('../fixtures/bun-check/client').drive({ files, actions: [{ do: 'check', args, env: { NO_COLOR: '1' } }], read: [] }).results[0];
const FLAG = '--pass-with-no-tests';

test('D177 and unit 37: Bun told --pass-with-no-tests where it finds no test file at all ends 0 (also with --parallel, or with an older report at a path the project names)', LIMIT, () => {
  for (const [what, files, more] of /** @type {[string, Record<string, string>, string[]][]} */ ([
    ['no test file', { 'readme.txt': 'no tests here\n' }, []],
    ['with --parallel', { 'readme.txt': 'no tests here\n' }, ['--parallel']],
    ['an older report at a named path', { 'bunfig.toml': '[test.reporter]\njunit = "report.xml"\n', 'report.xml': '<testsuites></testsuites>\n' }, []],
  ])) {
    const r = checked(files, [FLAG, ...more]);
    assert.ok(r.status === 0 && !r.out.includes('error['), `${what}:\n${r.out}`);
  }
});

test('unit 37: beside --pass-with-no-tests, an exit with 0 as a test file or a preload loads stays red by bun-report-missing', LIMIT, () => {
  const EXIT = 'process.exit(0);\n';
  for (const [what, files, more] of /** @type {[string, Record<string, string>, string[]][]} */ ([
    ['in a test file\'s top level', { 'a.test.js': EXIT }, []],
    ['in a preload of bunfig.toml, beside a test file', { 'bunfig.toml': '[test]\npreload = ["./p.js"]\n', 'p.js': EXIT, 'a.test.js': "require('bun:test').test('a', () => {});\n" }, []],
    ['in a preload named with --preload', { 'p.js': EXIT, 'a.test.js': "require('bun:test').test('a', () => {});\n" }, ['--preload=./p.js']],
  ])) {
    const r = checked(files, [FLAG, ...more]);
    assert.ok(r.status !== 0 && r.out.includes(NO_REPORT), `${what}:\n${r.out}`);
  }
});

// Each row ends before Bun has loaded any file: no report and no mark of the check's preload, with the flag given.
test('unit 37: beside --pass-with-no-tests, a Bun that ends red before it loads a file stays red, and so does a configured preload with no test file', LIMIT, () => {
  // Bun refuses the argument and says so itself; the check passes its code on.
  const refused = checked({ 'readme.txt': 'no tests here\n' }, [FLAG, '--timeout=abc']);
  assert.ok(refused.status !== 0 && /Invalid (--)?timeout: "abc"/.test(refused.out), refused.out);
  const own = checked({ 'bunfig.toml': '[test]\npreload = ["./p.js"]\n', 'p.js': '// nothing\n' }, [FLAG]);
  assert.ok(own.status !== 0 && own.out.includes(NO_REPORT), own.out);
});

test('unit 37: a test file that registers no test stays red beside --pass-with-no-tests, and the line says so: before Bun 1.5.0 that Bun writes no report there, from it on that the report lists no test', LIMIT, () => {
  const r = checked({ 'a.test.js': '// no test\n' }, [FLAG]);
  if (childBunIs(1, 5)) {
    assert.ok(r.status !== 0 && r.out.includes('gherkin-node-test: error[bun-report-missing]: the report of this run lists no test: no test file of the run registered one. No manifest was placed.'), r.out);
    return;
  }
  assert.ok(r.status !== 0 && r.out.includes(NO_REPORT), r.out);
  assert.ok(r.out.includes('No manifest was placed. Bun writes no report where the process ends before Bun has written it, nor, before Bun 1.5.0, where no test file registers a test. Find in Bun\'s output above why Bun wrote no report.'), r.out);
});

// --- Part 6 (D184): a selection in which no scenario ran, ended by an exit with 0 --------

/** The end hook that exits, registered BEFORE the call, so that it runs before the runner's guard. */
const FIRST = (/** @type {string} */ rt) => AFTER(rt);
const UNMET = "needs: [need('sandbox', 'This host has no sandbox.', () => false)]";
const HELD = "wip: [{ feature: 'sandbox', scenarios: ['one'] }]";
const scn = (/** @type {string} */ title, tag = '', step = 'a thing') => `${tag ? `  ${tag}\n` : ''}  Scenario: ${title}\n    Given ${step}\n`;
const feat = (/** @type {string[]} */ ...s) => `Feature: Sandboxed\n${s.join('')}`;
/** The six cases of the trial: name, feature, name pattern, options. */
const SIX = /** @type {[string, string, string, string][]} */ ([
  ['the filter matches nothing', THREE, 'zzz', ''],
  ['only a check of the runner', THREE, 'definers', ''],
  ['only a @skip', feat(scn('one', '@skip'), scn('two')), 'one', ''],
  ['only an unmet one', feat(scn('one', '@needs:sandbox'), scn('two')), 'one', UNMET],
  ['all unmet, under a filter', feat(scn('one', '@needs:sandbox')), 'one', UNMET],
  ['only a held one', feat(scn('one', '', 'nothing bound'), scn('two')), 'one', HELD],
]);
/** @param {string} rt @param {string} more */
const guarded = (rt, more) => `${FIRST(rt)}runFeatures('features', ${COUNT}, { ${more} });\n`;
/** The guard's lines. @param {{ out: string }} r */
const guardLines = (r) => r.out.split('\n').filter((l) => /gherkin-node-test: (a name filter|the filter|the skip pattern|error\[all-unmet\])/.test(l));
/** A run on Node, `how`: 'test', 'file' or 'none'. */
function nodeRun(/** @type {string} */ how, /** @type {string} */ feature, /** @type {string} */ body, /** @type {string[]} */ flags, /** @type {Record<string, string>} */ more = {}) {
  const { dir } = writeCase('Node', { features: { 'sandbox.feature': feature, ...more }, body });
  try {
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const args = how === 'file' ? [...flags, 'run.entry.js'] : ['--test', '--test-reporter=spec', ...(how === 'none' ? [ISOLATION_NONE] : []), ...flags, './run.entry.js'];
    const r = spawnSync('node', args, { cwd: dir, encoding: 'utf8', env, timeout: 120000 });
    return { status: r.status, out: r.stdout + r.stderr };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('D184 on Node: the six cases of a selection in which no scenario ran, ended with 0 by an end hook registered before the call, are red with the guard\'s one line, under node --test, node <file> and isolation none', LIMIT, () => {
  for (const [what, feature, pattern, more] of SIX) {
    for (const how of ['test', 'file', 'none']) {
      const r = nodeRun(how, feature, guarded('Node', more), [`--test-name-pattern=${pattern}`]);
      assert.ok(r.status === 1 && r.out.includes('leaving'), `${what}, ${how}:\n${r.out}`);
      assert.strictEqual(guardLines(r).length, 1, `${what}, ${how}: one line:\n${r.out}`);
    }
  }
});

test('D184 on Node: the controls stay green', LIMIT, () => {
  const skip = feat(scn('one', '@skip'));
  for (const [what, feature, body, flags] of /** @type {[string, string, string, string[]][]} */ ([
    ['one of three', THREE, guarded('Node', ''), ['--test-name-pattern=confined']],
    ['a folder of only @skip, a filter that matches nothing', skip, guarded('Node', ''), ['--test-name-pattern=zzz']],
    ['a folder of only held, a filter that matches nothing', feat(scn('one', '', 'nothing bound')), `${FIRST('Node')}runFeatures('features', {}, { wip: ['sandbox'] });\n`, ['--test-name-pattern=zzz']],
    ['a folder of only @skip, whole', skip, guarded('Node', ''), []],
    ['a @todo picked', feat(scn('one', '@todo', 'a broken thing'), scn('two')), `${FIRST('Node')}runFeatures('features', { sandbox: (reg) => { reg.define(/^a broken thing$/, () => { throw new Error('debt'); }); reg.define(/^a thing$/, () => {}); } }, {});\n`, ['--test-name-pattern=one']],
  ])) {
    const r = nodeRun('test', feature, body, flags);
    assert.strictEqual(r.status, 0, `${what}:\n${r.out}`);
  }
});

test('D184 on Node: an exit with a failure code keeps it and prints no guard line at the exit', LIMIT, () => {
  const r = nodeRun('file', THREE, `${FIRST('Node').replace('process.exit(0)', 'process.exit(3)')}runFeatures('features', ${COUNT}, {});\n`, ['--test-name-pattern=zzz']);
  assert.strictEqual(r.status, 3, r.out);
});

test('D184 declared: a call inside a describe, a filter that picks a plain test of the same file and an end hook that exits with 0 is red (green without the exit)', LIMIT, () => {
  const body = (/** @type {string} */ head) => `${head}const { test, describe } = require('node:test');\ntest('mine', () => {});\ndescribe('wrapped', () => { runFeatures('features', ${COUNT}, {}); });\n`;
  assert.strictEqual(nodeRun('test', THREE, body(FIRST('Node')), ['--test-name-pattern=mine']).status, 1);
  assert.strictEqual(nodeRun('test', THREE, body(''), ['--test-name-pattern=mine']).status, 0);
});

test('D184 declared: a selection cut before its first scenario ran is red with the guard\'s line, whose advice does not fit; and under node <file> the same line at a natural end is red (unit 37, E2)', LIMIT, () => {
  const cut = `require('node:test').beforeEach(() => { process.exit(0); });\nrunFeatures('features', ${COUNT}, {});\n`;
  const r = nodeRun('test', THREE, cut, ['--test-name-pattern=confined|saved']);
  assert.ok(r.status === 1 && r.out.includes('run that file with the filter'), r.out);
  const natural = nodeRun('file', THREE, `runFeatures('features', ${COUNT}, {});\n`, ['--test-name-pattern=zzz']);
  assert.ok(natural.status === 1 && guardLines(natural).length === 1, natural.out);
});

test('D184 on Bun through the check: red where the filter matched only a check of the runner\'s own; a @skip filter is green as at its natural end (declared)', LIMIT, () => {
  const go = (/** @type {string} */ feature, /** @type {string} */ pattern) => run('Bun', guarded('Bun', ''), { features: { 'sandbox.feature': feature }, bun: 'check', args: ['-t', pattern] });
  const check = go(THREE, 'definers');
  assert.ok(check.status !== 0 && guardLines(check).length === 1, check.out);
  // All six cases of the trial: red only where the filter matched a check of the runner's own.
  for (const [what, feature, pattern, more] of SIX) {
    const r = run('Bun', guarded('Bun', more), { features: { 'sandbox.feature': feature }, bun: 'check', args: ['-t', pattern] });
    if (what === 'only a check of the runner') assert.ok(r.status !== 0 && guardLines(r).length === 1, `${what}:\n${r.out}`);
    else if (what !== 'the filter matches nothing') assert.strictEqual(r.status, 0, `${what}:\n${r.out}`);
  }
  const skipped = go(feat(scn('one', '@skip'), scn('two')), 'one');
  assert.strictEqual(skipped.status, 0, skipped.out);
});

test('D184 declared: plain Bun and Deno do not show it', { ...LIMIT, skip: DENO_SKIP }, () => {
  for (const [rt, r] of [['Bun', run('Bun', guarded('Bun', ''), { bun: 'plain', args: ['-t', 'definers'] })],
    ['Deno', run('Deno', `globalThis.addEventListener('unload', () => { console.log('leaving'); process.exit(0); });\nrunFeatures('features', ${COUNT}, {});\n`, { args: ['--filter=/zzz/'] })]]) {
    assert.ok(r.status === 0 && r.out.includes('leaving'), `${rt}:\n${r.out}`);
  }
});

// --- Part 7 (D186): a fault of the feature folder under a name filter --------------------

const FAULTS = /** @type {[string, (d: string) => void, RegExp][]} */ ([
  ['missing', () => {}, /does not exist/],
  ['empty', (d) => fs.mkdirSync(d), /no \.feature files were found/],
  ['not a folder', (d) => fs.writeFileSync(d, 'x'), /is not a directory/],
  ['unreadable', (d) => { fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'x.feature'), THREE); fs.chmodSync(d, 0o000); }, /cannot read feature directory/],
]);
/** Whether this host can make a folder that its own process cannot read (not as root, not on Windows). */
const CAN_HIDE = process.platform !== 'win32' && process.getuid?.() !== 0;
/**
 * Run a call over the faulty folder `fa` (`wrap` makes the code around that call), beside a good call in a second test file whose scenario is `pear`.
 * @param {'node' | 'file' | 'bun' | 'check' | 'deno'} how @param {(d: string) => void} make @param {string | null} pattern
 */
function folderRun(how, make, pattern, wrap = (/** @type {string} */ c) => c) {
  const good = 'Feature: P\n  Scenario: pear\n    Given a thing\n';
  const call = (/** @type {string} */ d) => `runFeatures(${JSON.stringify(d)}, { x: (reg) => { reg.define(/^a thing$/, () => {}); } }, {});\n`;
  const { dir } = writeCase('Node', { files: { 'fb/x.feature': good }, body: '', entries: { a: wrap(call('fa')), b: call('fb') } });
  try {
    make(path.join(dir, 'fa'));
    for (const n of ['a', 'b']) fs.renameSync(path.join(dir, `${n}.entry.js`), path.join(dir, `${n}.test.js`));
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const files = pattern === 'pear' ? ['./a.test.js', './b.test.js'] : ['./a.test.js'];
    const [cmd, args] = how === 'node' || how === 'none' ? ['node', ['--test', '--test-reporter=spec', ...(how === 'none' ? [ISOLATION_NONE] : []), ...(pattern ? [`--test-name-pattern=${pattern}`] : []), ...files]]
      : how === 'file' ? ['node', [...(pattern ? [`--test-name-pattern=${pattern}`] : []), './a.test.js']]
        : how === 'check' ? ['bun', [path.join(__dirname, '..', 'bun-check.js'), ...(pattern ? ['-t', pattern] : [])]]
          : how === 'bun' ? ['bun', ['test', ...files, ...(pattern ? ['-t', pattern] : [])]]
            : ['deno', ['test', '--no-check', '--allow-read', '--allow-env', '--allow-write=.', ...(pattern ? [`--filter=/${pattern}/`] : []), ...files]];
    const r = spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', env, timeout: 90000 });
    return { status: r.status, out: r.stdout + r.stderr };
  } finally {
    try { fs.chmodSync(path.join(dir, 'fa'), 0o755); } catch { /* no such folder */ }
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

for (const how of /** @type {const} */ (['node', 'file', 'bun', 'check', 'deno'])) {
  test(`D186 (${how}): a feature folder that is missing, empty, not a folder or unreadable is red with no filter, under a filter that matches nothing and under one that matches elsewhere, and the run names the folder`, { ...LIMIT, skip: how === 'deno' && DENO_SKIP }, () => {
    for (const [what, make, words] of FAULTS) {
      if (what === 'unreadable' && !CAN_HIDE) continue;
      for (const pattern of [null, 'zzz', ...(how === 'file' ? [] : ['pear'])]) {
        const r = folderRun(how, make, pattern);
        assert.ok(r.status !== 0 && r.status !== null, `${what}, ${pattern}:\n${r.out}`);
        // Bun refuses a filter that matches no test at all before this can matter; the folder is still named.
        assert.ok(words.test(r.out) && r.out.includes('fa'), `${what}, ${pattern}: the folder is named:\n${r.out}`);
      }
    }
  });
}

test('D186 declared: vitest under a name filter stays green over a missing folder (a bound runner)', LIMIT, () => {
  const c = { body: "runFeatures('nowhere', {}, {});\nconst { test } = await import('vitest');\ntest('pear', () => {});\n", noReporter: true };
  assert.notStrictEqual(runCase('vitest', c).status, 0, 'no filter: red');
  const r = runCase('vitest', { ...c, args: ['-t', 'pear'] });
  assert.strictEqual(r.status, 0, r.out);
});

test('D184 on Bun through the check: a filter that matches a scenario of the second test file, ended with 0 by that file\'s end hook, is green: a scenario ran in this process (the control)', LIMIT, () => {
  const def = "{ x: (reg) => { reg.define(/^a thing$/, () => {}); } }";
  const r = runCase('Bun', { bun: 'check', body: '', args: ['-t', 'pear'],
    features: { 'a/x.feature': 'Feature: A\n  Scenario: apple\n    Given a thing\n', 'b/x.feature': 'Feature: B\n  Scenario: pear\n    Given a thing\n' },
    entries: { a: `runFeatures('features/a', ${def}, {});\n`, b: `${AFTER('Bun')}runFeatures('features/b', ${def}, {});\n` } });
  assert.ok(r.status === 0 && r.out.includes('leaving') && guardLines(r).length === 0, r.out);
});

// --- First review of unit 36 ----------------------------------------------

/** The runner's lines that name the faulty folder. @param {{ out: string }} r */
const folderLines = (r) => r.out.split('\n').filter((l) => /gherkin-node-test: runFeatures: /.test(l));

// F1: under a filter the registered failing test is left out; the fault is on record, and no `try` reaches it. Nothing is
// thrown (closing step), so a `try` around the call is harmless.
for (const how of /** @type {const} */ (['node', 'none', 'file', 'bun', 'check', 'deno'])) {
  test(`D186 (${how}): a try around the call, or around an async function that makes it, changes nothing for a fault of the folder: red under a name filter with one line that names the folder, also where an end hook exits with 0`, { ...LIMIT, skip: (how === 'deno' && DENO_SKIP) }, () => {
    const hook = how === 'deno' ? 'globalThis.addEventListener("unload", () => { Deno.exit(0); });\n'
      : `require('${how === 'bun' || how === 'check' ? 'bun:test' : 'node:test'}').${how === 'bun' || how === 'check' ? 'afterAll' : 'after'}(() => { process.exit(0); });\n`;
    for (const [what, wrap] of /** @type {[string, (c: string) => string][]} */ ([
      ['try around the call', (c) => `try { ${c} } catch {}\n`],
      ['an async function whose rejection is caught', (c) => `(async () => { ${c} })().catch(() => {});\n`],
      ['try, then an end hook that exits', (c) => `${hook}try { ${c} } catch {}\n`],
    ])) {
      const r = folderRun(how, () => {}, how === 'file' ? 'zzz' : 'pear', wrap);
      assert.ok(r.status !== 0 && r.status !== null, `${what}:\n${r.out}`);
      assert.strictEqual(folderLines(r).length, 1, `${what}: one line:\n${r.out}`);
    }
  });
}

test('D186: a fault of the folder adds no failure-outside-step line, and on Deno one the folder\'s own test showed adds no second line', { ...LIMIT, skip: DENO_SKIP }, () => {
  const node = folderRun('node', () => {}, null);
  assert.ok(!node.out.includes('failure-outside-step'), node.out);
  const deno = folderRun('deno', () => {}, null);
  assert.ok(deno.status !== 0 && folderLines(deno).length === 0, deno.out);
});

// F2 is pinned above (the reference test) and here for the three ways on Node, with the control.
test('D184 on Node: an exit with 0 inside a definer in a selected run, where no scenario ran, is red with the guard\'s one line under node --test, node <file> and isolation none', LIMIT, () => {
  for (const how of ['test', 'file', 'none']) {
    const r = nodeRun(how, THREE, `runFeatures('features', ${DEFINING}, {});\n`, ['--test-name-pattern=confined']);
    assert.ok(r.status === 1 && r.out.includes('leaving'), `${how}:\n${r.out}`);
    assert.strictEqual(guardLines(r).length, 1, `${how}:\n${r.out}`);
    assert.deepStrictEqual(early(r), [], r.out);
  }
  const bun = run('Bun', `runFeatures('features', ${DEFINING}, {});\n`, { bun: 'check', args: ['-t', 'confined'] });
  assert.strictEqual(bun.status, 0, `declared: through the check:\n${bun.out}`);
});

// F3: a need's check runs inside `need(...)`, which is evaluated before the runFeatures call is made.
test('D175 declared: an exit inside the check function of a need is an exit before the call is made, and is not seen', LIMIT, () => {
  const body = `runFeatures('features', ${COUNT}, { needs: [need('sandbox', 'Needs a sandbox.', () => { console.log('leaving'); process.exit(0); })] });\n`;
  const r = run('Node', body);
  assert.ok(r.out.includes('leaving') && r.status === 0 && named(r).length === 0, r.out);
});

// F4: the checks of the runner's own that no recorder holds.
const TWICE = `runFeatures('features', ${COUNT}, {});\nrunFeatures('features', ${COUNT}, {});\n`;
const ONCE_CHECK = 'runFeatures: one call per test file';
test('D176: a success exit after a second runFeatures call of the file had failed its check is red with that clause, on Node and on Deno', { ...LIMIT, skip: DENO_SKIP }, () => {
  redOnce('node --test', run('Node', AFTER('Node') + TWICE), failedCheck(ONCE_CHECK));
  redOnce('isolation none', run('Node', AFTER('Node') + TWICE, { args: [ISOLATION_NONE] }), failedCheck(ONCE_CHECK));
  redOnce('Deno', run('Deno', AFTER('Deno') + TWICE), failedCheck(ONCE_CHECK));
});

test('D176 on Deno: a success exit after the check for a missing feature folder had failed is red with that clause', { ...LIMIT, skip: DENO_SKIP }, () => {
  redOnce('Deno', run('Deno', `${AFTER('Deno')}runFeatures('nowhere', {}, {});\n`), failedCheck('runFeatures: the feature directory is missing'));
});

test('D176 on Node: a success exit after `only` without the reporter had failed its check is red with that clause', LIMIT, () => {
  redOnce('only', run('Node', `${AFTER('Node')}runFeatures('features', ${COUNT}, { only: ['sandbox'] });\n`), failedCheck('runFeatures: only needs the gherkin-node-test reporter'));
});

test('D176 on Node with isolation none: a success exit after the check of one manifest path for two calls had failed is red with that clause', LIMIT, () => {
  const def = "{ x: (reg) => { reg.define(/^a thing$/, () => {}); } }";
  const m = "{ manifest: 'm.ndjson' }";
  const r = runCase('Node', { body: '', args: [ISOLATION_NONE],
    files: { 'fa/x.feature': 'Feature: A\n  Scenario: apple\n    Given a thing\n', 'fb/x.feature': 'Feature: B\n  Scenario: pear\n    Given a thing\n' },
    entries: { a: `runFeatures('fa', ${def}, ${m});\n`, b: `${AFTER('Node')}runFeatures('fb', ${def}, ${m});\n` } });
  redOnce('two files', r, failedCheck('run manifest: one path per runFeatures call'));
});

test('D176 on Node: a success exit after every scenario and before the second call\'s check has run is red by "before every check of the runner had run"', LIMIT, () => {
  const call = `require('node:test').afterEach(() => { if (globalThis.ran === 3) { console.log('leaving'); process.exit(0); } });\n${TWICE}`;
  redOnce('not run', run('Node', call), UNCHECKED);
});

// F6: lines of the unit that no test held.
test('D176 and D187: where a scenario had failed and a check of the runner had failed, the line names the failed scenario', LIMIT, () => {
  // The failed scenario is one of a bound call: the judge's own marker (D18) does not see it, so the order is read from the calls.
  const a = 'Feature: A\n  Scenario: a first\n    Given a thing\n';
  const b = 'Feature: B\n  Scenario: b first\n    Given a thing\n';
  const broken = "{ b: (reg) => { reg.define(/^a thing$/, () => { throw new Error('broken on purpose'); }); } }";
  const r = TWO_CALLS(a, b, "const w = Object.assign((n, f) => t.test(n, f), { skip: t.skip, todo: t.todo });\n"
    + `gnt.bindRunner(w).runFeatures('fb', ${broken}, {});\nrunFeatures('fa', { a: (reg) => { reg.define(/^a thing$/, () => {}); }, ghost: () => {} }, {});\nt.after(() => process.exit(0));\n`);
  redOnce('both', r, d18('failed', 'x').replace('Sandboxed :: x', 'B :: b first'));
});

test('D18 on Node: an exit with a failure code inside a definer keeps its code and prints no line', LIMIT, () => {
  const r = run('Node', `runFeatures('features', ${DEFINING.replace('exit(0)', 'exit(3)')}, {});\n`, { args: [ISOLATION_NONE] });
  assert.ok(r.out.includes('leaving') && named(r).length === 0, r.out);
  const { dir } = writeCase('Node', { features: { 'sandbox.feature': THREE }, body: `runFeatures('features', ${DEFINING.replace('exit(0)', 'exit(3)')}, {});\n` });
  try {
    const d = spawnSync('node', ['run.entry.js'], { cwd: dir, encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined }, timeout: 120000 });
    assert.strictEqual(d.status, 3, d.stdout + d.stderr);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D179 and D134 on Node: a placing that fails during the exit is red with its line', LIMIT, () => {
  const blocked = LAST_TURN(`if (globalThis.ran === 1) require('node:fs').mkdirSync(${JSON.stringify(`${MANIFEST}.pending`)});`);
  const r = run('Node', `runFeatures('features', ${blocked}, ${WITH});\n`, { read: [MANIFEST] });
  assert.ok(r.out.includes('leaving') && r.status !== 0, r.out);
  assert.strictEqual(named(r).filter((l) => l.includes('manifest-placing-failed')).length, 1, r.out);
  assert.strictEqual(r.read[MANIFEST], SEED);
});

test('D61 on Node: where the guard has spoken and an exit with 0 follows, the guard\'s line is printed once', LIMIT, () => {
  // A hook after the call would not run past the guard's failing hook: `beforeExit` comes after it.
  const r = nodeRun('test', THREE, `runFeatures('features', ${COUNT}, {});\nprocess.on('beforeExit', () => { console.log('leaving'); process.exit(0); });\n`, ['--test-name-pattern=zzz']);
  assert.ok(r.status === 1 && r.out.includes('leaving'), r.out);
  assert.strictEqual(guardLines(r).length, 1, r.out);
});

test('D175 declared: where the selection is not shown an exit inside a definer is not judged', LIMIT, () => {
  const index = JSON.stringify(path.join(__dirname, '..', 'index.js'));
  const files = {
    'runner.js': `const path = require('node:path');\nexports.suite = (dir, defs) => require(${index}).runFeatures(dir, defs, {});\n`
      + "if (require.main === module) {\n  const s = require('node:test').run({ files: [path.resolve('a.js')], isolation: 'none' });\n  s.resume();\n}\n",
    'a.js': `require('./runner.js').suite('features', ${DEFINING});\n`,
  };
  const r = direct('', [], {}, files, [['runner.js']]);
  assert.ok(r.out.includes('leaving') && r.status === 0 && named(r).length === 0, r.out);
});

test('D175 on Node: a definer that ends a worker thread is not judged: the worker ends with 0, no line, the run is green', LIMIT, () => {
  const inside = `require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).runFeatures('features', { sandbox: () => process.exit(0) }, {});`;
  const r = run('Node', `runFeatures('features', ${COUNT}, {});\nrequire('node:test').test('a worker ends itself', async () => { const w = new (require('node:worker_threads').Worker)(${JSON.stringify(inside)}, { eval: true }); const code = await new Promise((done) => w.on('exit', done)); console.log('the worker ended with ' + code); });\n`);
  assert.ok(r.out.includes('the worker ended with 0'), r.out);
  assert.ok(r.status === 0 && named(r).length === 0, r.out);
});

test('D179: an exit with a failure code right after the last scenario places nothing, on Node and on Deno', { ...LIMIT, skip: DENO_SKIP }, () => {
  for (const [rt, how] of /** @type {const} */ ([['Node', 'process.exit(3)'], ['Deno', 'Deno.exit(3)']])) {
    const r = run(rt, `runFeatures('features', ${LAST_TURN('').replace('process.exit(0)', how)}, ${WITH});\n`);
    assert.ok(r.out.includes('leaving') && r.status !== 0, `${how}:\n${r.out}`);
    assert.strictEqual(r.read[MANIFEST], SEED, `${how}: the older manifest stays`);
  }
});

// Second closing step (D184, D176): inside a definer the runner does not judge whether the folder is wholly parked.
const P1 = 'Feature: Sandboxed\n  @skip\n  Scenario: one\n    Given a thing\n  @skip\n  Scenario: two\n    Given a thing\n';
const LIVE = 'Feature: Sandboxed\n  Scenario: one\n    Given a thing\n  Scenario: two\n    Given a thing\n';
const WAYS = ['test', 'file', 'none'];
/** @param {string} [opts] */
const definerExit = (opts = '{}') => `runFeatures('features', ${DEFINING}, ${opts});\n`;
const lines = (/** @type {{ out: string }} */ r) => [...guardLines(r), ...early(r)];
/** @param {string} what @param {{ status: number | null, out: string }} r */
const greenNoLine = (what, r) => assert.ok(r.status === 0 && lines(r).length === 0, `${what}:\n${r.out}`);
/** The exit inside the definer was reached, and the run is red with the guard's one line and no other. @param {string} what @param {{ status: number | null, out: string }} r */
const redByGuard = (what, r) => {
  assert.ok(r.status === 1 && r.out.includes('leaving'), `${what}:\n${r.out}`);
  assert.ok(guardLines(r).length === 1 && early(r).length === 0, `${what}: the guard's line, once:\n${r.out}`);
};

test('D184 and D176 declared: an exit inside a definer in a selected run over a wholly parked folder is red with the guard\'s line, although the natural end under that filter is green; with an end hook or an exit after the call instead it stays green (the six cases)', LIMIT, () => {
  const before = `require('node:test').after(() => { console.log('leaving'); process.exit(0); });\n`;
  for (const how of WAYS) {
    const flags = (/** @type {string} */ p) => [`--test-name-pattern=${p}`];
    redByGuard(`${how}: a live folder`, nodeRun(how, LIVE, definerExit(), flags('one')));
    greenNoLine(`${how}: no exit`, nodeRun(how, P1, `runFeatures('features', ${COUNT}, {});\n`, flags('one')));
    greenNoLine(`${how}: end hook`, nodeRun(how, P1, `${before}runFeatures('features', ${COUNT}, {});\n`, flags('one')));
    greenNoLine(`${how}: after the call`, nodeRun(how, P1, `runFeatures('features', ${COUNT}, {});\nprocess.exit(0);\n`, flags('one')));
    redByGuard(`${how}: in the definer`, nodeRun(how, P1, definerExit(), flags('one')));
    greenNoLine(`${how}: end hook, zzz`, nodeRun(how, P1, `${before}runFeatures('features', ${COUNT}, {});\n`, flags('zzz')));
  }
});

test('D184 and D176 declared: an exit inside a definer in a selected run is red over a folder parked by a tag on the feature line or by the debt register too, although the natural end is green, and over an unmet scenario', LIMIT, () => {
  for (const [what, feature, opts] of /** @type {[string, string, string][]} */ ([
    ['feature tag', `@skip\n${LIVE}`, '{}'],
    ['register', LIVE, "{ wip: ['sandbox'] }"],
    ['register by scenario', LIVE, "{ wip: [{ feature: 'sandbox', scenarios: ['one', 'two'] }] }"],
    ['unmet', P1.replace(/@skip/g, '@skip @needs:x'), "{ needs: [need('x', 'Needs x.', () => false)] }"],
  ])) {
    for (const how of WAYS) {
      const flags = ['--test-name-pattern=one'];
      redByGuard(`${how}: ${what}`, nodeRun(how, feature, definerExit(opts), flags));
      // The declared limit: without the exit the same folder under the same filter is green.
      if (what !== 'unmet') greenNoLine(`${how}: ${what}, natural`, nodeRun(how, feature, `runFeatures('features', ${COUNT}, ${opts});\n`, flags));
    }
  }
});

test('D184: an exit inside a definer in a selected run over a folder of two feature files, of which the exiting definer\'s file is parked and the other is live or cannot be parsed, is red', LIMIT, () => {
  for (const [what, other] of [['a live second file', 'Feature: Z\n  Scenario: one more\n    Given a thing\n'], ['a second file that does not parse', 'not gherkin\n']]) {
    for (const how of WAYS) redByGuard(`${how}: ${what}`, nodeRun(how, P1, definerExit(), ['--test-name-pattern=one'], { 'zed.feature': other }));
  }
});

const BOUND = 'reg.define(/^a thing$/, () => {});';
const SKIPPED = (/** @type {string} */ tags, step = 'a thing') => `Feature: Sandboxed\n  ${tags}\n  Scenario: one\n    Given ${step}\n`;
const LACKING = "needs: [need('sb', 'This host has no sb.', () => false)]";
/** The folders of the closing step's review (F1): [what, feature, step code, options, name pattern, further feature files]. */
const RED_AT_THE_END = /** @type {[string, string, string, string, string, Record<string, string>?][]} */ ([
  ['an undeclared need', SKIPPED('@skip @needs:sb'), BOUND, '{}', 'one'],
  ['two files with one feature name', SKIPPED('@skip'), BOUND, '{}', 'one', { 'zed.feature': SKIPPED('@skip') }],
  ['everyNeedMet with a lacking need', SKIPPED('@skip'), BOUND, `{ ${LACKING}, everyNeedMet: true }`, 'one'],
  ['a listed and bound scenario whose need is lacking', SKIPPED('@needs:sb'), BOUND, `{ ${LACKING}, wip: ['sandbox'] }`, 'one'],
  ['a @skip scenario with no step code', SKIPPED('@skip', 'nothing bound'), '', '{}', 'one'],
  ['a listed but fully bound scenario', SKIPPED('@x'), BOUND, "{ wip: ['sandbox'] }", 'zzz'],
  ['a @skip scenario with an ambiguous step', SKIPPED('@skip'), `${BOUND} reg.define(/^a th(?:ing)$/, () => {});`, '{}', 'one'],
]);

test('D184 and D176: an exit inside a definer in a selected run is red over each of seven folders that look parked and are red at a natural end under the same filter', LIMIT, () => {
  for (const [what, feature, code, opts, pattern, more] of RED_AT_THE_END) {
    const flags = [`--test-name-pattern=${pattern}`];
    const natural = nodeRun('test', feature, `runFeatures('features', { sandbox: (reg) => { ${code} } }, ${opts});\n`, flags, more);
    assert.strictEqual(natural.status, 1, `${what}: red at a natural end:\n${natural.out}`);
    for (const how of WAYS) redByGuard(`${how}: ${what}`, nodeRun(how, feature, `runFeatures('features', { sandbox: (reg) => { ${code} console.log('leaving'); process.exit(0); } }, ${opts});\n`, flags, more));
  }
});

test('D184: an exit inside a definer in a selected run over one feature file with a @skip scenario and a live one, the filter on the live one, is red with the guard\'s line', LIMIT, () => {
  const mixed = 'Feature: Sandboxed\n  @skip\n  Scenario: one\n    Given a thing\n  Scenario: two\n    Given a thing\n';
  for (const how of WAYS) redByGuard(how, nodeRun(how, mixed, definerExit(), ['--test-name-pattern=two']));
});

test('D175: an exit inside a definer in a whole run over a wholly parked folder is red by "before every scenario had run", and an older manifest stays', LIMIT, () => {
  for (const how of WAYS) redOnce(how, nodeRun(how, P1, definerExit(), []), UNRUN);
  redWithLine('with a manifest', run('Node', definerExit(WITH), { features: { 'sandbox.feature': P1 } }), UNRUN);
});

// Closing step, part 3 (D186): a fault of the feature folder does not throw.
test('D186: with no filter a fault of the folder is the registered failing test, the file\'s other tests are reported, and node <file> ends with 1, on every runtime', LIMIT, () => {
  const call = `runFeatures('fa', {}, {});\n`;
  for (const how of /** @type {const} */ (['node', 'file', 'bun', 'check', 'deno'])) {
    if (how === 'deno' && DENO_SKIP) continue;
    const lib = how === 'bun' || how === 'check' ? 'bun:test' : 'node:test';
    for (const [what, make, words] of FAULTS) {
      if (what === 'unreadable' && !CAN_HIDE) continue;
      const r = folderRun(how, make, null, (c) => `const { test: plain } = require('${lib}');\nplain('plain before', () => {});\n${c}plain('plain after', () => {});\n`);
      const msg = `${how}, ${what}:\n${r.out}`;
      assert.ok(words.test(r.out), msg);
      assert.strictEqual(r.status, 1, msg);
      assert.ok(/runFeatures: (the feature|feature)/.test(r.out), `the folder's title: ${msg}`);
      assert.ok(!/^\s*at refuseFolder\b/m.test(r.out), msg);
      // Plain Bun prints no line for a test that passed where the output is not a terminal: the counts say it.
      // Through the check the second test file runs too: its three tests pass beside the two plain ones.
      if (how === 'bun' || how === 'check') assert.ok(new RegExp(`\\b${how === 'check' ? 5 : 2} pass\\b`).test(r.out) && /\b1 fail\b/.test(r.out), msg);
      else assert.ok(r.out.includes('plain before') && r.out.includes('plain after'), msg);
    }
  }
});

// D61: on Bun a refusal that no test showed, in a file of which a test ran, has its line twice, through the check too:
// at the file's end hook, before Bun's "Unhandled error", and at the exit. Older than this unit (unit 1's two guards).
// A folder fault, which is guarded as a refusal is, prints the same way, caught or not (nothing is thrown): pinned, not
// changed.
test('D186 and D61 on Bun, through the check too: under a filter that runs a test of the same file, a fault of the folder has its line twice, as a refusal that no test showed has', LIMIT, () => {
  const plain = "require('bun:test').test('pear too', () => {});\n";
  const pear = (/** @type {string} */ c) => `${plain}try { ${c} } catch {}\n`;
  for (const how of /** @type {const} */ (['bun', 'check'])) {
    for (const [what, wrap] of /** @type {[string, (c: string) => string][]} */ ([['caught', pear], ['uncaught', (c) => plain + c]])) {
      const folder = folderRun(how, () => {}, 'pear', wrap);
      assert.ok(folder.status === 1 && folderLines(folder).length === 2, `${how}, ${what}:\n${folder.out}`);
    }
    const refused = folderRun(how, (d) => { fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'x.feature'), Buffer.from([0x46, 0xff])); }, 'pear', pear);
    assert.ok(refused.status === 1 && named(refused).filter((l) => l.includes('error[not-utf8]')).length === 2, `${how}:\n${refused.out}`);
  }
});

// --- Unit 37, part D (D176): a refusal the test file caught, then an exit with 0 --

// The refusal's failing test is a check of the runner's own that no recorder holds: it marked the refusal as shown, and
// the exit with 0 then hid that test (the gate of unit 36, FILE-FAULTS.md, "What is new", 2).
/** The two refusals seen there: a feature file that is not UTF-8, and a refused step pattern. @type {[string, string, string][]} */
const CAUGHT = [
  ['not-utf8', "require('fs').writeFileSync('features/bad.feature', Buffer.from([0x46, 0xff, 0xfe]));\n", COUNT],
  ['stateful-flag', '', '{ sandbox: (reg) => { reg.define(/^a thing$/g, () => {}); } }'],
];
/** @param {[string, string, string]} refusal @param {string} rt @param {'before' | 'after' | 'none'} hook @param {boolean} [caught] */
const refusedBody = ([, prepare, definers], rt, hook, caught = true) => {
  const leave = hook === 'none' ? '' : AFTER(rt);
  const call = `runFeatures('features', ${definers}, {});`;
  return `${prepare}${hook === 'before' ? leave : ''}${caught ? `try { ${call} } catch {}` : call}\n${hook === 'after' ? leave : ''}`
    + `require(${rt === 'Bun' ? "'bun:test'" : "'node:test'"}).test('plain', () => {});\n`;
};
/** The one line of an exit after the refusal's failing test ran. @param {string} name */
const refusedCheck = (name) => failedCheck(`refused: ${name}`);

/**
 * @typedef {'node --test' | 'node <file>' | 'isolation none' | 'Bun through the check' | 'plain Bun' | 'Deno'} Way
 */
const SIX_WAYS = /** @type {Way[]} */ (['node --test', 'node <file>', 'isolation none', 'Bun through the check', 'plain Bun', 'Deno']);
/** @param {Way} way @param {(rt: string) => string} body @param {boolean} filtered a name filter that matches only the plain test */
function byWay(way, body, filtered) {
  if (way === 'node --test' || way === 'node <file>' || way === 'isolation none') {
    return nodeRun(way === 'node --test' ? 'test' : way === 'node <file>' ? 'file' : 'none', THREE, body('Node'), filtered ? ['--test-name-pattern=plain'] : []);
  }
  if (way === 'Deno') return run('Deno', body('Node'), filtered ? { args: ['--filter', 'plain'] } : {});
  return run('Bun', body('Bun'), { bun: way === 'plain Bun' ? 'plain' : 'check', ...(filtered ? { args: ['-t', 'plain'] } : {}) });
}

for (const way of SIX_WAYS) {
  const skip = way === 'Deno' && DENO_SKIP;
  for (const refusal of CAUGHT) {
    const [name] = refusal;
    test(`D176 and unit 37 on ${way}: a caught ${name} refusal, then an exit with 0 from an end hook, is red: one line, with the hook before and after the call`, { ...LIMIT, skip }, () => {
      for (const hook of /** @type {const} */ (['before', 'after'])) {
        const r = byWay(way, (rt) => refusedBody(refusal, rt, hook), false);
        assert.ok(r.out.includes('leaving'), `${hook}: the hook ran:\n${r.out}`);
        redOnce(`hook ${hook}`, r, refusedCheck(name));
      }
    });
    test(`D176 and unit 37 on ${way}: the same under a name filter that leaves the refusal's test out is red with the refusal's own line, once`, { ...LIMIT, skip }, () => {
      for (const hook of /** @type {const} */ (['before', 'after'])) {
        const r = byWay(way, (rt) => refusedBody(refusal, rt, hook), true);
        assert.ok(r.status !== 0 && r.status !== null, `${hook} must be red:\n${r.out}`);
        const said = named(r).filter((l) => l.includes(`error[${name}]`) || l.includes('error[early-exit]'));
        // On Bun a refusal that no test showed is printed twice with or without an exit (declared before this unit, the
        // owner's question): there the one line may stand twice.
        assert.strictEqual(way.includes('Bun') ? new Set(said).size : said.length, 1, `${hook}: one line:\n${r.out}`);
        assert.ok(said[0].includes(`error[${name}]`), `${hook}: the refusal's own line, not a second one of the exit:\n${r.out}`);
      }
    });
  }
  test(`D176 and unit 37 on ${way}: the controls: a caught refusal with no exit is red, and an uncaught one is red, neither with an early-exit line`, { ...LIMIT, skip }, () => {
    for (const caught of [true, false]) {
      const r = byWay(way, (rt) => refusedBody(CAUGHT[0], rt, 'none', caught), false);
      assert.ok(r.status !== 0 && !r.out.includes('error[early-exit]'), `caught ${caught}:\n${r.out}`);
    }
  });
}

test('D176 and unit 37 on node --test: a refusal of runFeatureFile that was caught, then an exit with 0 from an end hook, is red: one line', LIMIT, () => {
  const index = JSON.stringify(path.join(__dirname, '..', 'index.js'));
  const body = "require('fs').writeFileSync('features/bad.feature', Buffer.from([0x46, 0xff, 0xfe]));\n"
    + `${AFTER('Node')}try { runFeatureFile('features/bad.feature', new (require(${index}).StepRegistry)()); } catch {}\n`
    + "require('node:test').test('plain', () => {});\n";
  const r = run('Node', body);
  assert.ok(r.out.includes('leaving'), `the hook ran:\n${r.out}`);
  redOnce('runFeatureFile', r, refusedCheck('not-utf8'));
});
