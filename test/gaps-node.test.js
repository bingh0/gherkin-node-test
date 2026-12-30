// @ts-check
'use strict';
// test/gaps-node.test.js -- the declared gaps of Node (D66, D153, unit 15).
//
// One test for each declared difference or limit that is Node's own. Each
// passes while the gap exists and turns red, with "this gap is closed: remove
// its README line and the runner's allowance" and the line's name, when Node
// (or a later release of the runner) closes it. Each starts a real Node.
//
// Gaps pinned by a test of the unit that declared them (gap : test file : test name):
//  a comment between a method named `class` and its bracket is refused as a class (unit 37, E36) : test/unreadable-handler.test.js : the shape "a method named class with a comment before its bracket (declared limit)"
//  a description line that holds only a tag still parks the next scenario (D195) : test/tag-line.test.js : D195 declared limit on Node: a line that holds only a tag in the middle of a description ...
//  `@skip, @slow` and `@skip#42` still run the scenario (D195) : test/tag-line.test.js : D195 declared limit on Node: @skip, @slow and @skip#42 ...
//  a refusal of the call's own registry, caught and shown by a stub run, ends green with the manifest withheld and no line (`caught-refusal-green`; D170) : test/one-manifest-rule.test.js : Node, as it is (a question for the owner): the same project ends green with no line, the earlier manifest unchanged
//  a refusal of a registry of no call, caught, nothing showing it: red, and this run's manifest is placed (`uncalled-registry-refusal`; D152) : test/one-manifest-rule.test.js : Node, as it is (D152): the same project is red with the refusal's line, and the manifest, which answers for its own call, is placed
//  a failing plain test in another test file of the run: Node places this run's manifest on the red run, where Bun through the check withholds it (`bun-other-file-red`; unit 30b) : test/gaps-bun.test.js : Bun gap "another test file's failing test": through the check a failing plain test in another test file withholds the manifest (bun-exit-disagrees); Node, Deno and vitest with the reporter place it on the same red run (the controls)
//  run of one test file by path judged for a test-file skip (D160) : test/file-skips-full-run.test.js : declared limit (D160): Node and Deno give the test file no sign of what the run was asked to run (measured: argv, execArgv and environment are the same for a path and for none), so a run of one test file by path is judged
//  same, with no manifest (D160 with D162) : test/file-skips-full-run.test.js : declared limit (D160 with D162): a run of one test file by its path, no manifest, is judged on Node, Deno and plain Bun (no sign of the path)
//  --test-shard run not judged for a test-file skip : test/file-skips-full-run.test.js : 2R-2.2: a shard of Node's own test files (--test-shard=1/2) is not judged for a test file skip, manifest or none
//  node:test run() with isolation none and name patterns judged and cannot be read : test/file-skips-full-run.test.js : declared limit (D160): node:test run() with isolation none and testNamePatterns cannot be read, so a left-out scenario is named as a skip
//  describe.skip around the call registers nothing (Node and Deno) : test/file-skips-full-run.test.js : declared limit (D161): describe.skip around the call on Node and Deno never runs the call, so nothing can be named: green, no manifest
//  lower-level entry points not judged for a test-file skip : test/untagged-skip.test.js : a lower-level entry point takes no manifest and judges no full run: runFeatureFile with a skipping runner is not red (declared limit)
//  failure in a user's exit listener registered after the runner's comes after the placing (D154) : test/place-at-exit.test.js : limit on Node: a user's exit listener registered after the runner's fails after the placing: red, one line naming no manifest, this run's manifest placed
//  same, run directly : test/place-at-exit.test.js : limit on Node (direct): a user's exit listener registered after the runner's fails after the placing: red, one line naming no manifest, this run's manifest placed
//  an exit through a reference to process.exit saved before the runFeatures call is not seen as an exit call (`saved-exit`; unit 33) : test/exit-before-end.test.js : declared limit: on Node an exit through a reference to process.exit saved before the runFeatures call is not seen as an explicit exit ...
//  a runner of the host's own with a filter of its own, or a stub a test binds, counts as a whole run that was cut when the process ends with 0 (`bound-runner-exit`; unit 33) : test/exit-before-end.test.js : declared limit (bound-runner-exit), a question for the owner ... (two tests on Node, one on Bun through the check), and declared consequence on Node: a call bound to a stub ...
//  with a configuration file and isolation none the selection is in no flag, so a run cut short is not judged (`run-isolation-none`; unit 33) : test/exit-before-end.test.js : D175 on Node: with a configuration file and isolation none ...
//  a selection in which no scenario ran, ended with 0: red also for an honest run whose call is inside a describe; a run cut before its first scenario gets advice that does not fit (D184; unit 36) : test/exit-before-end.test.js : D184 declared: a call inside a describe
//  an exit with 0 above the runFeatures call is not seen (D175; unit 36) : test/exit-before-end.test.js : D175 on Node: the same exit through a reference to process.exit
//  global fetch leaves a timer of its own that counts (Node, vitest) : test/pending-timers-end.test.js : the global fetch on Node, awaited by a step shortly before the file ends: red, one line (the runtime's own timer counts: pinned)
//  timer set by a timer's callback after every scenario's life not counted (all four) : test/pending-timers-end.test.js : a declared limit on Node: a timer set by a timer's callback after the scenario's life is not counted: green, no line
//  timer through a copy taken before the runner loaded not seen (all four) : test/pending-timers-end.test.js : D158, a declared limit on Node: a timer through a copy taken before the runner loaded is not seen: green, no line
//  pending-timer judged on executeSteps / runFeature entry points : test/pending-timers-end.test.js : executeSteps on Node, a declared limit: a timer a step leaves pending is not judged: green, no line
//
// Not testable (a limit of documentation, or of what no runtime can do):
//  the binding's Node run needs Node 22.18 or later (type stripping) while engines allows 22.17: a limit of the version floor, shown by CI's 22.17 lane, not by a test of a gap.
//
// Gaps whose new test is here:
//  unit 37 (E5 a): an exit event emitted by hand with an exit of 0 in the same synchronous run is judged once, at the hand-made event: the run ends 0
//  unit 37 (E5): the runner's exit listener removed in an end hook, or removed and process.exit(0) in one step: green, no line, the manifest not placed
//  unit 37 (E5 b): an exit listener PREPENDED after the call that ends with 0 turns a failed scenario green under `node <file>`
//  unit 37 (E9): a wrapper that drops the test function's promise hides a step that never settles (green, no line)
//  unit 37 (E5 b): an earlier listener that ends the process beside an exit inside a definer ends 0 with no line
//  unit 37 (E5 b): an earlier listener that calls process.reallyExit(0) is not judged: a failed scenario ends 0 under `node <file>`
//  unit 37 (E1): beside a failing `todo` test, a placing that fails as the process ends, and a pending timer of a bound call, print their line and end 0
//  unit 37 (E10): a step that leaves Object.prototype.toJSON set forges the manifest's rows; a read function replaced before the runner is loaded is the one the runner takes
//  unit 37 (E5 b, second review F1): an earlier listener that only SETS process.exitCode = 0 is no exit call: a caught refusal ends 0 under `node <file>` (a question for the owner)
//  unit 37 (D195, second review F5): the plain refusal of a tag line's word, caught by the test file, ends green with no line (the owner's open question)
//  unit 37 (second review F5): runFeatureFile has no guard for a selection that ran nothing: a mistyped name filter ends 0 with no line
//  two spellings of one manifest path under --test-isolation=none are not caught by the shared-path guard
//  node:test run() with isolation none: an exit with 0 before every scenario has run is not judged, because nothing shows whether name patterns selected a part (the README's line `run-isolation-none`; D175, unit 33)
//  unit 37 (E1): a call of which every scenario is skipped prints its line and ends 0 beside a failing `todo` test, in a `describe` and at the file's root
//  unit 37 (E1): a stub that runs some scenarios of a call inside its `describe` and the rest later is red (`untagged-skip`)
//  unit 37 (E1): where the skip hook throws under `node --test`, an end hook the test file registered after the call does not run (in a `describe` on Node 22 the hook throws nothing and the later hook runs; unit 41)
//  unit 41: on Node 22 a call inside a `describe` ends 0 with its line beside a failing `todo` test (`failing-todo`), and where a later end hook of the block or an end hook of another `describe` throws (`end-hook-after-skip`) : test/regressions-0.13.test.js : declared limit on Node 22 under node --test ...
//  unit 41: a name filter in a configuration file's nodeOptions is not read on Node 22.17, and on Node 24 and later with isolation none and under `node <file>` (`run-isolation-none`) : test/exit-before-end.test.js : declared limit: a name filter written in a configuration file ...
//
// Closed in unit 33 (D175): an explicit exit in a user end hook no longer hides a test-file skip on Node: the run is red
// by early-exit (test/untagged-skip.test.js : D175 on Node: an explicit exit in a user end hook after a test-file skip is red by early-exit ...). The README's line `user-exit` now names Deno and Bun without the check.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { runCase } = require('../fixtures/needs/spawn');
const { closed } = require('./gaps/closed');
const { isolationNoneFlag, childNode } = require('../fixtures/child-env');
const u = require('./gaps/unit37');

const R = path.join(__dirname, '..');
const FEATURE = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n';
/** A test file whose one call claims the manifest path as spelled. @param {string} manifest */
const entry = (manifest) => `const path = require('node:path');\nconst gnt = require(${JSON.stringify(path.join(R, 'index.js'))});\n`
  + `gnt.runFeatures(path.join(__dirname, 'features'), { sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: ${JSON.stringify(manifest)} });\n`;

/** The spelling of the flag the Node on the PATH takes (22.17, the floor, has only the experimental one). */
const ISOLATION_NONE = isolationNoneFlag();

test('Node gap "manifest path spellings under isolation none": two test files in one process claiming one path spelled two ways are both run; the same spelling twice is refused (the control)', { timeout: 120000 }, () => {
  const run = (/** @type {string} */ a, /** @type {string} */ b) => runCase('Node', {
    features: { 'sandbox.feature': FEATURE }, body: '', entries: { a: entry(a), b: entry(b) }, args: [ISOLATION_NONE], read: ['m.ndjson'],
  });
  const same = run('m.ndjson', 'm.ndjson');
  assert.notStrictEqual(same.status, 0, `the control: one spelling twice is refused:\n${same.out}`);
  const spelled = run('m.ndjson', './m.ndjson');
  assert.strictEqual(spelled.status, 0,
    `${closed('manifest path spellings under isolation none', 'a --test-isolation=none run with two spellings of one manifest path')}\n${spelled.out}`);
});

// Unit 33 (D175): `node:test` `run()` with `isolation: 'none'` runs the test file inside the caller's process, where a
// name pattern is in no command-line flag. The runner cannot tell a whole run from a selected one there, so it does not
// judge an exit with 0 that comes before every scenario has run (D175's own exception; until the fix round after the first
// review, F1, such a run was red). The first two rows are why: every selected scenario ran, and the exit is the test
// file's end hook, or the calling program's own end after a clean run. The third is the gap: a whole run that is cut is
// green too. The control: with the default isolation the test file has a process of its own, the pattern reaches it as a
// flag, and the same cut whole run is red by early-exit.
test('Node gap "run() with isolation none": an exit with 0 before every scenario has run is not judged (green, no line), whether name patterns selected a part or not; with the default isolation a cut whole run is red by early-exit (the control)', { timeout: 120000 }, () => {
  const fs = require('node:fs');
  // Inside the repository: Deno's lane may write nowhere else. No file is named like a test file.
  const dir = path.join(R, 'fixtures', '.manifest-out', `run-exit-${process.pid}`);
  try {
    fs.mkdirSync(path.join(dir, 'features'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'features', 'alpha.feature'), 'Feature: Alpha\n  Scenario: one passes\n    Given ok\n  Scenario: two passes\n    Given ok\n');
    fs.writeFileSync(path.join(dir, 'run.entry.js'), `const { runFeatures } = require(${JSON.stringify(path.join(R, 'index.js'))});\nconst t = require('node:test');\n`
      + "const leave = () => { console.log('leaving'); process.exit(0); };\nif (process.env.LEAVE === 'after the first') t.afterEach(() => { if (globalThis.ran === 1) leave(); });\nif (process.env.LEAVE === 'end hook') t.after(leave);\n"
      + "runFeatures(require('node:path').join(__dirname, 'features'), { alpha: (r) => r.define(/^ok$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; console.log('scenario ' + globalThis.ran + ' ran'); }) });\n");
    fs.writeFileSync(path.join(dir, 'run.js'), "const { run } = require('node:test');\nconst s = run({ files: [require('node:path').join(__dirname, 'run.entry.js')], isolation: process.argv[2], ...(process.env.ONLY ? { testNamePatterns: [/definers|definitions|one passes/] } : {}) });\nlet bad = 0;\n"
      + "s.on('test:stdout', (e) => process.stdout.write(e.message)); s.on('test:stderr', (e) => process.stdout.write(e.message)); s.on('test:fail', () => { bad = 1; process.exitCode = 1; }); s.on('data', () => {});\ns.on('end', () => { console.log('the program ends'); process.exit(bad); });\n");
    const go = (/** @type {string} */ iso, /** @type {Record<string, string>} */ how) => {
      // `node`, not process.execPath: this file runs under Bun and Deno too. Without NODE_TEST_CONTEXT, with which run()
      // takes itself for a test file inside a test file and runs nothing.
      const env = { ...process.env, NO_COLOR: '1', ...how };
      delete env.NODE_TEST_CONTEXT;
      delete env.NODE_OPTIONS;
      const r = spawnSync('node', ['run.js', iso], { cwd: dir, encoding: 'utf8', env });
      const out = r.stdout + r.stderr;
      assert.ok(out.includes('scenario 1 ran') && !out.includes('scenario 2 ran') && out.includes(how.LEAVE ? 'leaving' : 'the program ends'), `${iso} ${JSON.stringify(how)}: one scenario ran, then the exit:\n${out}`);
      return { status: r.status, out };
    };
    const control = go('process', { LEAVE: 'after the first' });
    assert.ok(control.status !== 0 && control.out.includes('error[early-exit]: the process ended early, with code 0, before every scenario had run.'), `the control:\n${control.out}`);
    // Node 22 applies no name pattern under isolation none (measured by unit 28b, 22.17.1): there the first two rows would run both scenarios.
    const patterns = spawnSync('node', ['-p', 'process.versions.node'], { encoding: 'utf8' }).stdout.startsWith('22.') ? [] : [{ ONLY: '1', LEAVE: 'end hook' }, { ONLY: '1' }];
    for (const how of [...patterns, { LEAVE: 'after the first' }]) {
      const none = go('none', how);
      assert.ok(none.status === 0 && !none.out.includes('early-exit'),
        `${closed('run() with isolation none', 'node:test run() with isolation none is not judged for an exit before every scenario has run')}\n${JSON.stringify(how)}\n${none.out}`);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// Unit 37 (E1) and its closing steps: a call judges its skips at the end of its block or of the file, which is what keeps
// a real skip red beside a failing `todo` test. Where no scenario of the call has begun by then, the call is left to the
// exit (test/regressions-0.13.test.js holds the honest shapes). Two things are left of that.
const DESCRIBED = "const { describe, test } = require('node:test');\n";
const BOUND = `const bound = require(${JSON.stringify(path.join(R, 'index.js'))}).bindRunner(`;
const DIR_CALL = "bound.runFeatures(require('node:path').join(__dirname, 'features'), { sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: 'm.ndjson' });";

test('Node gap "every scenario of a call skipped, beside a failing todo": the line is printed and the run ends 0, inside a describe and at the file\'s root', { timeout: 120000 }, () => {
  for (const [what, the] of [['inside a describe', `describe('s', () => { ${DIR_CALL} });`], ['at the root', DIR_CALL]]) {
    const body = `${DESCRIBED}${BOUND}Object.assign((n, f) => test.skip(n, f), { skip: test.skip, todo: test.todo }));\n`
      + "test('not finished', { todo: true }, () => { throw new Error('not yet'); });\n" + `${the}\n`;
    const r = runCase('Node', { features: { 'sandbox.feature': FEATURE }, body, read: ['m.ndjson'] });
    assert.ok(r.status === 0 && r.out.includes('error[untagged-skip]'),
      `${closed('every scenario of a call skipped beside a todo', `a call of which every scenario is skipped ends 0 beside a failing todo (${what})`)}\n${r.out}`);
  }
});

test('Node gap "a bound call in a describe, run half later": a stub that runs one scenario inside the block and the other later is red with untagged-skip', { timeout: 120000 }, () => {
  const two = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
  const body = `${DESCRIBED}const bodies = [];\n${BOUND}Object.assign((n, f) => bodies.push([n, f]), { skip: () => {}, todo: () => {} }));\n`
    + `describe('s', () => { ${DIR_CALL} test('one', async () => { for (const [n, f] of bodies) if (n.endsWith('is confined')) await f(); }); });\n`
    + "test('the rest', async () => { for (const [n, f] of bodies) if (!n.endsWith('is confined')) await f(); });\n";
  const r = runCase('Node', { features: { 'sandbox.feature': two }, body, read: ['m.ndjson'] });
  assert.ok(r.status !== 0 && r.out.includes('error[untagged-skip]'),
    `${closed('a bound call in a describe, run half later', 'a stub that runs some of a described call\'s scenarios after the block')}\n${r.out}`);
});

// --- Unit 37: the declared limits of the regressions' fixes ------------------

const LIMIT = { timeout: 280000 };
/** @param {string} gap @param {string} what @param {import('./gaps/unit37').Ran} r */
const gone = (gap, what, r) => `${closed(gap, what)}\n${r.out}`;

test('Node gap "the exit listener removed": in an end hook before a later exit, at the end of the run, or in the step that exits: green, no line, the manifest not placed', LIMIT, () => {
  for (const [what, body] of [
    ['removed after each test, then an exit', "require('node:test').afterEach(() => process.removeAllListeners('exit'));\n" + u.call('', 'process.exit(0);')],
    ['removed after all tests of a clean run', "require('node:test').after(() => process.removeAllListeners('exit'));\n" + u.call()],
    ['removed and an exit in one step', u.call("process.removeAllListeners('exit'); process.exit(0);")],
  ]) {
    const r = u.nodeFile(body);
    assert.ok(r.status === 0 && u.silent(r) && r.manifest === u.SEED, gone('exit listener removed', `${what}: the run ends 0 with no line`, r));
  }
});

test('Node gap "a listener prepended after the call": a failed scenario ends 0 under node <file> and the manifest is not placed', LIMIT, () => {
  const r = u.nodeFile(u.call(u.FAILS) + "process.prependListener('exit', () => process.exit(0));\n");
  assert.ok(r.status === 0 && r.manifest === u.SEED, gone('prepended exit listener', 'an exit listener prepended after the call turns a failed run green', r));
});

test('Node gap "a wrapper that drops the promise": a step that never settles is green with no line', LIMIT, () => {
  const body = "const { test } = require('node:test');\nconst w = (n, o, f) => { const fn = typeof o === 'function' ? o : f; return test(n, () => { fn(); }); };\n"
    + `Object.assign(w, { skip: test.skip, todo: test.todo });\nconst bound = require(${JSON.stringify(path.join(R, 'index.js'))}).bindRunner(w);\n`
    + "bound.runFeatures(require('node:path').join(__dirname, 'features'), { a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, () => new Promise(() => {})); } }, { manifest: 'm.ndjson' });\n";
  const r = u.on('Node', body);
  assert.ok(r.status === 0 && u.silent(r) && r.manifest === u.SEED, gone('dropped promise', 'a wrapper that drops the promise hides a step that never settles', r));
});

test('Node gap "an exit inside a definer beside an earlier listener that ends the process": 0 with no line', LIMIT, () => {
  const r = u.nodeFile("process.on('exit', () => process.exit(0));\nrunFeatures('features', { a: () => { process.exit(0); } });\n");
  assert.ok(r.status === 0 && u.silent(r), gone('definer exit beside an earlier listener', 'an exit inside a definer prints no line there', r));
});

test('Node gap "process.reallyExit in an earlier listener": a failed scenario ends 0 under node <file>', LIMIT, () => {
  const r = u.nodeFile("process.on('exit', () => process.reallyExit(0));\n" + u.call(u.FAILS));
  assert.ok(r.status === 0 && r.manifest === u.SEED, gone('reallyExit', 'process.reallyExit in an earlier listener is not judged', r));
});

const TODO = "require('node:test')('not finished', { todo: true }, () => { throw new Error('not yet'); });\n";

test('Node gap "reds judged at the exit beside a failing todo": a placing that fails there and a pending timer of a bound call print their line and end 0', LIMIT, () => {
  const placing = u.on('Node', TODO + "require('node:test').after(() => { const f = require('fs'); f.rmSync('m.ndjson'); f.mkdirSync('m.ndjson'); });\n" + u.call());
  assert.ok(placing.status === 0 && placing.out.includes('error[manifest-placing-failed]'), gone('exit-time red beside a todo', 'a failed placing ends 0 beside a todo', placing));
  const bound = "const nt = require('node:test');\nconst w = Object.assign((n, f) => nt.test(n, f), { skip: nt.test.skip, todo: nt.test.todo });\n"
    + `const bound = require(${JSON.stringify(path.join(R, 'index.js'))}).bindRunner(w);\n`
    + "bound.runFeatures(require('node:path').join(__dirname, 'features'), { a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, () => { setInterval(() => {}, 60000).unref(); }); } }, { manifest: 'm.ndjson' });\n";
  const timer = u.on('Node', TODO + bound);
  assert.ok(timer.status === 0 && timer.out.includes('error[pending-timer]'), gone('exit-time red beside a todo', 'a pending timer of a bound call ends 0 beside a todo', timer));
});

test('Node gap "what E10 does not see": Object.prototype.toJSON forges the rows; a read function replaced before the runner is loaded is the runner\'s', LIMIT, () => {
  const forged = u.on('Node', u.call("Object.prototype.toJSON = () => 'x';"));
  assert.ok(forged.status === 0 && forged.manifest === '{"run-manifest":1}\n"x"\n"x"\n', gone('toJSON', 'a step that leaves Object.prototype.toJSON set forges the rows of the manifest', forged));
  const index = JSON.stringify(path.join(R, 'index.js'));
  const early = u.on('Node', "const f = require('fs'); const r = f.readFileSync;\nf.readFileSync = (p, e) => (String(p).includes('.ndjson.') ? 'x' : r(p, e));\n"
    + `delete require.cache[require.resolve(${index})];\nrequire(${index}).${u.call()}`);
  assert.ok(early.status !== 0 && early.out.includes('error[manifest-placing-failed]'), gone('read replaced before load', 'a read function replaced before the runner is loaded is the one the runner takes', early));
});

// L17. Also under isolation none, and on Bun through the check where no manifest is asked or a test path is given. In a
// whole run with a manifest there, a failing test of the file's own is red (`bun-exit-disagrees`), but this case, a
// failed check of the runner's own, ends 0 with no line (without the listener it ends 1). Plain Bun has a pin of its own
// (test/gaps-bun.test.js).
test('Node gap "an earlier listener that only sets the exit code": a caught refusal ends 0 under node <file>, with no line', LIMIT, () => {
  const body = "process.on('exit', () => { process.exitCode = 0; });\ntry { runFeatures('features', { a: (r) => { r.define(/^a$/g, () => {}); } }, {}); } catch {}\n"
    + "require('node:test').test('plain', () => {});\n";
  const r = u.nodeFile(body);
  assert.ok(r.status === 0 && !r.out.includes('gherkin-node-test: '), gone('earlier listener sets the code', 'an earlier exit listener that sets process.exitCode = 0 hides a failed check of the runner', r));
});

test('Node gap "a caught refusal of a tag line\'s word": the run ends 0 with no line', LIMIT, () => {
  const feature = 'Feature: A\n  @smoke prose\n  Scenario: one\n    Given a\n';
  const body = "try { runFeatures('features', { a: (r) => { r.define(/^a$/, () => {}); } }, {}); } catch {}\nrequire('node:test').test('plain', () => {});\n";
  const r = runCase('Node', { features: { 'a.feature': feature }, body });
  assert.ok(r.status === 0 && !r.out.includes('gherkin-node-test:'), gone('caught tag-line refusal', 'a parser refusal the test file catches ends green', { ...r, manifest: null }));
});

test('Node gap "runFeatureFile under a mistyped name filter": nothing runs, 0, no line', LIMIT, () => {
  const feature = 'Feature: A\n  Scenario: one\n    Given a\n';
  const body = `const reg = new (require(${JSON.stringify(path.join(R, 'index.js'))}).StepRegistry)();\nreg.define(/^a$/, () => { console.log('it ran'); });\n`
    + "runFeatureFile(require('node:path').resolve('features/a.feature'), reg);\n";
  const r = runCase('Node', { features: { 'a.feature': feature }, body, args: ['--test-name-pattern=nothing-has-this-name'] });
  assert.ok(r.status === 0 && !r.out.includes('gherkin-node-test:') && !r.out.includes('it ran'),
    gone('runFeatureFile under a mistyped filter', 'the empty-filter guard is runFeatures only', { ...r, manifest: null }));
});

// L23, the wide form (second closing step): where the skip hook throws, Node runs no later end hook of that block or
// file. A form that let them run was built and taken back: it turned red runs green. Unit 41: in a `describe` on Node 22
// the hook throws nothing (a throw there ends 0), so there the later hook runs and the run is red all the same.
test('Node gap "the skip hook throws": an end hook the test file registered after the runFeatures call does not run, at the file\'s root and, from Node 24 on, inside a describe (on Node 22 it runs there, and the run is red)', LIMIT, () => {
  const head = `const nt = require('node:test');\nconst fs = require('node:fs');\nconst w = Object.assign((n, f) => (n.endsWith(':: two') ? nt.test.skip(n, f) : nt.test(n, f)), { skip: nt.test.skip, todo: nt.test.todo });\n`
    + `const bound = require(${JSON.stringify(path.join(R, 'index.js'))}).bindRunner(w);\n`;
  const twoSteps = "bound.runFeatures(require('node:path').join(__dirname, 'features'), { a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, () => {}); } }, {});";
  const hooked = `nt.after(() => fs.writeFileSync('before-the-call', '')); ${twoSteps} nt.after(() => fs.writeFileSync('cleaned', ''));`;
  for (const [what, body] of [['at the root', `${hooked}\n`], ['inside a describe', `nt.describe('d', () => { ${hooked} });\n`]]) {
    const r = u.on('Node', head + body, { read: ['before-the-call', 'cleaned'] });
    const read = /** @type {any} */ (r).read;
    assert.ok(r.status !== 0 && r.out.includes('error[untagged-skip]') && read['before-the-call'] === '', `the control, ${what}:\n${r.out}`);
    if (what === 'inside a describe' && childNode()[0] < 24) assert.strictEqual(read.cleaned, '', `Node 22 runs the later hook of the block:\n${r.out}`);
    else assert.strictEqual(read.cleaned, null, gone('the skip hook throws', `an end hook registered after the call does not run where the skip hook throws (${what})`, r));
  }
});
