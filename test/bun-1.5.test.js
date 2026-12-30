// @ts-check
'use strict';
// test/bun-1.5.test.js -- what Bun 1.5.0 changed for a run of the runner (unit 40), each in a real Bun, plain and
// through the check. Every test holds on Bun 1.4.5 and on 1.5.0; where the two differ the test says so.
// The cases it was drawn from: scope/0.13/decisions-2026-12-29/gate-ci/bun-1.5-cases/.
const test = require('node:test');
const assert = require('node:assert');
const { drive } = require('../fixtures/bun-check/client');
const { childBunIs } = require('../fixtures/child-env');

const LIMIT = { timeout: 280000 };
const FEATURE = 'Feature: A\n  Scenario: one\n    Given a\n  Scenario: two\n    Given b\n';
const M = 'm.ndjson';
/** The call. @param {string} a @param {string} b the bodies of its two steps @param {string} [opts] */
const call = (a, b, opts = `{ manifest: '${M}' }`) => `const { runFeatures } = require('$INDEX');\n`
  + `runFeatures('features', { a: (r) => { r.define(/^a$/, () => { ${a} }); r.define(/^b$/, () => { ${b} }); } }, ${opts});\n`;
const FAILS = "throw new Error('a fails');";
const PLAIN = "require('bun:test').test('plain', () => {});\n";
const TIMER = 'setTimeout(() => {}, 5000);';
/**
 * @param {Record<string, string>} files @param {{ do: 'check' | 'bun', args?: string[] }[]} actions
 */
const go = (files, actions) => drive({ files: { 'features/a.feature': FEATURE, ...files }, actions, read: [M] }).results;

test('unit 40: through the check a run whose test files register no test is red, with --pass-with-no-tests and without it, whatever Bun writes for it', LIMIT, () => {
  for (const [what, text] of [['an empty file', '// no test\n'], ['the runner loaded and not called', "require('$INDEX');\n"], ['an empty describe', "require('bun:test').describe('d', () => {});\n"]]) {
    for (const r of go({ 'a.test.js': text }, [{ do: 'check' }, { do: 'check', args: ['--pass-with-no-tests'] }, { do: 'check', args: ['--parallel=2'] }])) {
      assert.ok(r.status === 1 && r.out.includes('error[bun-report-missing]: '), `${what}:\n${r.out}`);
    }
  }
  // The control: one test, of no call of the runner's, is a run in which something ran.
  assert.strictEqual(go({ 'a.test.js': PLAIN, 'b.test.js': '// no test\n' }, [{ do: 'check' }])[0].status, 0);
});

// The first review's F1: Bun 1.5.0 lists an error at load as a test case, which is no test. The run ends 0 by a listener
// that sets the code: Bun runs the listeners where a test file holds a refusal or uses `node:test`.
test('unit 40: through the check a run in which no test was registered and a test file failed to load is red beside a listener that sets the code to 0, a manifest asked for or not', LIMIT, () => {
  const sets0 = "process.on('exit', () => { process.exitCode = 0; });\n";
  /** @param {string} opts */
  const refused = (opts) => call('', '', opts).replace('/^a$/', '/^a$/g');
  for (const [what, files] of /** @type {[string, Record<string, string>][]} */ ([
    ['a refusal, no manifest', { 'a.test.js': refused('{}'), 'l.test.js': sets0 }],
    ['a refusal in the call that asks for the manifest', { 'a.test.js': refused(`{ manifest: '${M}' }`), 'l.test.js': sets0 }],
    ['a throw at load, node:test used', { 'a.test.js': `require('node:test').after(() => {});\n${sets0}`, 'c.test.js': "throw new Error('X');\n" }],
  ])) {
    const r = go(files, [{ do: 'check' }])[0];
    assert.ok(r.status === 1 && r.files[M] === null, `${what}:\n${r.out}`);
    assert.ok(r.out.includes(childBunIs(1, 5) ? 'error[bun-report-missing]: the report of this run lists no test, only a failure between tests: ' : 'error[bun-report-missing]: this run wrote no report at '), `${what}:\n${r.out}`);
  }
});

test('unit 40: an error at load in another test file is red and said to have come between tests; beside a failed scenario nothing is placed from Bun 1.5.0 on', LIMIT, () => {
  for (const [what, text] of [['a throw', `${PLAIN}throw new Error('X');\n`], ['a rejection', `${PLAIN}Promise.reject(new Error('X'));\n`], ['a missing module', "require('./nowhere.js');\n"]]) {
    const passing = go({ 'a.test.js': call('', ''), 'z.test.js': text }, [{ do: 'check' }])[0];
    assert.ok(passing.status === 1 && passing.files[M] === null, `${what}:\n${passing.out}`);
    assert.ok(passing.out.includes(childBunIs(1, 5) ? 'error[bun-exit-disagrees]: Bun ended with code 1, and its report shows a failure between tests in z.test.js: '
      : 'error[bun-exit-disagrees]: Bun ended with code 1, and its report shows no failing test that the pending files of this run explain: a failure came between tests, '), `${what}:\n${passing.out}`);
    const failing = go({ 'a.test.js': call(FAILS, ''), 'z.test.js': text }, [{ do: 'check' }])[0];
    assert.strictEqual(failing.status, 1, `${what}:\n${failing.out}`);
    assert.strictEqual(failing.files[M] === null, childBunIs(1, 5), `${what}, beside a failed scenario:\n${failing.out}`);
  }
});

test('unit 40: a call inside a describe agrees with Bun\'s report where bunfig.toml asks for flat suites', LIMIT, () => {
  const files = { 'bunfig.toml': '[test.reporter]\njunitSuites = "flat"\n', 'a.test.js': `require('bun:test').describe('outer', () => {\n${call('', '')}});\n` };
  const r = go(files, [{ do: 'check' }])[0];
  assert.ok(r.status === 0 && !r.out.includes('error['), r.out);
  assert.strictEqual(String(r.files[M]).split('"status":"passed"').length - 1, 2, `${r.files[M]}`);
});

// The same on both: a worker of `bun test --parallel` ends with its exit code unread, so a red by the code alone was
// lost: the line said "The run is red" and the run ended 0. Under --isolate a later end hook could set the code back.
test('unit 40: a pending timer with no manifest is red under --parallel and --isolate too, plain and through the check, with its one line', LIMIT, () => {
  const files = { 'a.test.js': call('', TIMER, '{}'), 'z.test.js': PLAIN };
  const how = [['--parallel=2'], ['--parallel=2', '--no-isolate'], ['--isolate'], []];
  const both = how.flatMap((args) => [/** @type {const} */ ({ do: 'bun', args }), /** @type {const} */ ({ do: 'check', args })]);
  go(files, both).forEach((r, i) => {
    assert.ok(r.status === 1, `${both[i].do} ${both[i].args}:\n${r.out}`);
    assert.strictEqual(r.out.split('error[pending-timer]').length - 1, 1, `${both[i].do} ${both[i].args}: one line:\n${r.out}`);
  });
  go({ ...files, 'a.test.js': call('', '', '{}') }, both).forEach((r, i) => assert.strictEqual(r.status, 0, `the control, ${both[i].args}:\n${r.out}`));
});

test('unit 40: beside a pending timer a later end hook of the test file still runs, and one that sets the code to 0 hides nothing', LIMIT, () => {
  const later = "require('bun:test').afterAll(() => { console.log('LATER HOOK'); process.exitCode = 0; });\n";
  for (const r of go({ 'a.test.js': call('', TIMER, '{}') + later, 'z.test.js': PLAIN }, [{ do: 'bun' }, { do: 'check' }, { do: 'bun', args: ['--isolate'] }, { do: 'bun', args: ['--parallel=2'] }])) {
    assert.ok(r.status === 1 && r.out.includes('error[pending-timer]') && r.out.includes('LATER HOOK'), r.out);
  }
});

// The closing check's C1: the same in a call that asks for a manifest. `place` judged the timer first and turned the run
// red by the exit code alone, which a worker of --parallel loses and which a later end hook or exit listener sets back
// (the runner itself made Bun run the listeners there): the line said "The run is red" and plain Bun ended 0.
test('unit 40: a pending timer in a call that asks for a manifest is red on plain Bun as through the check: under --parallel, beside a later end hook that sets the code to 0, and beside an exit listener that does; nothing is placed', LIMIT, () => {
  const hook0 = "require('bun:test').afterAll(() => { process.exitCode = 0; });\n";
  const listener0 = "process.on('exit', () => { process.exitCode = 0; });\n";
  for (const [what, files, args] of /** @type {[string, Record<string, string>, string[]][]} */ ([
    ['--parallel=2, two files', { 'a.test.js': call('', TIMER), 'z.test.js': PLAIN }, ['--parallel=2']],
    ['a later end hook sets 0, --isolate', { 'a.test.js': call('', TIMER) + hook0, 'z.test.js': PLAIN }, ['--isolate']],
    ['a listener of the same file sets 0', { 'a.test.js': call('', TIMER) + listener0 }, []],
    ['a listener of another file sets 0', { 'a.test.js': call('', TIMER), 'z.test.js': PLAIN + listener0 }, []],
  ])) {
    go(files, [{ do: 'bun', args }, { do: 'check', args }]).forEach((r, i) => {
      assert.ok(r.status === 1 && r.files[M] === null, `${what}, ${i === 0 ? 'plain' : 'through the check'}:\n${r.out}`);
      assert.strictEqual(r.out.split('error[pending-timer]').length - 1, 1, `${what}, ${i === 0 ? 'plain' : 'through the check'}: one line:\n${r.out}`);
    });
  }
});

// The README's `bun-refusal-exit-listener`: its one case through the check with a manifest, closed by Bun 1.5.0's report.
test('unit 40: a load error, a caught refusal and a listener that sets the code to 0, beside a file that asks for a manifest: green and placed before Bun 1.5.0, red and not placed from it on', LIMIT, () => {
  const r = go({ 'a.test.js': call('', ''), 'z.test.js': "try { require('$INDEX').runFeatures('features', { a: (r) => { r.define(/^a$/g, () => {}); } }, {}); } catch {}\n"
    + "process.on('exit', () => { process.exitCode = 0; });\nthrow new Error('X');\n" }, [{ do: 'check' }])[0];
  assert.ok(r.out.includes('error[stateful-flag]'), r.out);
  assert.strictEqual(r.status, childBunIs(1, 5) ? 1 : 0, r.out);
  assert.strictEqual(r.files[M] === null, childBunIs(1, 5), r.out);
});

// The first review's F2: declared under the same name. It turns red when the check sees it: then the README's sentence goes.
test('unit 40, the first case of bun-refusal-exit-listener through the check with a manifest asked for: where the only call that asks is refused, or its folder is not there, a listener that sets the code to 0 ends the run with 0, and the older manifest stays', LIMIT, () => {
  const refused = call('', '').replace('/^a$/', '/^a$/g');
  for (const [what, text] of [['refused', refused], ['no folder', call('', '').replace("'features'", "'no-such-folder'")]]) {
    const files = { [M]: 'older', 'a.test.js': text };
    const red = go({ ...files, 'z.test.js': PLAIN }, [{ do: 'check' }])[0];
    assert.strictEqual(red.status, 1, `${what}, the control:\n${red.out}`);
    const r = go({ ...files, 'z.test.js': `${PLAIN}process.on('exit', () => { process.exitCode = 0; });\n` }, [{ do: 'check' }])[0];
    assert.ok(r.status === 0 && r.files[M] === 'older' && /stateful-flag|no-such-folder/.test(r.out), `${what}:\n${r.out}`);
  }
});

// The README's `time-limits-kept`: Bun's own modules use the global setTimeout until 1.5.0.
test('unit 40: the time limit of a child process that still runs counts as a pending timer before Bun 1.5.0, and not from it on', LIMIT, () => {
  const child = "require('node:child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 2000)'], { timeout: 60000, stdio: 'ignore' }).unref();";
  for (const r of go({ 'a.test.js': call('', child, '{}') }, [{ do: 'bun' }, { do: 'check' }])) {
    assert.strictEqual(r.status, childBunIs(1, 5) ? 0 : 1, r.out);
    assert.strictEqual(r.out.includes('error[pending-timer]'), !childBunIs(1, 5), r.out);
  }
});

test('unit 40: a path given as -c is refused in words that hold on every Bun', () => {
  const { parseArguments } = require('../bun-check.js');
  for (const arg of ['-c=x.toml', '--config']) {
    const why = String(parseArguments([arg]).refused?.why);
    assert.ok(why.includes('--config=<file>') && !/\d\.\d/.test(why), why);
  }
});
