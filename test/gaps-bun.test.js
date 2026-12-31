// @ts-check
'use strict';
// test/gaps-bun.test.js -- the declared gaps of Bun (D66, D153, unit 15).
//
// One test for each declared difference or limit that is Bun's own. Each
// passes while the gap exists and turns red, with "this gap is closed: remove
// its README line and the runner's allowance" and the line's name, when Bun
// (or a later release of the runner) closes it. Each starts a real Bun.
//
// Gaps pinned by a test of the unit that declared them (gap : test file : test name):
//  a failure while a scenario runs reaches no listener of the runner (Bun fails the running test itself) : test/outside.test.js : Bun gap: a failure while a scenario runs reaches no listener of the runner; Bun fails the running test itself
//  without a manifest, a timer(0) the last step leaves fails in Bun's own red : test/outside.test.js : Bun gap: without a manifest, a timer(0) the last step leaves runs in the turn the runner waits and fails: Bun's own red, no pending-timer line; a rejection due at once is Bun's own red
//  a worker of the kind Bun cannot report on (the browser kind) : test/unreported-worker.test.js : executeSteps on Bun, a declared limit: a step starts a worker of the kind Bun cannot report on: green, no line
//  an end hook registered after the call that clears a timer runs after the judgement (row 11) : test/pending-timers-end.test.js : row 11 on Bun, a declared limit: the judgement comes before an end hook registered after the call, which clears the timer too late
//  a check killed with SIGKILL leaves its run folder; the run goes on and writes only its pending file : test/bun-check.test.js : a check killed with SIGKILL while Bun runs: the run goes on, its pending file stays as its record, nothing is placed, and the run folder is left (a declared limit)
//  a test file that does not parse (before Bun 1.5.0: any failure between tests) and claims nothing, beside a scenario that failed as recorded, is hidden (A8) : test/bun-check-table.test.js : the declared gap (A8): a failure between tests beside a scenario that failed as recorded agrees, and the manifest is placed
//  a failure whose message Bun rewrites cannot be told from the scenario's own : test/bun-check-table.test.js : a row "failed" whose message the runner could not tell in advance (null): agrees, a declared limit
//  without the check: a run of one test file by path is judged; a test file that skips every title is green : test/file-skips-full-run.test.js : declared limit (D160): Bun without the check cannot tell a run of one test file by path from a full run, so it is judged
//  without the check, a skip with a manifest is green : test/file-skips-full-run.test.js : declared limit (D161): plain Bun without the check, a test file that skips every title with a manifest is green
//  a call with no manifest whose test file skips every title is green : test/file-skips-full-run.test.js : declared limit (D162): a call with no manifest whose test file skips every title, checks too, is green (it cannot be told from a stub that runs nothing)
//  a name filter (-t) that keeps every check and leaves a scenario out is named as a skip : test/untagged-skip.test.js : declared limit: a plain bun test -t is not readable, so a filter that keeps every check and leaves a scenario out is named as a skip
//  describe.skip around the call: the call runs, its end hook does not : test/untagged-skip.test.js : describe.skip around the whole call: Bun is red by the check's own, untrue line (declared limit: the call runs, its end hook does not), vitest names the scenarios, Node and Deno never run the call (declared limit)
//
// Not yet pinned, findings for the next builder: (1) a name filter that reaches only unmet scenarios runs no end hook on Bun and exits 0, all-unmet not judged (DESIGN.md, unit 12): test/host-needs-run.test.js's row "all-unmet: a run in which nothing ran is red ..." judges Node, Deno and vitest; its Bun side was not read. (2) a call bound to another runner in a plain Bun program is not judged for test-file skips (D164, unit 13): test/bun-bound-runner.test.js pins that no manifest is placed there, not the missing skip judgement.
//
//  two checks at once in one project may refuse one another (`bun-foreign-run`; first review, F3) : test/bun-check-table.test.js : a pending file of another run: bun-foreign-run
//  a refusal of the call's own registry, caught and shown by a stub run: Bun is red with one line where Node and Deno are green (`caught-refusal-green`; D170) : test/one-manifest-rule.test.js : Bun: a refusal of the call that a stub run of its step showed, the step catching it: red, one line says the manifest was withheld and why
//  a refusal of a registry of no call, caught, nothing showing it: the check places nothing where Node places (`uncalled-registry-refusal`) : test/one-manifest-rule.test.js : Bun: a step feeds a registry of no call a refused pattern and catches the refusal, nothing showing it: red, the refusal's line; the check places nothing
//  plain Bun judges no call bound to a wrapper (D178; unit 36) : test/exit-before-end.test.js : D178 on plain Bun: not seen
//  plain Bun does not judge an exit inside a definer, nor show a selection in which nothing ran (D175, D184; unit 36) : test/exit-before-end.test.js : D184 declared: plain Bun and Deno do not show it
//
// Gaps whose new test is here:
//  unit 37 (D177's exception): a bunfig.toml that spells the `preload` key with an escape gets the exception, and an exit in that preload ends 0
//  unit 39 (`bun-refusal-exit-listener`): on Bun an exit listener that sets the code to 0 hides every red of a run with a refusal or a folder fault
//  unit 39 (`bun-timer-exit-listener`), closed by unit 40: on Bun a later exit listener that sets the code to 0 hid a run with a pending timer
//  unit 37 (E35), closed by Bun 1.5.0 (unit 40): a fake timer left pending is red (`pending-timer`) through the check and green on Node and Deno
//  an explicit exit in a user end hook hides a test-file skip on Bun without the check (second read, item 2; the older test of that name runs Node only)
//  a failing worker of the browser kind is not reported by Bun (D97, D126; second read, item 2: the test D126 asks for)
//  closed by Bun 1.5.0 (unit 40): a static ESM import of node:timers or node:timers/promises is not shared with the CommonJS object, so a timer set through it is not counted (first review, F4)
//  Bun prints no line for a passing test under a coding agent's variable (the README's line `reporter-output`); the passing scenarios are read from its JUnit report
//  a failing plain test in another test file of the run withholds the manifest through the check, where Node, Deno and vitest place it (the README's line `bun-other-file-red`; unit 30b)
//  an exit with 0 between scenarios, before every scenario has run, is not judged on Bun without the check: green, no line (the README's line `exit-before-end`; D175, unit 33)
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { run } = require('../fixtures/verdict/spawn');
const { run: runPending } = require('../fixtures/pending/spawn');
const { closed } = require('./gaps/closed');
const { plainReporterEnv, childBunIs } = require('../fixtures/child-env');
const { runStaticEsm } = require('./gaps/esm-case');
const { runCase } = require('../fixtures/needs/spawn');
const { skipBody, MANIFEST, SEED } = require('../fixtures/needs/skipcase');

const ROOT = path.join(__dirname, '..');

// Unit 28 (the first CI run): the cause of this gap is not the terminal. Bun 1.4.4 and 1.4.5 print no `(pass)` line
// where the environment holds a coding agent's variable (AGENT=1; CLAUDECODE=1 where AGENT is not set), and print it where it
// does not, on a terminal or off one. Every earlier run of this test was under such an agent, where the missing line
// was read as "off a terminal"; on CI and in a person's own shell the line is there. Unit 30 gave the gap its true
// name here, in the README's line `reporter-output` and in DESIGN.md's row (it was "reporter output off a terminal"). The
// test sets the variable itself, both ways, so that it reads the same under an agent, in a shell and on CI.
test('Bun gap "reporter output under a coding agent\'s variable": under a coding agent\'s variable (AGENT=1) a passing test prints no line of its own, without it it does; a failing one does both ways; the JUnit report holds both', { timeout: 120000 }, () => {
  /** @param {Record<string, string>} extra */
  const bun = (extra) => {
    const r = spawnSync('bun', ['test', './fixtures/verdict/suite.fixture.js'], { cwd: ROOT, encoding: 'utf8', env: { ...plainReporterEnv(process.env), NO_COLOR: '1', NODE_TEST_CONTEXT: '', ...extra } });
    if (r.error) throw new Error(`cannot run Bun on this host: ${r.error.message}`);
    return r.stdout + r.stderr;
  };
  // AGENT, where it is set, decides alone (measured: AGENT= with CLAUDECODE=1 gives the plain print), so it is the one set here.
  const agent = bun({ AGENT: '1' });
  assert.ok(agent.includes('(fail) Verdict :: fails at its step'), `a failing test prints its line:\n${agent}`);
  assert.ok(!agent.includes('(pass) Verdict :: plain pass'),
    `${closed('reporter output under a coding agent\'s variable', 'Bun prints no line for a pass under a coding agent\'s variable (the verdict oracle reads its JUnit report instead; drop that branch of verdictOf)')}\n${agent}`);
  // The control: the variable is the cause. Without it the same run, off a terminal, prints the pass.
  const plain = bun({});
  assert.ok(plain.includes('(fail) Verdict :: fails at its step'), `a failing test prints its line:\n${plain}`);
  assert.ok(plain.includes('(pass) Verdict :: plain pass'), `without a coding agent's variable Bun prints a passing test's line off a terminal:\n${plain}`);
  assert.deepStrictEqual(run('Bun').verdicts['plain pass'], 'pass', 'the JUnit report holds the pass');
});

for (const mod of /** @type {const} */ (['node:timers/promises', 'node:timers'])) {
  test(`Bun gap "ESM import of ${mod}", closed by Bun 1.5.0: a timer set through a static import is counted (red); before 1.5.0 it is not (green, no line); the same file on Node is (red, the control)`, { timeout: 120000 }, () => {
    const bun = runStaticEsm('Bun', mod);
    // Unit 40: Bun 1.5.0 renews an ES module's import of a runtime module when the runner wraps its functions, as Node does.
    if (childBunIs(1, 5)) assert.ok(bun.status !== 0 && bun.counted, bun.out);
    else assert.ok(bun.status === 0 && !bun.counted,
      `${closed(`ESM import of ${mod}`, 'a timer set through an ESM import of node:timers is not counted on Bun')}\n${bun.out}`);
    const node = runStaticEsm('Node', mod);
    assert.ok(node.status !== 0 && node.counted, `the control: the same file on Node:\n${node.out}`);
  });
}

// Second read, item 2 (D97, D126): the test D126 asks for. Bun reports nothing
// of a failing worker of the browser kind: run through executeSteps (which
// refuses no worker), the step awaits a worker whose code throws and the run is
// green with nothing said. The control: a failing worker of the Node kind, which
// Bun does report, makes the same run red.
test('Bun gap "failing worker of the browser kind": Bun reports nothing of its failure (green, nothing said); a failing worker of the Node kind is reported (red, the control)', { timeout: 120000 }, () => {
  const env = { ENTRY: 'executeSteps', WORKER_CODE: 'fails', WORKER_AWAIT: '1' };
  const node = runPending('Bun', { ...env, WORKER: 'node' });
  assert.notStrictEqual(node.status, 0, `the control: Bun reports the failing worker of the Node kind:\n${node.out}`);
  assert.ok(node.out.includes('FIXTURE: the worker failed'), node.out);
  const browser = runPending('Bun', { ...env, WORKER: 'browser' });
  assert.ok(browser.status === 0 && !browser.out.includes('FIXTURE: the worker failed'),
    `${closed('failing worker of the browser kind', 'Bun reports nothing of the failure of a worker of the browser kind (D126: a step that starts one is red by unreported-worker; drop that refusal for Bun)')}\n${browser.out}`);
});

// Second read, item 2: the header named a test that runs Node only. This test starts Bun. A user's end
// hook that ends the process (afterAll with process.exit(0)) hides a scenario the test file skipped: plain
// Bun is green and says nothing of the skip. The control: the same file without the exit hook is red by untagged-skip.
const TWO = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
const SKIP_ONE = { shape: /** @type {const} */ ('wrapper'), match: ['a sandboxed run is confined'] };
test('Bun gap "explicit exit in a user end hook": a test-file skip is hidden (green, not named); the same file without the exit is red by untagged-skip (the control)', { timeout: 120000 }, () => {
  const bun = (/** @type {string} */ prefix) => runCase('Bun', { bun: 'plain', features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, body: prefix + skipBody('Bun', SKIP_ONE), read: [MANIFEST] });
  const control = bun('');
  assert.ok(control.status !== 0 && control.out.includes('untagged-skip'), `the control:\n${control.out}`);
  const hidden = bun("require('bun:test').afterAll(() => process.exit(0));\n");
  assert.ok(hidden.status === 0 && !hidden.out.includes('untagged-skip'),
    `${closed('explicit exit in a user end hook', 'an explicit exit in a user end hook hides a test-file skip on Bun without the check')}\n${hidden.out}`);
});

// Unit 30b (the owner's answer to unit 30's sixth question): the README's line `bun-other-file-red`. One call with a
// manifest in one test file, one plain test that fails in another test file of the same run. The run is red on every
// runtime. Through the check Bun places nothing (`bun-exit-disagrees`, D94: the check cannot tell this failure from work
// left by the call's file) and the run's pending file stays as its record. The controls: Node, Deno and vitest with the
// reporter place this run's manifest on the same red run.
const ONE = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n';
const THIS_RUN_ROW = '{"file":"sandbox.feature","title":"a sandboxed run is confined","status":"passed"}';
test('Bun gap "another test file\'s failing test": through the check a failing plain test in another test file withholds the manifest (bun-exit-disagrees); Node, Deno and vitest with the reporter place it on the same red run (the controls)', { timeout: 240000 }, () => {
  /** @param {'Node' | 'Bun' | 'Deno' | 'vitest'} rt */
  const on = (rt) => {
    const testFn = rt === 'vitest' ? "const { test } = await import('vitest');" : `const { test } = require('${rt === 'Bun' ? 'bun:test' : 'node:test'}');`;
    return runCase(rt, {
      features: { 'sandbox.feature': ONE }, files: { [MANIFEST]: SEED }, body: '', read: [MANIFEST],
      entries: {
        claims: `runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: ${JSON.stringify(MANIFEST)} });\n`,
        other: `${testFn}\ntest('a plain test that fails', () => { throw new Error('FIXTURE: plain red'); });\n`,
      },
    });
  };
  for (const rt of /** @type {const} */ (['Node', 'Deno', 'vitest'])) {
    const control = on(rt);
    assert.ok(control.status !== 0 && control.out.includes('FIXTURE: plain red'), `the control on ${rt} is red by the plain test:\n${control.out}`);
    assert.ok((control.read[MANIFEST] ?? '').includes(THIS_RUN_ROW), `the control on ${rt} places this run's manifest:\n${control.read[MANIFEST]}\n${control.out}`);
  }
  const bun = on('Bun');
  assert.ok(bun.status !== 0 && bun.out.includes('FIXTURE: plain red'), `Bun is red by the plain test:\n${bun.out}`);
  assert.ok(bun.read[MANIFEST] === SEED && bun.out.includes('error[bun-exit-disagrees]'),
    `${closed('another test file\'s failing test', 'through the check a failing plain test in another test file of the run withholds the manifest, where Node, Deno and vitest place it')}\n${bun.out}\n${bun.read[MANIFEST]}`);
  assert.ok((bun.pending?.[MANIFEST] ?? '').includes(THIS_RUN_ROW), `the run's pending file stays as its record:\n${bun.pending?.[MANIFEST]}`);
});

// Unit 33 (D175): plain `bun test` gives the runner no way to tell a whole run from a selected one (only the check's mark
// does), so a success exit that comes before every scenario has run is not judged there: green, no line. The control:
// the same test file through the check is red with the one early-exit line.
const THREE = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n  Scenario: the counter is shown\n    Given a thing\n';
test('Bun gap "exit before the end": without the check an exit with 0 after the first of three scenarios is green with no line, with and without a manifest; through the check the same file is red by early-exit (the control)', { timeout: 240000 }, () => {
  // Two shapes: a wrapper bound with bindRunner that exits after the first scenario's body, and a hook of the test file
  // beside Bun's own runner (whose scenarios install the runner's exit judge, so that only the missing mark of a check
  // keeps the run from being judged).
  const shapes = [
    (/** @type {string | undefined} */ opts) => skipBody('Bun', { shape: 'wrapper', match: ['no such title'], opts, exitAfter: { match: 'confined', code: 0 } }),
    (/** @type {string | undefined} */ opts) => "require('bun:test').afterEach(() => { if (globalThis.ran === 1) { console.log('leaving'); process.exit(0); } });\n"
      + `runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => { globalThis.ran = (globalThis.ran ?? 0) + 1; }); } }, ${opts ?? `{ manifest: ${JSON.stringify(MANIFEST)} }`});\n`,
  ];
  for (const shape of shapes) {
    const go = (/** @type {'plain' | 'check'} */ bun, /** @type {string | undefined} */ opts) => runCase('Bun', { bun, features: { 'sandbox.feature': THREE }, files: { [MANIFEST]: SEED }, read: [MANIFEST], body: shape(opts) });
    const control = go('check', '{}');
    assert.ok(control.status !== 0 && control.out.includes('error[early-exit]: the process ended early, with code 0, before every scenario had run.'), `the control:\n${control.out}`);
    for (const opts of [undefined, '{}']) {
      const r = go('plain', opts);
      assert.ok(r.out.includes('leaving'), `the exit call was reached:\n${r.out}`);
      assert.ok(r.status === 0 && !r.out.includes('early-exit'),
        `${closed('exit before the end', 'a success exit between scenarios, before every scenario has run, is not judged on Bun without the check')}\n${opts}:\n${r.out}`);
      assert.strictEqual(r.read[MANIFEST], SEED, 'the older manifest stays');
    }
  }
});

// --- Unit 37 -----------------------------------------------------------------

const u = require('./gaps/unit37');

test('Bun gap "an escaped preload key": beside --pass-with-no-tests and no test file, an exit in that preload ends 0', { timeout: 280000 }, () => {
  const r = require('../fixtures/bun-check/client').drive({
    files: { 'bunfig.toml': '[test]\n"pre\\u006coad" = ["./p.js"]\n', 'p.js': 'process.exit(0);\n' },
    actions: [{ do: 'check', args: ['--pass-with-no-tests'], env: { NO_COLOR: '1' } }], read: [],
  }).results[0];
  assert.ok(r.status === 0, `${closed('an escaped preload key', 'a preload key spelled with an escape is not seen by the check')}\n${r.out}`);
});

test('Bun gap "a fake timer left pending", closed by Bun 1.5.0: green through the check, as on Node and on Deno, and red before 1.5.0; a real timer under fake ones stays red', { timeout: 280000 }, () => {
  const bun = u.on('Bun', u.call('', "require('bun:test').jest.useFakeTimers(); setTimeout(() => {}, 50);"));
  // Unit 40: Bun 1.5.0 puts functions of its own in the globals' place while fake timers are on, as Node and Deno do.
  if (childBunIs(1, 5)) assert.ok(bun.status === 0 && !bun.out.includes('error[pending-timer]') && bun.manifest !== u.SEED, bun.out);
  else assert.ok(bun.status !== 0 && bun.out.includes('error[pending-timer]'), `${closed('a fake timer left pending', 'Bun judges a timer its own fake timers hold')}\n${bun.out}`);
  // Set before the fake timers, or through `node:timers`, which Bun 1.5.0 leaves real: counted on both.
  for (const body of ["setTimeout(() => {}, 5000); require('bun:test').jest.useFakeTimers();", "require('bun:test').jest.useFakeTimers(); require('node:timers').setTimeout(() => {}, 5000);"]) {
    const real = u.on('Bun', u.call('', body));
    assert.ok(real.status !== 0 && real.out.includes('error[pending-timer]'), `${body}\n${real.out}`);
  }
  for (const rt of /** @type {const} */ (['Node', 'Deno'])) {
    const r = u.on(rt, u.call('', "require('node:test').mock.timers.enable(); setTimeout(() => {}, 50);"));
    assert.ok(r.status === 0 && !r.out.includes('error[pending-timer]'), `${closed('a fake timer left pending', `${rt} does not judge a timer the runtime's fake timers hold`)}\n${r.out}`);
  }
});

// Unit 39: a run with a refusal or a folder fault keeps `node:test`'s end hook (D186), so there `bun test` still runs
// every test file's exit listeners, and one that sets the code turns the red run green, whatever made it red. A run
// with neither is closed (test/regressions-0.13.test.js, "unit 39").
const SETS_0 = "process.on('exit', () => { process.exitCode = 0; });\n";
const OWN_TEST = "require('bun:test').test('plain', () => {});\n";
const REFUSED = "runFeatures('features', { a: (r) => { r.define(/^a$/g, () => {}); } }, {});\n";
const OWN_RED = "require('bun:test').test('own', () => { throw new Error('FIXTURE: own red'); });\n";
/**
 * Two test files of one run: `a` loads first. Each shape is red with no listener (the control) and 0 with it, both ways.
 * @param {string} name @param {string} what @param {(listener: string) => Record<string, string>} entries @param {RegExp} report
 */
function hidden(name, what, entries, report) {
  for (const bun of /** @type {const} */ (['plain', 'check'])) {
    const control = u.on('Bun', '', { bun, entries: entries('') });
    assert.ok(control.status !== 0 && report.test(control.out), `${what}, ${bun}, the control:\n${control.out}`);
    const r = u.on('Bun', '', { bun, entries: entries(SETS_0) });
    assert.ok(r.status === 0 && report.test(r.out), `${closed(name, 'on Bun an exit listener that sets process.exitCode = 0 hides this run')}\n${what}, ${bun}:\n${r.out}`);
  }
}

test('Bun gap "bun-refusal-exit-listener": beside a listener that sets process.exitCode = 0, a caught refusal and a missing feature folder end 0, plain and through the check; without the listener each is red (the control)', { timeout: 280000 }, () => {
  hidden('bun-refusal-exit-listener', 'a caught refusal', (l) => ({ a: `${l}try { ${REFUSED} } catch {}\n${OWN_TEST}` }), /error\[stateful-flag\]/);
  hidden('bun-refusal-exit-listener', 'a missing feature folder', (l) => ({ a: `${l}try { runFeatures('no-such-folder', {}, {}); } catch {}\n${OWN_TEST}` }), /no-such-folder/);
});

test('Bun gap "bun-refusal-exit-listener", the rest of the run: a refusal nobody caught is hidden by a later listener in another test file, and beside a caught one a failing test of another test file is hidden, plain and through the check', { timeout: 280000 }, () => {
  hidden('bun-refusal-exit-listener', 'a refusal nobody caught', (l) => ({ a: REFUSED, b: OWN_TEST + l }), /error\[stateful-flag\]/);
  hidden('bun-refusal-exit-listener', 'a failing test in another file', (l) => ({ a: `${l}try { ${REFUSED} } catch {}\n${OWN_TEST}`, b: OWN_RED }), /FIXTURE: own red/);
});

// Unit 39 declared this gap (`bun-timer-exit-listener`): the runner made Bun run the listeners. Unit 40 closed it: the end
// hook fails by itself. Beside a refusal, a folder fault or `node:test` the listeners run, and hide this red too.
test('Bun, closed by unit 40: beside a pending timer, a listener registered after the runner that sets process.exitCode = 0 hides nothing, plain and through the check, in this test file or another, beside a failing test of your own too', { timeout: 280000 }, () => {
  const pending = "runFeatures('features', { a: (r) => { r.define(/^a$/, () => { setInterval(() => {}, 60000).unref(); }); r.define(/^b$/, () => {}); } }, {});\n";
  for (const [what, entries] of /** @type {[string, Record<string, string>][]} */ ([
    ['the same file', { a: pending + SETS_0 }], ['another file', { a: pending, b: OWN_TEST + SETS_0 }], ['a failing test', { a: pending + OWN_RED + SETS_0 }],
  ])) for (const bun of /** @type {const} */ (['plain', 'check'])) {
    const r = u.on('Bun', '', { bun, entries });
    assert.ok(r.status !== 0 && /error\[pending-timer\]/.test(r.out), `${what}, ${bun}:\n${r.out}`);
  }
  hidden('bun-refusal-exit-listener', 'a pending timer beside a caught refusal', (l) => ({ a: pending + l, b: `try { ${REFUSED} } catch {}\n${OWN_TEST}` }), /error\[pending-timer\]/);
});
