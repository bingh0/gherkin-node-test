// @ts-check
'use strict';
// test/refusal-frame.test.js — the frame every 0.13.0 refusal is raised
// through (the names proposal's part A, approved by D143): the table of names,
// the one helper that builds and raises a named refusal, the place it names,
// and the first client, the stateful-flag refusal (D8). The scenarios of
// scope/0.13/features/how-a-refusal-arrives.feature prove delivery on the four
// runtimes (test/features-0.13.test.js); this file pins what they do not read.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { StepRegistry, bindRunner, parseFeature, executeSteps, refusalFrame } = require('../index');

const { REFUSAL_NAMES, refuse, refusalText, featurePlace, callerPlace, sameFile } = refusalFrame;
const vm = require('node:vm');
const { NODE_TEST } = require('../fixtures/child-env');
const ROOT = path.join(__dirname, '..');
const SELF = fs.readFileSync(__filename, 'utf8').split('\n');
const isBun = !!process.versions.bun;
const isDeno = !!(/** @type {any} */ (globalThis).Deno?.version?.deno);

/** This file's path as a refusal names it, at the line holding `marker`. */
function placeOf(/** @type {string} */ marker) {
  const line = SELF.findIndex((l) => l.includes(marker) && !l.includes('placeOf(')) + 1;
  assert.ok(line > 0, marker);
  return `${path.relative(process.cwd(), __filename).split(path.sep).join('/')}:${line}`;
}

// Part A2 of the names proposal, rows 1 to 38 in order, written out here from
// the approved list and not read from index.js.
const APPROVED = [
  'whole-sentence', 'stateful-flag', 'unreadable-handler', 'late-definition', 'invisible-character',
  'undeclared-need', 'unused-need', 'unexplained-need', 'undecided-need', 'duplicate-need',
  'untagged-skip', 'duplicate-feature-name', 'near-miss-need-tag',
  'pending-timer', 'unreported-worker', 'failure-outside-step', 'early-exit', 'unplaced-manifest',
  'all-unmet', 'host-lacks-need', 'no-bun-check', 'foreign-pending-file', 'copy-start-failed', 'copy-stopped',
  'bun-report-unchanged', 'bun-report-missing', 'bun-report-scenarios-differ', 'bun-foreign-run',
  'bun-start-failed', 'bun-exit-disagrees', 'bun-report-disagrees',
  'invalid-need-name', 'malformed-needs', 'duplicate-test-name', 'needs-disagree',
  'bun-pending-file-changed', 'bun-check-argument', 'bun-shared-manifest',
];
// D143: the six reserved names.
// Added in the build and approved after part A2 (D191): the table holds them after the names of part A2.
const ADDED = ['not-utf8', 'unreadable-pattern', 'manifest-placing-failed']; // D149; the last two D166
const RESERVED = ['bun-exit-disagrees', 'bun-report-disagrees', 'needs-disagree',
  'bun-pending-file-changed', 'bun-check-argument', 'bun-shared-manifest'];

test('the name table holds every name of part A2 once each, then those added in the build, and nothing else', () => {
  assert.strictEqual(APPROVED.length, 38);
  assert.deepStrictEqual(Object.keys(REFUSAL_NAMES), [...APPROVED, ...ADDED]);
  for (const name of [...APPROVED, ...ADDED]) assert.match(name, /^[a-z][a-z0-9-]*$/, 'the token pattern of part A1');
  assert.deepStrictEqual(APPROVED.filter((n) => REFUSAL_NAMES[n].reserved), RESERVED);
});

test('the name table and each of its entries are frozen', () => {
  assert.ok(Object.isFrozen(REFUSAL_NAMES));
  for (const name of [...APPROVED, ...ADDED]) assert.ok(Object.isFrozen(REFUSAL_NAMES[name]), name);
});

test('only the built names take refuse(): whole-sentence, stateful-flag, unreadable-handler, late-definition, invisible-character, the need declaration faults, untagged-skip, the near-miss need tag, the two duplicate names, pending-timer, unreported-worker, early-exit, the two manifest names so far, the Bun check\'s, and the proposed not-utf8, and the two names of D166', () => {
  assert.deepStrictEqual([...APPROVED, ...ADDED].filter((n) => REFUSAL_NAMES[n].message), ['whole-sentence', 'stateful-flag', 'unreadable-handler', 'late-definition', 'invisible-character',
    'undeclared-need', 'unused-need', 'unexplained-need', 'undecided-need', 'duplicate-need', 'untagged-skip', 'duplicate-feature-name', 'near-miss-need-tag', 'pending-timer', 'unreported-worker', 'failure-outside-step', 'early-exit', 'unplaced-manifest', 'all-unmet', 'host-lacks-need', 'no-bun-check', 'foreign-pending-file',
    // Unit 11: the Bun check (rows 25 to 31, 36 to 38).
    'bun-report-unchanged', 'bun-report-missing', 'bun-report-scenarios-differ', 'bun-foreign-run', 'bun-start-failed', 'bun-exit-disagrees', 'bun-report-disagrees',
    'invalid-need-name', 'malformed-needs', 'duplicate-test-name', 'bun-pending-file-changed', 'bun-check-argument', 'bun-shared-manifest', 'not-utf8',
    // Unit 20 (D166): the two reds 0.13.0 raised with no name.
    'unreadable-pattern', 'manifest-placing-failed']);
  assert.throws(() => refuse('needs-disagree', null, {}), (e) => e instanceof TypeError
    && /"needs-disagree" is a name whose refusal is not built/.test(e.message));
  assert.throws(() => refuse('stateful-flags', null, {}), (e) => e instanceof TypeError
    && /"stateful-flags" is not a refusal name/.test(e.message));
  assert.throws(() => refuse('toString', null, {}), (e) => e instanceof TypeError
    && /not a refusal name/.test(e.message), 'an inherited key is not a name');
});

// The words of a refusal are tested through refusalText, which builds them
// and raises nothing: a refusal raised in this process and never shown by a
// failing test of the runner's own turns this run red, by design (D9).

test('a refusal names its place as file:line, relative, with / separators', () => {
  // The separators only differ on Windows; this case is for the Windows lane.
  const file = path.join(process.cwd(), 'features', 'sub', 'x.feature');
  assert.ok(refusalText('stateful-flag', featurePlace(file, 7), { pattern: /^a$/g })
    .startsWith('features/sub/x.feature:7: error[stateful-flag]: the pattern /^a$/g '));
  // a relative feature path is read against the working directory
  assert.ok(refusalText('stateful-flag', featurePlace(path.join('features', 'x.feature'), 3), { pattern: /^a$/g })
    .startsWith('features/x.feature:3: error[stateful-flag]: '));
});

test('a fault in a whole file names the file with no line, followed by one colon (part A2)', () => {
  const file = path.join(process.cwd(), 'features', 'x.feature');
  assert.ok(refusalText('stateful-flag', featurePlace(file), { pattern: /^a$/g })
    .startsWith('features/x.feature: error[stateful-flag]: '));
});

test('with no place found, the refusal starts at error[<name>]: and says so, naming no file', () => {
  // The whole message, so nothing else (no file, no line) can ride along.
  assert.strictEqual(refusalText('stateful-flag', null, { pattern: /^a$/g }),
    'error[stateful-flag]: the pattern /^a$/g carries the global flag g, which makes a match return only the '
    + 'matched text and none of its groups, so a step that captures values is called without them. '
    + 'Remove the flag: /^a$/. The place of this definition could not be found.');
});

// D166: the words of the two names unit 20 added, whole, so that nothing is lost or added silently.
test('D166: unreadable-pattern has its words and its place at the define', () => {
  const file = path.join(process.cwd(), 'test', 'steps.js');
  assert.strictEqual(refusalText('unreadable-pattern', featurePlace(file, 4), {}),
    'test/steps.js:4: error[unreadable-pattern]: the pattern looks like a regular expression, but its source and flags cannot be read. '
    + 'The registry matches only with a source and flags it could read. Pass a plain regular expression or an exact string.');
  assert.strictEqual(refusalText('unreadable-pattern', null, {}),
    'error[unreadable-pattern]: the pattern looks like a regular expression, but its source and flags cannot be read. '
    + 'The registry matches only with a source and flags it could read. Pass a plain regular expression or an exact string. '
    + 'The place of this definition could not be found.');
});

test('D166: manifest-placing-failed has its words, keeps the path and the reason, and names the manifest as its place', () => {
  const file = path.join(process.cwd(), 'features', 'run-manifest.ndjson');
  assert.strictEqual(refusalText('manifest-placing-failed', featurePlace(file), { reason: 'Error: EISDIR: illegal operation on a directory, rename' }),
    'features/run-manifest.ndjson: error[manifest-placing-failed]: the manifest could not be placed when the process ended: '
    + 'Error: EISDIR: illegal operation on a directory, rename. The run is red. '
    + 'Make the manifest\'s path one this process can write, a file in a folder that exists, and run again.');
});

// The second case, the manifest placed and its pending file not removed; the sibling runner prints the same words.
test('D173: manifest-placing-failed has its own words where the manifest was placed and its pending file not removed', () => {
  const file = path.join(process.cwd(), 'features', 'run-manifest.ndjson');
  assert.strictEqual(refusalText('manifest-placing-failed', featurePlace(file), { reason: 'Error: EACCES: permission denied, unlink', placed: true }),
    'features/run-manifest.ndjson: error[manifest-placing-failed]: the manifest was placed, and its pending file could not be removed: '
    + 'Error: EACCES: permission denied, unlink. The run is red. '
    + 'Remove that file, make sure this process can remove files in its folder, and run again.');
});

test('refusalText checks the name as refuse does', () => {
  assert.throws(() => refusalText('needs-disagree', null, {}), TypeError);
  assert.throws(() => refusalText('stateful-flags', null, {}), TypeError);
});

test('the place of the caller is the file and line of the code that called in', () => {
  const place = callerPlace(); // marker: caller-place
  assert.ok(place);
  assert.strictEqual(place.file, __filename);
  assert.strictEqual(place.line, SELF.findIndex((l) => l.includes('// marker: caller-place')) + 1);
});

// --- the first client: D8 ------------------------------------------------------

/**
 * Define `pattern` in a definer run by runFeatures through a stub, run the
 * one test it registers, and return that failure's message.
 * @param {(reg: StepRegistry) => void} definer
 */
async function refusedThroughStub(definer) {
  const { t, bodies } = stub();
  /** @type {any} */
  let raised = null;
  assert.throws(() => bindRunner(t).runFeatures(path.join(ROOT, 'fixtures', 'features', 'twofiles'), { aa: definer }),
    (e) => { raised = e; return true; }, 'the refusal is raised out of the call (D148)');
  assert.deepStrictEqual(bodies.map((b) => b.title), ['refused: stateful-flag']);
  // Running the runner's own test shows the refusal on the record (the
  // process would be red otherwise: a refusal once raised is never green).
  await assert.rejects(async () => bodies[0].fn(), (e) => e === raised);
  return raised.message;
}

test('a pattern carrying the global flag is refused when it is defined, saying what g does to the step', async () => {
  const message = await refusedThroughStub((reg) => {
    reg.define(/^the counter is (\d+)$/g, () => {}); // marker: global
  });
  assert.strictEqual(message, `${placeOf('marker: global')}: error[stateful-flag]: the pattern /^the counter is (\\d+)$/g `
    + 'carries the global flag g, which makes a match return only the matched text and none of its groups, so '
    + 'a step that captures values is called without them. Remove the flag: /^the counter is (\\d+)$/.');
});

test('a pattern carrying the sticky flag is refused when it is defined', async () => {
  const message = await refusedThroughStub((reg) => {
    reg.define(/^I add (\d+)$/iy, () => {}); // marker: sticky
  });
  assert.strictEqual(message, `${placeOf('marker: sticky')}: error[stateful-flag]: the pattern /^I add (\\d+)$/iy `
    + 'carries the sticky flag y, which makes each match start where the last one stopped, so one sentence '
    + 'can match once and fail the next time. Remove the flag: /^I add (\\d+)$/i.');
});

test('a pattern carrying both flags names both, each with what it does, and the fix removes both', () => {
  assert.strictEqual(refusalText('stateful-flag', null, { pattern: /^a$/gy }),
    'error[stateful-flag]: the pattern /^a$/gy carries the global flag g and the sticky flag y. With g, a match '
    + 'returns only the matched text and none of its groups, so a step that captures values is called without '
    + 'them; y alone would make each match start where the last one stopped, so one sentence could match once '
    + 'and fail the next time. Remove the flags: /^a$/. The place of this definition could not be found.');
});

test('other flags and exact strings are accepted as before', () => {
  const reg = new StepRegistry();
  reg.define(/^a counter at (\d+)$/i, () => {});
  reg.define(/^x$/su, () => {});
  reg.define('the exact sentence', () => {});
  assert.strictEqual(reg.steps.length, 3);
  assert.ok(reg.find('A COUNTER AT 3'));
});

test('a value that is neither a regular expression nor a string fails as in 0.12.1', () => {
  const reg = new StepRegistry();
  assert.throws(() => reg.define(/** @type {any} */ ({ global: true, source: 'x', flags: 'g' }), () => {}),
    (e) => e instanceof TypeError && /s\.replace is not a function/.test(e.message));
  assert.throws(() => reg.define(/** @type {any} */ (7), () => {}),
    (e) => e instanceof TypeError && /s\.replace is not a function/.test(e.message));
});

test('the runner tells its own file in a stack frame however a runtime spells it (Windows shapes, run everywhere)', () => {
  // The Windows lane is where the spellings differ; the comparison itself is
  // pure and is checked here with Windows-shaped paths on every platform.
  const self = 'C:\\repo\\index.js';
  for (const frame of ['C:\\repo\\index.js', 'C:/repo/index.js', 'c:\\repo\\index.js', 'file:///C:/repo/index.js',
    'file:///c:/repo/index.js']) {
    assert.ok(sameFile(frame, self), frame);
  }
  assert.strictEqual(sameFile('C:\\repo\\other.js', self), false);
  assert.strictEqual(sameFile('C:\\repo\\INDEX.js', self), false, 'the rest of a path stays case-sensitive');
  assert.ok(sameFile('/home/u/repo/index.js', '/home/u/repo/index.js'));
});

// Unit 28 (the first CI run): this spelling was asserted in the test above, on every system. A file URL is read by the
// system's own rule (url.fileURLToPath), and on Windows one with no drive letter is not a path: no runtime gives a
// frame so there. Unit 28b (the review's F5): judged on every system, Windows by its known outcome. There
// url.fileURLToPath refuses the URL, sameFile keeps it as it is, and the answer is false, with no throw (seen in the
// first CI run on Node, Bun and Deno: "actual: false").
test('the runner tells its own file in a stack frame spelled as a file URL with no drive letter (the POSIX shape; on Windows: not the same file, no throw)', () => {
  assert.strictEqual(sameFile('file:///home/u/repo/index.js', '/home/u/repo/index.js'), process.platform !== 'win32');
  assert.strictEqual(sameFile('file:///home/u/repo/other.js', '/home/u/repo/index.js'), false);
});

test('a regular expression from another realm without g or y is accepted and binds', () => {
  const reg = new StepRegistry();
  reg.define(vm.runInNewContext('/^the counter is (\\d+)$/'), () => {});
  const found = reg.find('the counter is 5');
  assert.ok(found);
  assert.deepStrictEqual([...found.args], ['5']); // the match array is this realm's: the registry matches with its own built-in expression
});

// --- delivery at load (D9, D61) ------------------------------------------------

/** A method-form stub: plain registrations are kept, skip/todo shelved. */
function stub() {
  /** @type {{ title: string, fn: () => any }[]} */
  const bodies = [];
  /** @type {string[]} */
  const shelved = [];
  const t = /** @type {any} */ ((/** @type {string} */ title, /** @type {() => any} */ fn) => { bodies.push({ title, fn }); });
  t.skip = (/** @type {string} */ title) => { shelved.push(title); };
  t.todo = (/** @type {string} */ title) => { shelved.push(title); };
  return { t, bodies, shelved };
}

test('runFeatures registers one failing test of its own, and nothing else, then raises the refusal on', async () => {
  const { t, bodies, shelved } = stub();
  /** @type {string[]} */
  const reached = [];
  assert.throws(() => bindRunner(t).runFeatures(path.join(ROOT, 'fixtures', 'features', 'twofiles'), {
    aa: (reg) => {
      reached.push('aa');
      reg.define(/^a bound step$/g, () => {}); // marker: in-definer
      reached.push('after the refused definition');
    },
    zz: () => { reached.push('zz'); },
  }), (e) => e.message.startsWith(`${placeOf('marker: in-definer')}: error[stateful-flag]: `));
  assert.deepStrictEqual(reached, ['aa'], 'the definer stops at the fault; no later definer runs (one refusal)');
  assert.deepStrictEqual(bodies.map((b) => b.title), ['refused: stateful-flag']);
  assert.deepStrictEqual(shelved, []);
  await assert.rejects(async () => bodies[0].fn(),
    (e) => e.message.startsWith(`${placeOf('marker: in-definer')}: error[stateful-flag]: the pattern /^a bound step$/g `));
});

test('a define whose caller a runtime drops from the stack never names a place further down', async () => {
  // A definer whose last act is the define: a runtime with proper tail calls
  // (Bun, strict code) drops the definer's frame, leaving its native `map`
  // frame and then this file's runFeatures call, neither of which defined
  // anything. The place is the define's own line where the runtime keeps the
  // frame, and "could not be found" where it does not; never another line.
  const { t, bodies } = stub();
  assert.throws(() => bindRunner(t).runFeatures(path.join(ROOT, 'fixtures', 'features', 'twofiles'), { // marker: tail-call-site
    aa: (reg) => reg.define(/^a bound step$/g, () => {}), // marker: tail-define
  }));
  await assert.rejects(async () => bodies[0].fn(), (e) => {
    const said = [`${placeOf('marker: tail-define')}: error[stateful-flag]: `, 'error[stateful-flag]: '];
    assert.ok(said.some((p) => e.message.startsWith(p)), e.message);
    assert.strictEqual(e.message.startsWith(placeOf('marker: tail-call-site')), false, e.message);
    if (e.message.startsWith('error[')) assert.ok(e.message.endsWith('The place of this definition could not be found.'));
    return true;
  });
});

test('a throw from a definer that is not a named refusal propagates as before', () => {
  const { t, bodies } = stub();
  assert.throws(() => bindRunner(t).runFeatures(path.join(ROOT, 'fixtures', 'features', 'twofiles'), {
    aa: () => { throw new Error('a plain load error'); },
  }), /a plain load error/);
  assert.deepStrictEqual(bodies, []);
});

// --- runs of a fixture under the runtime running this suite -----------------
//
// The runner.test.js discipline: the child is this suite's own runtime, with
// the parent runner's context stripped. Each case below is red, and says the
// refusal, however the test file around the refused define behaves.

/**
 * @param {string} fixture path under fixtures/refusal
 * @param {string} [filter] a name filter in the runtime's own spelling
 */
function runHere(fixture, filter) {
  const file = path.join(ROOT, 'fixtures', 'refusal', fixture);
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const f = filter === undefined ? [] : filter;
  const args = isDeno ? ['test', '--no-check', '--allow-read', ...(filter === undefined ? [] : ['--filter', filter]), file]
    : isBun ? ['test', file, ...(filter === undefined ? [] : ['-t', filter])]
      : [...NODE_TEST, ...(filter === undefined ? [] : [`--test-name-pattern=${f}`]), file];
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', env });
  return { status: r.status, out: r.stdout + r.stderr };
}

/** The run's failing-test count, in this runtime's summary spelling. @param {string} out */
function failCount(out) {
  const m = isDeno ? out.match(/(\d+) failed/) : isBun ? out.match(/^ *(\d+) fail$/m) : out.match(/^ℹ fail (\d+)$/m);
  return m ? Number(m[1]) : 0;
}

/** The fixture's line holding `needle` (1-based). @param {string} fixture @param {string} needle */
function lineOf(fixture, needle) {
  const src = fs.readFileSync(path.join(ROOT, 'fixtures', 'refusal', fixture), 'utf8').split('\n');
  const at = src.findIndex((l) => l.includes(needle));
  assert.ok(at !== -1, `${fixture} holds ${needle}`);
  return at + 1;
}

/** Red, and the runner's own line says the refusal at its place. @param {{ status: number | null, out: string }} r @param {string} said */
function assertRedSaying(r, said) {
  assert.ok(typeof r.status === 'number' && r.status !== 0, `exit ${r.status}:\n${r.out}`);
  assert.ok(r.out.includes(said), `the run must say "${said}":\n${r.out}`);
}

const GLOBAL_SAID = 'error[stateful-flag]: the pattern /^the counter is (\\d+)$/g carries the global flag g';

/** `<place>: <GLOBAL_SAID>` for the refused define of `fixture`. @param {string} fixture */
const placed = (fixture) => `fixtures/refusal/${fixture}:${lineOf(fixture, 'reg.define(/^the counter is (\\d+)$/g')}: ${GLOBAL_SAID}`;

/** How often `needle` occurs in `text`. @param {string} text @param {string} needle */
const occurrences = (text, needle) => text.split(needle).length - 1;

// A refusal at load leaves the test file (D148). What each runtime prints:
// Node and vitest the failed file with the error, once; Deno the runner's own
// failing test, once (it swallows the error); Bun the unhandled error between
// tests, and the runner's own line beside it (Bun gives the runner no signal
// that the error left the file, so the record is not shown and its guard
// prints), twice.
const TIMES_SHOWN = isBun ? 2 : 1;

test('a refusal at load is shown with its name and place, and the run counts one failure', () => {
  const r = runHere('own.fixture.js');
  assert.ok(typeof r.status === 'number' && r.status !== 0, r.out);
  assert.strictEqual(occurrences(r.out, placed('own.fixture.js')), TIMES_SHOWN, r.out);
  assert.strictEqual(failCount(r.out), 1, r.out);
});

test('D148: nothing of the test file after the refused definition runs, statements after runFeatures included', () => {
  const loadedPast = 'gnt-fixture: the test file loaded past the runFeatures call';
  // the fixture prints the needle on its last line, after the runFeatures call
  const src = fs.readFileSync(path.join(ROOT, 'fixtures', 'refusal', 'own.fixture.js'), 'utf8').trimEnd().split('\n');
  assert.strictEqual(src[src.length - 1], `console.log('${loadedPast}');`);
  const r = runHere('own.fixture.js');
  assert.ok(r.out.includes('gnt-fixture: reached the global-flag definition'), r.out);
  assert.ok(!r.out.includes(loadedPast), r.out);
});

test('a name filter cannot hide a refusal at load (part A7)', () => {
  assertRedSaying(runHere('own.fixture.js', 'a test of its own'), placed('own.fixture.js'));
});

test('a test file that catches the refusal raised out of runFeatures is still red: the runner\'s test fails', () => {
  const fx = 'cases/caught-call.fixture.js';
  const r = runHere(fx);
  assertRedSaying(r, placed(fx));
  assert.ok(r.out.includes('gnt-fixture: the test file went on after catching the refusal'), r.out);
  assert.match(r.out, /refused: stateful-flag/, r.out);
  assert.strictEqual(failCount(r.out), 1, r.out);
});

test('... and under a name filter that leaves that test out, red from the record, with the runner\'s line', () => {
  const fx = 'cases/caught-call.fixture.js';
  assertRedSaying(runHere(fx, 'a test of its own'), `gherkin-node-test: ${placed(fx)}`);
});

test('F2: a definer that catches its refusal and defines a fallback is still red', () => {
  const fx = 'cases/caught-in-definer.fixture.js';
  assertRedSaying(runHere(fx), placed(fx));
});

test('F1: a registry built by hand, refused after the file registered a test, is red', () => {
  const fx = 'cases/hand-built.fixture.js';
  assertRedSaying(runHere(fx), placed(fx));
});

test('F1/F2: a hand-built refusal the test file catches is red, says the refusal, and bound nothing', () => {
  const fx = 'cases/hand-built-caught.fixture.js';
  const r = runHere(fx);
  assertRedSaying(r, `gherkin-node-test: ${placed(fx)}`);
  assert.ok(r.out.includes('gnt-fixture: definitions held after the refusal: 0'), r.out);
});

test('F3: a process that ends with a success code after a caught refusal is red and says the refusal', () => {
  const fx = 'cases/exit-zero.fixture.js';
  assertRedSaying(runHere(fx), `gherkin-node-test: ${placed(fx)}`);
});

test('D166: a pattern object whose source cannot be read is refused by name at the define, and the run is red', () => {
  const fx = 'cases/unreadable-pattern.fixture.js';
  const r = runHere(fx);
  assertRedSaying(r, `fixtures/refusal/${fx}:${lineOf(fx, 'reg.define(')}: error[unreadable-pattern]: the pattern looks like a regular expression, but its source and flags cannot be read.`);
  assert.ok(!r.out.includes('gnt-fixture: the test file loaded past the runFeatures call'), r.out);
});

test('F5: a stateful pattern made in another realm is refused by name', () => {
  const fx = 'cases/realm.fixture.js';
  assertRedSaying(runHere(fx), `fixtures/refusal/${fx}:${lineOf(fx, 'reg.define(')}: ${GLOBAL_SAID}`);
});

for (const fx of ['cases/eval.fixture.js', 'cases/new-function.fixture.js']) {
  test(`F6: a define in code built at run time names no place (${path.basename(fx)})`, () => {
    // eval and new Function have no file of their own; Bun names the
    // enclosing file with the evaluated source's line, which is a guess.
    const r = runHere(fx);
    assert.notStrictEqual(r.status, 0, r.out);
    assert.match(r.out, /(?:Error|error): error\[stateful-flag\]: the pattern \/\^the counter is \(\\d\+\)\$\/g carries .*The place of this definition could not be found\./, r.out);
  });
}

test('F13: an async definer\'s refusal is red and shown with its place', () => {
  // The refusal comes after runFeatures returned, as a rejected promise: the
  // runtime shows it as unhandled (Node, Bun) or the record's guard does (Deno).
  // Unit 4 (D14): the definer defines after the runner has begun looking up
  // sentences, so what it meets first is the freeze, not the pattern's own
  // fault: the same line, now `late-definition`.
  const fx = 'cases/async-definer.fixture.js';
  assertRedSaying(runHere(fx), `fixtures/refusal/${fx}:${lineOf(fx, 'reg.define(')}: error[late-definition]: `);
});

test('M19: a second runFeatures call after a refused one (reachable by catching the first) is refused', () => {
  const r = runHere('cases/second-call.fixture.js');
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /runFeatures: one call per test file/, r.out);
  assert.strictEqual(failCount(r.out), 2, `the refused test and the one-call refusal:\n${r.out}`);
});

test('F2: the definer that caught its refusal stops the file: one failure, no scenario of it runs', () => {
  const fx = 'cases/caught-in-definer.fixture.js';
  const r = runHere(fx);
  assert.strictEqual(failCount(r.out), 1, r.out);
  assert.strictEqual(occurrences(r.out, 'adding to the counter'), 0, r.out);
});

test('a refusal shown by the runner\'s test prints no guard line', () => {
  const fx = 'cases/caught-call.fixture.js';
  const r = runHere(fx);
  assert.ok(r.out.includes(placed(fx)), r.out);
  assert.strictEqual(occurrences(r.out, `gherkin-node-test: ${placed(fx)}`), 0, r.out);
});

const LATER_RAN = 'gnt-fixture: a later definer ran';
for (const fx of ['cases/two-in-one-definer.fixture.js', 'cases/two-definers.fixture.js']) {
  test(`D61: one refusal per run, the first (${path.basename(fx)})`, () => {
    const r = runHere(fx);
    assert.ok(r.out.includes(GLOBAL_SAID), r.out);
    assert.strictEqual(occurrences(r.out, 'error[stateful-flag]: the pattern /^I add (\\d+)$/y'), 0, r.out);
    assert.strictEqual(failCount(r.out), 1, r.out);
    // the second fixture's later definer prints this first, if it runs at all
    if (fx.endsWith('two-definers.fixture.js')) {
      assert.ok(fs.readFileSync(path.join(ROOT, 'fixtures', 'refusal', fx), 'utf8').includes(`console.log('${LATER_RAN}')`));
      assert.strictEqual(occurrences(r.out, LATER_RAN), 0, r.out);
    }
  });
}

for (const [fx, said] of [
  ['cases/proxy.fixture.js', 'the pattern /^the counter is (\\d+)$/g carries the global flag g'],
  ['cases/subclass-sticky.fixture.js', 'the pattern /^the counter is (\\d+)$/y carries the sticky flag y'],
  ['cases/subclass-global.fixture.js', 'the pattern /^the counter is (\\d+)$/g carries the global flag g'],
  ['cases/subclass-flags.fixture.js', 'the pattern /^the counter is (\\d+)$/g carries the global flag g'],
]) {
  test(`D8: a pattern whose flags hide behind ${path.basename(fx, '.fixture.js')} is refused by name`, () => {
    const r = runHere(fx);
    assertRedSaying(r, `fixtures/refusal/${fx}:${lineOf(fx, 'reg.define(pattern')}: error[stateful-flag]: ${said}`);
  });
}

/** vitest on node over spec files of fixtures/refusal, with an optional name filter. @param {string[]} specs @param {string} [filter] */
function vitestRun(specs, filter) {
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const r = spawnSync('node', [path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'), 'run',
    '--config', path.join(ROOT, 'fixtures', 'refusal', 'vitest.config.mjs'), ...(filter ? ['-t', filter] : []),
    ...specs.map((s) => path.join(ROOT, 'fixtures', 'refusal', s))], { cwd: ROOT, encoding: 'utf8', env });
  if (r.error) throw new Error(`cannot run vitest on this host: ${r.error.message}`);
  return { status: r.status, out: r.stdout + r.stderr };
}

/** `<place>: error[stateful-flag]` for a vitest spec's refused define. @param {string} spec */
const vitestPlaced = (spec) => `fixtures/refusal/${spec}:${lineOf(spec, '.define(/^')}: error[stateful-flag]: `;

test('vitest: bindRunner(vitest.test) without the vitest entry, refusal caught, under a filter: red', () => {
  const spec = 'vitest-bindrunner.vitest-spec.mjs';
  assertRedSaying(vitestRun([spec], 'a test of its own'), vitestPlaced(spec));
});

test('vitest: a hand-built refusal the spec catches, without the vitest entry: red', () => {
  const spec = 'vitest-hand-built.vitest-spec.mjs';
  assertRedSaying(vitestRun([spec]), vitestPlaced(spec));
});

test('vitest: a filter that matches no test of the spec holding a caught refusal: red', () => {
  const spec = 'vitest-filtered-out.vitest-spec.mjs';
  assertRedSaying(vitestRun([spec, 'vitest-other.vitest-spec.mjs'], 'other test'), vitestPlaced(spec));
});

test('vitest: a refusal raised and caught inside a test body: red', () => {
  const spec = 'vitest-in-body.vitest-spec.mjs';
  assertRedSaying(vitestRun([spec]), vitestPlaced(spec));
});

test('vitest: a refusal raised and caught inside afterAll: red', () => {
  const spec = 'vitest-in-afterall.vitest-spec.mjs';
  assertRedSaying(vitestRun([spec]), vitestPlaced(spec));
});

/** vitest on node over one spec of fixtures/refusal, with a name filter. @param {string} spec */
function vitestFiltered(spec) {
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const r = spawnSync('node', [path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'), 'run',
    '--config', path.join(ROOT, 'fixtures', 'refusal', 'vitest.config.mjs'), '-t', 'a test of its own',
    path.join(ROOT, 'fixtures', 'refusal', spec)], { cwd: ROOT, encoding: 'utf8', env });
  if (r.error) throw new Error(`cannot run vitest on this host: ${r.error.message}`);
  return { status: r.status, out: r.stdout + r.stderr };
}

test('F4: a vitest name filter cannot hide a refusal at load (part A7)', () => {
  assertRedSaying(vitestFiltered('own.vitest-spec.mjs'), placed('own.vitest-spec.mjs'));
});

test('F4: nor when the spec catches the refusal: red from the record', () => {
  assertRedSaying(vitestFiltered('caught.vitest-spec.mjs'), `gherkin-node-test: ${placed('caught.vitest-spec.mjs')}`);
});

// --- D71, the row for the global flag, as far as it can be proven now ----------

test('D71, the global flag: the steps before the release notes pass with the outline\'s own step code', async () => {
  // The row's last step reads the upgrade section of the 0.13.0 release
  // notes, which a later unit writes; it stays unbound and the outline stays
  // in the debt register. Every step before it is run here, from the feature
  // file's own text, with the step code that binds it.
  const file = path.join(ROOT, 'scope', '0.13', 'features', 'how-a-refusal-arrives.feature');
  const parsed = parseFeature(fs.readFileSync(file, 'utf8'), file);
  // An expanded row's name carries its row number, as in "... flag [3]".
  const row = parsed.scenarios.find((s) => s.name.startsWith('A refusal added in 0.13.0 carries its short fixed '
    + 'name: a pattern carrying the global flag ['));
  assert.ok(row);
  const last = row.steps[row.steps.length - 1];
  assert.strictEqual(last.text, 'a reader of the upgrade section of the release notes finds that same name beside that refusal');
  const reg = new StepRegistry();
  require('./steps/how-a-refusal-arrives.steps')(reg);
  assert.strictEqual(reg.find(last.text), null, 'the release-notes step is not bound');
  const world = await executeSteps([...parsed.background, ...row.steps.slice(0, -1)], reg, /** @type {any} */ ({}));
  assert.ok(world.failures.includes('error[stateful-flag]: '), world.failures);
});
