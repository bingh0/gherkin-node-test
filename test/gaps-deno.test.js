// @ts-check
'use strict';
// test/gaps-deno.test.js -- the declared gaps of Deno (D66, D153, unit 15).
//
// One test for each declared difference or limit that is Deno's own. Each
// passes while the gap exists and turns red, with "this gap is closed: remove
// its README line and the runner's allowance" and the line's name, when Deno
// (or a later release of the runner) closes it. Each starts a real Deno.
//
// Gaps pinned by a test of the unit that declared them (gap : test file : test name):
//  a refusal of the call's own registry, caught and shown by a stub run, ends green with the manifest withheld and no line (`caught-refusal-green`; D170) : test/one-manifest-rule.test.js : Deno, as it is (a question for the owner): the same project ends green with no line, the earlier manifest unchanged
//  a failing plain test in another test file of the run: Deno places this run's manifest on the red run, where Bun through the check withholds it (`bun-other-file-red`; unit 30b) : test/gaps-bun.test.js : Bun gap "another test file's failing test": through the check a failing plain test in another test file withholds the manifest (bun-exit-disagrees); Node, Deno and vitest with the reporter place it on the same red run (the controls)
//  a Node-kind worker's failure is not seen (D84, D124) : test/place-at-exit.test.js : Deno gap: a Node-kind worker's failure reaches no listener of the runner, even while its scenario runs: no failure-outside-step line; red from unreported-worker, the earlier manifest unchanged (unit 10)
//  work in flight when the test file ends (a child process): its failure comes after the placing (D154) : test/place-at-exit.test.js : Deno gap: a child process the last scenario leaves is still running when the test file ends: its failure is never seen, green, this run's manifest placed (a declared limit)
//  a rejection an end hook leaves unhandled comes after the placing : test/place-at-exit.test.js : D151 on Deno: an end hook leaves a rejection nobody handles: red, one line, this run's manifest placed (declared gap)
//  a failure in a user's unload listener registered after the runner's comes after the placing (D154) : test/place-at-exit.test.js : limit on Deno: a user's unload listener registered after the runner's fails after the placing: red, one line naming no manifest, this run's manifest placed
//  an exit inside a definer is not judged (D175; unit 36) : test/exit-before-end.test.js : D175 on Deno and plain Bun: an exit while the steps are being defined
//  a selection in which no scenario ran, ended with 0, is not shown (D184; unit 36) : test/exit-before-end.test.js : D184 declared: plain Bun and Deno do not show it
//  name filter not readable: a test file that skips every title is green with no manifest (D161) : test/file-skips-full-run.test.js : declared limit (Deno, D161): the filter cannot be read, so a test file that skips every title is green with no manifest
//  name filter not readable: a filter that keeps every check and leaves a scenario out is named as a skip : test/untagged-skip.test.js : declared limit: a Deno name filter is not readable, so a filter that keeps every check and leaves a scenario out is named as a skip
//  run of one test file by path judged for a test-file skip (D160) : test/file-skips-full-run.test.js : declared limit (D160): Node and Deno give the test file no sign of what the run was asked to run (measured: argv, execArgv and environment are the same for a path and for none), so a run of one test file by path is judged
//  describe.skip around the call registers nothing : test/file-skips-full-run.test.js : declared limit (D161): describe.skip around the call on Node and Deno never runs the call, so nothing can be named: green, no manifest
//  a worker of the browser kind that nobody listens to turns the run red (D84; the listened-to case needs preventDefault) : test/outside.test.js : D84 on Deno: a failing browser-kind worker nobody listens to turns the run red
//  a browser-kind worker the author listens to without marking the failure handled is red, unlike Node (D135) : test/outside.test.js : D135 on Deno: a worker the author listens to without marking the failure handled is red, and says how to mark it
//  a timer through a copy taken before the runner loaded is not seen (all four) : test/pending-timers-end.test.js : D158, a declared limit on Deno: a timer through a copy taken before the runner loaded is not seen: green, no line
//  a step starts a worker of the kind Deno cannot report on, through executeSteps : test/unreported-worker.test.js : executeSteps on Deno, a declared limit: a step starts a worker of the kind Deno cannot report on: green, no line
//
// Not testable: a rejection after the last test is cut to "Uncaught error from <file> FAILED" by Deno itself (red either way): a wording of Deno's, no behaviour to expect.
//
// Gaps whose new test is here:
//  unit 37 (E35): where Deno may not read the runner's own file (a package under node_modules), fake timers that stop the turn end the file with "Promise resolution is still pending"
//  unit 37 (E9): a wrapper that drops the promise hides a step that never settles, and a failure that lands after the file has ended
//  unit 37 (D195, E6): a test file with a test of its own before the call loses the refusal of a tag line's word: exit 0, no line, no scenario
//  --fail-fast names the scenarios it did not run as skipped by the test file (red either way; first review, F3)
//  a call with no manifest whose test file skips every title is green on Deno (second read, item 2; the older test of D162 runs Node and Bun only)
//  a static ESM import of node:timers is not counted; node:timers/promises is, when the runner loads first (second read, item 4: the first review's F4 had put the timer import before the runner's, D158's case)
//  an exit with 0 before the call's own checks ran keeps the older manifest, green (D179, D134; unit 36)
//  an ESM import of node:timers is not shared with the CommonJS object, so a timer set through it is not counted
//  an exit with 0 between scenarios, before every scenario has run, is not judged on Deno: green, no line (the README's line `exit-before-end`; D175, unit 33), and an exit in an earlier unload listener hides a test-file skip (`user-exit`)
const test = require('node:test');
const assert = require('node:assert');
const { runCase, writeCase } = require('../fixtures/needs/spawn');
const { skipBody, MANIFEST, SEED } = require('../fixtures/needs/skipcase');
const { closed } = require('./gaps/closed');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { runStaticEsm } = require('./gaps/esm-case');

const FEATURE = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n';
/** A test file whose step sets a timer through an import of `mod`, which still pends when the file ends. @param {string} mod @param {string} set */
const body = (mod, set) => `const defs = { sandbox: (reg) => { reg.define(/^a thing$/, async () => { const t = await import('${mod}'); ${set}; }); } };\n`
  + "const { test } = require('node:test');\nrunFeatures('features', defs);\n";

test('Deno gap "ESM import of node:timers": a timer set through it is not counted (green, no line); the same through node:timers/promises is (red, the control)', { timeout: 120000 }, () => {
  const through = runCase('Deno', { features: { 'sandbox.feature': FEATURE }, body: body('node:timers', 't.setTimeout(() => {}, 700)') });
  assert.ok(through.status === 0 && !through.out.includes('error[pending-timer]'),
    `${closed('ESM import of node:timers', 'a timer set through an ESM import of node:timers is not counted on Deno')}\n${through.out}`);
  const control = runCase('Deno', { features: { 'sandbox.feature': FEATURE }, body: body('node:timers/promises', 't.setTimeout(700).catch(() => {})') });
  assert.ok(control.status !== 0 && control.out.includes('error[pending-timer]'), `the control: node:timers/promises is seen on Deno:\n${control.out}`);
});

const TWO = 'Feature: Sandboxed\n  Scenario: first one\n    Given a thing\n  Scenario: second one\n    Given a thing\n';
const FAILS_ONCE = "const defs = { sandbox: (reg) => { reg.define(/^a thing$/, () => { if (!globalThis.__d) { globalThis.__d = 1; throw new Error('boom'); } }); } };\n"
  + "runFeatures('features', defs, { manifest: 'features/run-manifest.ndjson' });\n";

test('Deno gap "--fail-fast": the scenario it did not run is named as skipped by the test file (red either way); without the flag nothing is named (the control)', { timeout: 120000 }, () => {
  const ff = runCase('Deno', { features: { 'sandbox.feature': TWO }, body: FAILS_ONCE, args: ['--fail-fast'] });
  assert.ok(ff.status !== 0 && ff.out.includes('error[untagged-skip]') && ff.out.includes('"Sandboxed :: second one"'),
    `${closed('--fail-fast', 'Deno --fail-fast names the scenarios it did not run as skipped by the test file')}\n${ff.out}`);
  const control = runCase('Deno', { features: { 'sandbox.feature': TWO }, body: FAILS_ONCE });
  assert.ok(control.status !== 0 && !control.out.includes('error[untagged-skip]'), `the control, without --fail-fast:\n${control.out}`);
});

// Second read, item 2: the first review's measurement put the timer import before the runner's, which is D158's case
// (a copy taken before the runner loaded), not the usual layout. Measured with the runner loaded first: Deno does
// count a static node:timers/promises, and does not count a static node:timers.
test('Deno gap "static ESM import of node:timers": a timer set through it is not counted (green, no line); the same file on Node is (red, the control)', { timeout: 120000 }, () => {
  const deno = runStaticEsm('Deno', 'node:timers');
  assert.ok(deno.status === 0 && !deno.counted,
    `${closed('static ESM import of node:timers', 'a timer set through a static ESM import of node:timers is not counted on Deno')}\n${deno.out}`);
  const node = runStaticEsm('Node', 'node:timers');
  assert.ok(node.status !== 0 && node.counted, `the control: the same file on Node:\n${node.out}`);
});

test('Deno: a static import of node:timers/promises is counted when the runner is loaded first, and not when it is taken before (D158)', { timeout: 120000 }, () => {
  const first = runStaticEsm('Deno', 'node:timers/promises');
  assert.ok(first.status !== 0 && first.counted,
    `${closed('ESM import of node:timers/promises', 'the README names only node:timers for Deno: a static node:timers/promises is counted when the runner loads first')}\n${first.out}`);
  const before = runStaticEsm('Deno', 'node:timers/promises', 'import-first');
  assert.ok(before.status === 0 && !before.counted,
    `${closed('timer module taken before the runner (D158)', 'a timer through a copy taken before the runner loaded is not seen')}\n${before.out}`);
});

// Second read, item 2: the header named a test of D162 that runs Node and Bun only. This test starts Deno.
// A call with no manifest whose test file skips every title is green (it cannot be told from a stub that
// runs nothing). The control: the same call with one title skipped is red by untagged-skip.
const TWO_TITLES = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
test('Deno gap "no manifest, every title skipped": green, nothing named; one title skipped is red by untagged-skip (the control)', { timeout: 120000 }, () => {
  const deno = (/** @type {string[]} */ match) => runCase('Deno', { features: { 'sandbox.feature': TWO_TITLES }, files: {}, read: [], body: skipBody('Deno', { shape: 'wrapper', match, opts: '{}' }) });
  const control = deno(['a sandboxed run is confined']);
  assert.ok(control.status !== 0 && control.out.includes('untagged-skip'), `the control:\n${control.out}`);
  const every = deno(['']);
  assert.ok(every.status === 0 && !every.out.includes('untagged-skip'),
    `${closed('no manifest, every title skipped', 'a call with no manifest whose test file skips every title is green on Deno')}\n${every.out}`);
});

// Unit 33 (D175): Deno's name filter cannot be read, so the runner cannot tell a whole run from a selected one there and
// does not judge a success exit that comes before every scenario has run. `process.exit` and `Deno.exit` alike: green,
// no line, the older manifest left in place. The control is Node, where the same test file is red with the one line
// (test/exit-before-end.test.js pins it; one row is repeated here so that this test cannot pass on a file that never exits).
test('Deno gap "exit before the end": an exit with 0 after the first of three scenarios is green with no line, with and without a manifest; the same file on Node is red by early-exit (the control)', { timeout: 240000 }, () => {
  const three = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n  Scenario: the counter is shown\n    Given a thing\n';
  const go = (/** @type {'Node' | 'Deno'} */ rt, /** @type {string} */ fn, /** @type {string | undefined} */ opts) => runCase(rt, { features: { 'sandbox.feature': three }, files: { [MANIFEST]: SEED }, read: [MANIFEST],
    body: skipBody(rt, { shape: 'wrapper', match: ['no such title'], opts, exitAfter: { match: 'confined', code: 0, fn } }) });
  const control = go('Node', 'process.exit', undefined);
  assert.ok(control.status !== 0 && control.out.includes('error[early-exit]: the process ended early, with code 0, before every scenario had run.'), `the control:\n${control.out}`);
  for (const fn of ['process.exit', 'Deno.exit']) {
    for (const opts of [undefined, '{}']) {
      const r = go('Deno', fn, opts);
      assert.ok(r.out.includes('leaving'), `${fn} ${opts}: the exit call was reached:\n${r.out}`);
      assert.ok(r.status === 0 && !r.out.includes('early-exit') && !r.out.includes('the counter is saved'),
        `${closed('exit before the end', 'a success exit between scenarios, before every scenario has run, is not judged on Deno')}\n${fn} ${opts}:\n${r.out}`);
      assert.strictEqual(r.read[MANIFEST], SEED, `${fn}: the older manifest stays`);
    }
  }
});

// First review of unit 36, F7 (D179, D134): the filter cannot be read, so a placing whose checks have not run is not armed
// during an exit: the older manifest stays and the run is green. The control is Node, where the same file is red.
test('Deno gap "exit before the checks": an exit with 0 before the call\'s own checks ran keeps the older manifest, green with no line; the same file on Node is red by early-exit (the control)', { timeout: 120000 }, () => {
  const skipped = 'Feature: Sandboxed\n  @skip\n  Scenario: a sandboxed run is confined\n    Given a thing\n';
  const go = (/** @type {'Node' | 'Deno'} */ rt) => runCase(rt, { features: { 'sandbox.feature': skipped }, files: { [MANIFEST]: SEED }, read: [MANIFEST],
    body: `runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: ${JSON.stringify(MANIFEST)} });\nprocess.exit(0);\n` });
  const control = go('Node');
  assert.ok(control.status !== 0 && control.out.includes('before every check of the runner had run'), `the control:\n${control.out}`);
  const r = go('Deno');
  assert.ok(r.status === 0 && !r.out.includes('early-exit') && r.read[MANIFEST] === SEED,
    `${closed('exit before the checks', 'a success exit before the checks ran keeps the older manifest on Deno, green')}\n${r.out}`);
});

// Unit 33: the README's line `user-exit`, which Node left when D175 was built (there the run is now red by early-exit).
// On Deno a user's unload listener registered before the call ends the process first and hides a scenario the test file
// skipped. The control: the same file without the listener is red by untagged-skip.
test('Deno gap "explicit exit in a user end hook": a test-file skip is hidden (green, not named); the same file without the exit is red by untagged-skip (the control)', { timeout: 240000 }, () => {
  const two = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
  const go = (/** @type {string} */ prefix) => runCase('Deno', { features: { 'sandbox.feature': two }, files: { [MANIFEST]: SEED }, read: [MANIFEST],
    body: prefix + skipBody('Deno', { shape: 'wrapper', match: ['a sandboxed run is confined'] }) });
  const control = go('');
  assert.ok(control.status !== 0 && control.out.includes('untagged-skip'), `the control:\n${control.out}`);
  for (const fn of ['process.exit', 'Deno.exit']) {
    const hidden = go(`globalThis.addEventListener('unload', () => ${fn}(0));\n`);
    assert.ok(hidden.status === 0 && !hidden.out.includes('untagged-skip') && !hidden.out.includes('early-exit'),
      `${closed('explicit exit in a user end hook', 'an explicit exit in a user end hook hides a test-file skip on Deno')}\n${fn}:\n${hidden.out}`);
  }
});

// --- Unit 37 -----------------------------------------------------------------

const u = require('./gaps/unit37');

test('Deno gap "fake timers, the runner\'s file not readable": installed under node_modules, the file ends with "Promise resolution is still pending"', { timeout: 120000 }, () => {
  const body = "runFeatures('features', { a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, () => { require('node:test').mock.timers.enable(); }); } }, { manifest: 'out/m.ndjson' });\n";
  const { dir, entry } = writeCase('Deno', { features: { 'a.feature': u.FEATURE }, files: { 'out/m.ndjson': u.SEED }, body });
  try {
    const pkg = path.join(dir, 'node_modules', 'gherkin-node-test');
    fs.mkdirSync(pkg, { recursive: true });
    for (const f of ['index.js', 'package.json']) fs.copyFileSync(path.join(__dirname, '..', f), path.join(pkg, f));
    fs.writeFileSync(path.join(dir, entry), `const { runFeatures } = require('gherkin-node-test');\n${body}`);
    const read = [`${dir}/features`, `${dir}/out`, `${dir}/${entry}`, path.join(__dirname, '..', 'package.json')];
    const r = spawnSync('deno', ['test', '--no-check', `--allow-read=${read.join(',')}`, '--allow-env', `--allow-write=${dir}/out`, `./${entry}`],
      { cwd: dir, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' }, timeout: 100000 });
    const out = r.stdout + r.stderr;
    assert.ok(r.status !== 0 && out.includes('Promise resolution is still pending'), `${closed('fake timers, the runner\'s file not readable', 'fake timers end green where the runner\'s file cannot be read')}\n${out}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('Deno gap "a wrapper that drops the promise": a step that never settles, or that fails after the file has ended, is green with no line', { timeout: 240000 }, () => {
  for (const [what, step] of [
    ['never settles', '() => new Promise(() => {})'],
    ['fails late', "async () => { for (let i = 0; i < 300; i++) await require('node:fs').promises.stat(__filename); throw new Error('late'); }"],
  ]) {
    const body = "const { test: own } = require('node:test');\nconst w = (n, o, f) => { const fn = typeof o === 'function' ? o : f; return own(n, () => { fn(); }); };\n"
      + `Object.assign(w, { skip: own.skip, todo: own.todo });\nconst bound = require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))}).bindRunner(w);\n`
      + `bound.runFeatures(require('node:path').join(__dirname, 'features'), { a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, ${step}); } }, { manifest: 'm.ndjson' });\n`;
    const r = u.on('Deno', body);
    assert.ok(r.status === 0 && !r.out.includes('error['), `${closed('a wrapper that drops the promise', `a dropped step that ${what} is not seen on Deno`)}\n${r.out}`);
  }
});

test('Deno gap "a tag line refused after a test of the file\'s own": exit 0, no line, no scenario; with no test of its own the file is refused (the control)', { timeout: 240000 }, () => {
  const features = { 'a.feature': 'Feature: A\n  @skip marks a scenario that is not run\n  Scenario: one\n    Given a\n' };
  const call = "runFeatures('features', { a: (r) => { r.define(/^a$/, () => { console.log('the scenario ran'); }); } });\n";
  const lost = runCase('Deno', { features, body: "require('node:test').test('own', () => {});\n" + call });
  assert.ok(lost.status === 0 && !lost.out.includes('is not a tag') && !lost.out.includes('the scenario ran'),
    `${closed('a tag line refused after a test of the file\'s own', 'on Deno a load error after a registration is lost (E6)')}\n${lost.out}`);
  const control = runCase('Deno', { features, body: call });
  assert.ok(control.status !== 0 && control.out.includes('is not a tag'), `the control:\n${control.out}`);
});
